import { addDays, format } from "date-fns";
import { and, count, eq, inArray, ne } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import { db } from "../../app/_layout";
import { markDataChanged } from "../sync/upload";
import { DEFAULT_REST_SEC } from "../workout/restInput";
import { startTarget } from "../workout/startTarget";
import { parseAction, parseWeGuardrail, serializeFix } from "../workout/guardrails/actionJson";
import { planFixWrites } from "../workout/guardrails/applyFix";
import type { Watched } from "../workout/guardrails/index";
import {
  actionsToApply,
  addPositions,
  inWorkoutOrder,
  lastSetCounts,
  painExerciseId,
  supersededEaseIns,
  toPainRow,
  undoStep,
} from "../workout/guardrails/storeHelpers";
import type { GuardrailAction, PainRow, Warning, WeGuardrail } from "../workout/guardrails/types";
import { newId } from "./ids";
import type { PainEntry } from "../workout/pain";
import { replaceSkipPain } from "./pain";
import {
  exercisesTable,
  guardrailActionTable,
  painTable,
  workoutExercisesTable,
  workoutSetsTable,
  workoutsTable,
} from "./schema";
import type { ExerciseKind } from "./types";
import { removeSessionExercise, unskipSessionExercise } from "./workoutSession";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

// ---------- loaders ----------

/** Every pain row with the exercise it hurt on: through its set, or its skipped exercise */
export const loadGuardrailPain = async (): Promise<PainRow[]> => {
  const setCard = alias(workoutExercisesTable, "set_card");
  const skipCard = alias(workoutExercisesTable, "skip_card");
  const rows = await db
    .select({
      pain: painTable,
      setExerciseId: workoutSetsTable.exerciseId,
      setCardExerciseId: setCard.exerciseId,
      skipCardExerciseId: skipCard.exerciseId,
    })
    .from(painTable)
    .leftJoin(workoutSetsTable, eq(workoutSetsTable.id, painTable.setId))
    .leftJoin(setCard, eq(setCard.id, workoutSetsTable.workoutExerciseId))
    .leftJoin(skipCard, eq(skipCard.id, painTable.workoutExerciseId));
  return rows.map(r => toPainRow(r.pain, painExerciseId(r)));
};

export const loadGuardrailActions = async (): Promise<GuardrailAction[]> =>
  (await db.select().from(guardrailActionTable)).map(parseAction);

// ---------- actions ----------

const actionsSync = (tx: Pick<typeof db, "select">) =>
  tx.select().from(guardrailActionTable).all().map(parseAction);

const undoActionTx = (tx: Pick<typeof db, "update">, id: string) =>
  tx
    .update(guardrailActionTable)
    .set({ undoneAt: new Date().toISOString() })
    .where(eq(guardrailActionTable.id, id))
    .run();

/**
 * Queues the warning's fix for the next workout, with the warning beside it (spec 3.1). A cap ends
 * with its week. A new ease-in undoes any live one. Returns the action id, or null without a fix.
 */
export const queueFix = (warning: Warning | Watched) => {
  const fix = warning.fix;
  if (!fix) return null;
  const id = newId();
  const now = new Date();
  db.transaction(tx => {
    for (const old of supersededEaseIns(fix, actionsSync(tx), now)) undoActionTx(tx, old);
    tx.insert(guardrailActionTable)
      .values({
        id,
        key: warning.key,
        kind: "fix",
        fix: serializeFix(fix, warning),
        level: warning.level,
        createdAt: now.toISOString(),
        until: fix.kind === "cap" ? fix.weekEnd : null,
        appliedWorkoutId: null,
        undoneAt: null,
      })
      .run();
  });
  markDataChanged();
  return id;
};

/** "Dismiss for 7 days" (spec 2.3): it shows again early when its level gets worse */
export const dismissWarning = (key: string, level: number) => {
  const now = new Date();
  db.insert(guardrailActionTable)
    .values({
      id: newId(),
      key,
      kind: "dismiss",
      fix: null,
      level,
      createdAt: now.toISOString(),
      until: addDays(now, 7).toISOString(),
    })
    .run();
  markDataChanged();
};

