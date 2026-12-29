import { and, eq } from "drizzle-orm";
import { db } from "../../app/_layout";
import { markDataChanged } from "../sync/upload";
import { parseWeGuardrail } from "../workout/guardrails/actionJson";
import type { Watched } from "../workout/guardrails/index";
import { supersededEaseIns, undoStep } from "../workout/guardrails/storeHelpers";
import type { Warning, WeGuardrail } from "../workout/guardrails/types";
import {
  actionsSync,
  applyGuardrailFixes,
  queueFix,
  reapplyFixesTx,
  replanGuardrailFixes,
  stepBackTx,
  undoAction,
} from "./guardrails";
import { workoutExercisesTable, workoutSetsTable } from "./schema";
import {
  changeSessionExercise,
  removeSessionExercise,
  unskipSessionExercise,
} from "./workoutSession";

/**
 * A fix tapped on a workout-start card (spec 1.3): queued, then written into the open workout.
 * A new ease-in replacing one already written here replans the workout, so the other fixes
 * written here stay and only the old ease-in's part goes. Returns the action's id, or null when
 * nothing was queued.
 */
export const applyFixNow = (workoutId: string, warning: Warning | Watched): string | null => {
  const fix = warning.fix;
  if (!fix) return null;
  const actions = actionsSync(db);
  const replacesHere = supersededEaseIns(fix, actions, new Date()).some(
    old => actions.find(a => a.id === old)?.appliedWorkoutId === workoutId
  );
  // Undoes the old ease-in
  const id = queueFix(warning);
  if (!id) return null;
  db.transaction(tx =>
    replacesHere ? replanGuardrailFixes(tx, workoutId, id) : applyGuardrailFixes(tx, workoutId, id)
  );
  markDataChanged();
  return id;
};

/**
 * Undo on one exercise (spec 2.2): an added one goes; a skipped one comes back with its sets
 * before; else its sets before come back, and an easier step an ease back in swapped in goes
 * back to the exercise it stood in for (spec 2.5). With `actionId` (the workout-wide Undo), an
 * exercise another add-back added stays and only loses that action's part.
 */
export const undoGuardrailOnExercise = (weId: string, actionId?: string): boolean => {
  const [we] = db
    .select({ guardrail: workoutExercisesTable.guardrail })
    .from(workoutExercisesTable)
    .where(eq(workoutExercisesTable.id, weId))
    .all();
  const g = parseWeGuardrail(we?.guardrail ?? null);
  const step = undoStep(g, actionId);
  if (!g || !step) return false;
  if (step.kind === "remove") {
    removeSessionExercise(weId);
    return true;
  }
  if (step.kind === "strip") {
    db.update(workoutExercisesTable)
      .set({ plannedSets: step.plannedSets, guardrail: JSON.stringify(step.guardrail) })
      .where(eq(workoutExercisesTable.id, weId))
      .run();
    markDataChanged();
    return true;
  }
  if (step.kind === "unskip") unskipSessionExercise(weId, step.status);
  const guardrail = step.kind === "unskip" ? step.guardrail : { ...g, undone: true };
  const back = step.kind === "restore" ? step.exerciseId : undefined;
  if (back && doneWorkSets(weId)) {
    // Done sets stay on the easier step; the rest go on in a card of the original (Change step)
    changeSessionExercise(weId, back);
    db.update(workoutExercisesTable)
      .set({ guardrail: JSON.stringify(guardrail) })
      .where(eq(workoutExercisesTable.id, weId))
      .run();
    return true;
  }
  db.update(workoutExercisesTable)
    .set({
      plannedSets: step.plannedSets,
      guardrail: JSON.stringify(guardrail),
      ...(back ? { exerciseId: back } : {}),
    })
    .where(eq(workoutExercisesTable.id, weId))
    .run();
  markDataChanged();
  return true;
};

/** Whether the card has a work set logged (confirmed or skipped) */
const doneWorkSets = (weId: string) =>
  db
    .select({ id: workoutSetsTable.id })
    .from(workoutSetsTable)
    .where(and(eq(workoutSetsTable.workoutExerciseId, weId), eq(workoutSetsTable.warmup, false)))
    .limit(1)
    .all().length > 0;

/**
 * A spot drill on its ease back in's workout-wide Undo (spec 2.5): one the fix added goes, unless
 * it has a set done; the rest stay, no longer required, and a skipped one comes back
 */
const undoSpotDrill = (weId: string, g: WeGuardrail) => {
  const done = db
    .select({ id: workoutSetsTable.id })
    .from(workoutSetsTable)
    .where(and(eq(workoutSetsTable.workoutExerciseId, weId), eq(workoutSetsTable.skipped, false)))
    .limit(1)
    .all().length;
  if (g.added && !done) return removeSessionExercise(weId);
  if (g.skipped) unskipSessionExercise(weId, g.statusBefore ?? (g.added ? "added" : "planned"));
  db.update(workoutExercisesTable)
    .set({ guardrail: JSON.stringify({ ...g, skipped: false, undone: true }) })
    .where(eq(workoutExercisesTable.id, weId))
    .run();
};

/**
 * Undo on the workout-wide line: every exercise the action touched, then the action itself. The
 * exercises it restored get this workout's other per-exercise fixes back (reapplyFixesTx). An ease
 * back in isn't ended: only this workout's step goes, so the next workout gets it again, and its
 * spot drills stop being required (spec 2.5).
 */
export const undoGuardrailOnWorkout = (workoutId: string, actionId: string) => {
  const action = actionsSync(db).find(a => a.id === actionId);
  const wes = db
    .select({ id: workoutExercisesTable.id, guardrail: workoutExercisesTable.guardrail })
    .from(workoutExercisesTable)
    .where(eq(workoutExercisesTable.workoutId, workoutId))
    .all();
  const mine = wes.filter(we => parseWeGuardrail(we.guardrail)?.actionIds.includes(actionId));
  const drills = mine.filter(we => parseWeGuardrail(we.guardrail)?.drill);
  for (const we of drills) undoSpotDrill(we.id, parseWeGuardrail(we.guardrail)!);
  const restored = mine.filter(
    we => !drills.includes(we) && undoGuardrailOnExercise(we.id, actionId)
  );
  if (action?.fix?.kind === "easeSpot" && action.appliedWorkoutId === workoutId)
    db.transaction(tx => stepBackTx(tx, action, workoutId));
  else undoAction(actionId);
  if (!restored.length) return;
  db.transaction(tx =>
    reapplyFixesTx(
      tx,
      workoutId,
      restored.map(we => we.id)
    )
  );
  markDataChanged();
};
