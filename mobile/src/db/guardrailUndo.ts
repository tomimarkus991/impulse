import { eq } from "drizzle-orm";
import { db } from "../../app/_layout";
import { markDataChanged } from "../sync/upload";
import { parseWeGuardrail } from "../workout/guardrails/actionJson";
import type { Watched } from "../workout/guardrails/index";
import { supersededEaseIns, undoStep } from "../workout/guardrails/storeHelpers";
import type { Warning } from "../workout/guardrails/types";
import {
  actionsSync,
  applyGuardrailFixes,
  queueFix,
  reapplyFixesTx,
  replanGuardrailFixes,
  undoAction,
} from "./guardrails";
import { workoutExercisesTable } from "./schema";
import { removeSessionExercise, unskipSessionExercise } from "./workoutSession";

/**
 * A fix tapped on a workout-start card (spec 1.3): queued, then written into the open workout.
 * A new ease-in replacing one already written here replans the workout, so the other fixes
 * written here stay and only the old ease-in's part goes.
 */
export const applyFixNow = (workoutId: string, warning: Warning | Watched) => {
  const fix = warning.fix;
  if (!fix) return;
  const actions = actionsSync(db);
  const replacesHere = supersededEaseIns(fix, actions, new Date()).some(
    old => actions.find(a => a.id === old)?.appliedWorkoutId === workoutId
  );
  // Undoes the old ease-in
  const id = queueFix(warning);
  if (!id) return;
  db.transaction(tx =>
    replacesHere ? replanGuardrailFixes(tx, workoutId, id) : applyGuardrailFixes(tx, workoutId, id)
  );
  markDataChanged();
};

/**
 * Undo on one exercise (spec 2.2): an added one goes; a skipped one comes back with its sets
 * before; else its sets before come back. With `actionId` (the workout-wide Undo), an exercise
 * another add-back added stays and only loses that action's part.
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
  db.update(workoutExercisesTable)
    .set({ plannedSets: step.plannedSets, guardrail: JSON.stringify(guardrail) })
    .where(eq(workoutExercisesTable.id, weId))
    .run();
  markDataChanged();
  return true;
};

/**
 * Undo on the workout-wide line: every exercise the action touched, then the action itself. The
 * exercises it restored get this workout's other per-exercise fixes back (reapplyFixesTx).
 */
export const undoGuardrailOnWorkout = (workoutId: string, actionId: string) => {
  const wes = db
    .select({ id: workoutExercisesTable.id, guardrail: workoutExercisesTable.guardrail })
    .from(workoutExercisesTable)
    .where(eq(workoutExercisesTable.workoutId, workoutId))
    .all();
  const restored = wes.filter(
    we =>
      parseWeGuardrail(we.guardrail)?.actionIds.includes(actionId) &&
      undoGuardrailOnExercise(we.id, actionId)
  );
  undoAction(actionId);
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