/** "Train anyway" on the override sheet: counts as a past time from now on (spec 2.4) */
export const recordOverride = (key: string, level: number) => {
  db.insert(guardrailActionTable)
    .values({
      id: newId(),
      key,
      kind: "override",
      fix: null,
      level,
      createdAt: new Date().toISOString(),
    })
    .run();
  markDataChanged();
};

export const undoAction = (id: string) => {
  undoActionTx(db, id);
  markDataChanged();
};

// ---------- apply ----------

/**
 * Writes the live fixes into a just-started workout (spec 2.2). Synchronous, so it runs inside
 * startWorkout's transaction. Actions already written into this workout are left out; with
 * `onlyActionId`, only that one is written (a fix tapped on a start card).
 */
export const applyGuardrailFixes = (tx: Tx, workoutId: string, onlyActionId?: string) => {
  const now = new Date();
  const live = actionsToApply(actionsSync(tx), workoutId, now, onlyActionId);
  if (!live.length) return;

  const rows = inWorkoutOrder(
    tx
      .select({
        id: workoutExercisesTable.id,
        exerciseId: workoutExercisesTable.exerciseId,
        position: workoutExercisesTable.position,
        pattern: exercisesTable.pattern,
        plannedSets: workoutExercisesTable.plannedSets,
        section: workoutExercisesTable.section,
        status: workoutExercisesTable.status,
        guardrail: workoutExercisesTable.guardrail,
      })
      .from(workoutExercisesTable)
      .leftJoin(exercisesTable, eq(exercisesTable.id, workoutExercisesTable.exerciseId))
      .where(eq(workoutExercisesTable.workoutId, workoutId))
      .all()
  );
  const exercises = rows.map(r => ({ ...r, guardrail: parseWeGuardrail(r.guardrail) }));

  const addBackIds = live.flatMap(a => (a.fix?.kind === "addBack" ? [a.fix.exerciseId] : []));
  const ids = [...new Set([...exercises.map(e => e.exerciseId), ...addBackIds])];
  const lastSets = lastSetCounts(
    ids.length
      ? tx
          .select({
            exerciseId: workoutExercisesTable.exerciseId,
            startedAt: workoutsTable.startedAt,
            n: count(),
          })
          .from(workoutSetsTable)
          .innerJoin(
            workoutExercisesTable,
            eq(workoutExercisesTable.id, workoutSetsTable.workoutExerciseId)
          )
          .innerJoin(workoutsTable, eq(workoutsTable.id, workoutExercisesTable.workoutId))
          .where(
            and(
              eq(workoutsTable.status, "finished"),
              eq(workoutSetsTable.warmup, false),
              eq(workoutSetsTable.skipped, false),
              ne(workoutExercisesTable.section, "warmup"),
              inArray(workoutExercisesTable.exerciseId, ids)
            )
          )
          .groupBy(workoutExercisesTable.exerciseId, workoutsTable.id)
          .all()
      : []
  );

  const writes = planFixWrites(exercises, live, lastSets, now);
  const json = (g: WeGuardrail) => JSON.stringify(g);

  for (const u of writes.updates)
    tx.update(workoutExercisesTable)
      .set({ plannedSets: u.plannedSets, guardrail: json(u.guardrail) })
      .where(eq(workoutExercisesTable.id, u.weId))
      .run();

  if (writes.adds.length) {
    const kinds = new Map(
      tx
        .select({ id: exercisesTable.id, kind: exercisesTable.kind })
        .from(exercisesTable)
        .where(
          inArray(
            exercisesTable.id,
            writes.adds.map(a => a.exerciseId)
          )
        )
        .all()
        .map(e => [e.id, e.kind as ExerciseKind])
    );
    const positions = addPositions(rows, writes.adds.length);
    tx.insert(workoutExercisesTable)
      .values(
        writes.adds.map((a, i) => ({
          id: newId(),
          workoutId,
          exerciseId: a.exerciseId,
          position: positions[i],
          section: "main",
          supersetGroup: null,
          plannedSets: a.plannedSets,
          ...startTarget(kinds.get(a.exerciseId) ?? "reps"),
          restSec: DEFAULT_REST_SEC,
          status: "added",
          guardrail: json(a.guardrail),
        }))
      )
      .run();
  }

  if (writes.skips.length) {
    const [w] = tx
      .select({ startedAt: workoutsTable.startedAt })
      .from(workoutsTable)
      .where(eq(workoutsTable.id, workoutId))
      .all();
    const date = format(w ? new Date(w.startedAt) : now, "yyyy-MM-dd");
    for (const s of writes.skips) {
      tx.update(workoutExercisesTable)
        .set({ status: "skipped", guardrail: json(s.guardrail) })
        .where(eq(workoutExercisesTable.id, s.weId))
        .run();
      replaceSkipPain(
        tx,
        { id: s.weId, workoutId, date },
        // The fix keeps the spot as the pain rule read it from the pain table
        { reason: "protect", spots: [{ ...s.spot, score: 0 } as PainEntry] }
      );
    }
  }

  const byId = new Map(live.map(a => [a.id, a]));
  for (const a of writes.applied)
    tx.update(guardrailActionTable)
      .set({ fix: serializeFix(a.fix, byId.get(a.id)?.warning), appliedWorkoutId: workoutId })
      .where(eq(guardrailActionTable.id, a.id))
      .run();
};

/** A fix tapped on a workout-start card (spec 1.3): queued, then written into the open workout */
export const applyFixNow = (workoutId: string, warning: Warning | Watched) => {
  const fix = warning.fix;
  if (!fix) return;
  // A live ease-in already written into this workout: its cut sets come back before the new one
  const actions = actionsSync(db);
  for (const old of supersededEaseIns(fix, actions, new Date()))
    if (actions.find(a => a.id === old)?.appliedWorkoutId === workoutId)
      undoGuardrailOnWorkout(workoutId, old);
  const id = queueFix(warning);
  if (!id) return;
  db.transaction(tx => applyGuardrailFixes(tx, workoutId, id));
  markDataChanged();
};

// ---------- undo ----------

/** Undo on one exercise (spec 2.2): an added one goes, a skipped one comes back, else its sets */
export const undoGuardrailOnExercise = (weId: string) => {
  const [we] = db
    .select({ guardrail: workoutExercisesTable.guardrail })
    .from(workoutExercisesTable)
    .where(eq(workoutExercisesTable.id, weId))
    .all();
  const g = parseWeGuardrail(we?.guardrail ?? null);
  const step = undoStep(g);
  if (!g || !step) return;
  if (step.kind === "remove") return removeSessionExercise(weId);
  if (step.kind === "unskip") unskipSessionExercise(weId);
  db.update(workoutExercisesTable)
    .set({
      ...(step.kind === "restore" ? { plannedSets: step.plannedSets } : {}),
      guardrail: JSON.stringify({ ...g, undone: true }),
    })
    .where(eq(workoutExercisesTable.id, weId))
    .run();
  markDataChanged();
};

/** Undo on the workout-wide line: every exercise the action touched, then the action itself */
export const undoGuardrailOnWorkout = (workoutId: string, actionId: string) => {
  const wes = db
    .select({ id: workoutExercisesTable.id, guardrail: workoutExercisesTable.guardrail })
    .from(workoutExercisesTable)
    .where(eq(workoutExercisesTable.workoutId, workoutId))
    .all();
  for (const we of wes)
    if (parseWeGuardrail(we.guardrail)?.actionIds.includes(actionId))
      undoGuardrailOnExercise(we.id);
  undoAction(actionId);
};
