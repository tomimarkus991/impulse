import { addDays, format } from "date-fns";
import { startOfDay } from "date-fns";
import { and, count, desc, eq, gte, inArray, isNull, like, max, ne } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import { db } from "../../app/_layout";
import { markDataChanged } from "../sync/upload";
import { DEFAULT_REST_SEC } from "../workout/restInput";
import { startTarget } from "../workout/startTarget";
import { parseAction, parseWeGuardrail, serializeFix } from "../workout/guardrails/actionJson";
import { planFixWrites, type FixWrites } from "../workout/guardrails/applyFix";
import type { Watched } from "../workout/guardrails/index";
import { ymd } from "../workout/guardrails/history";
import type { PlanDay } from "../workout/guardrails/planDays";
import { resolveEventPreset } from "../workout/planWorkout";
import { loadPresets } from "./presets";
import {
  actionsToApply,
  addPositions,
  hasLiveFix,
  inWorkoutOrder,
  lastSetCounts,
  painExercises,
  reapplyAfterUndo,
  replanWorkout,
  supersededEaseIns,
  toPainRow,
} from "../workout/guardrails/storeHelpers";
import type { GuardrailAction, PainRow, Warning, WeGuardrail } from "../workout/guardrails/types";
import { newId } from "./ids";
import type { PainEntry } from "../workout/pain";
import { replaceSkipPain } from "./pain";
import {
  bodyLogTable,
  eventsTable,
  exercisesTable,
  guardrailActionTable,
  painTable,
  presetsTable,
  templateItemsTable,
  workoutExercisesTable,
  workoutSetsTable,
  workoutsTable,
} from "./schema";
import type { ExerciseKind } from "./types";

export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

// ---------- loaders ----------

/**
 * Per exercise, its last set (not skipped) in a warm-up section of a finished workout, in ms.
 * loadProgressSets leaves the warm-up out; the dropped-out rule reads this so an exercise moved
 * to the warm-up doesn't warn.
 */
export const loadWarmupLastDone = async (): Promise<Map<string, number>> => {
  const rows = await db
    .select({ exerciseId: workoutExercisesTable.exerciseId, last: max(workoutsTable.startedAt) })
    .from(workoutSetsTable)
    .innerJoin(
      workoutExercisesTable,
      eq(workoutExercisesTable.id, workoutSetsTable.workoutExerciseId)
    )
    .innerJoin(workoutsTable, eq(workoutsTable.id, workoutExercisesTable.workoutId))
    .where(
      and(
        eq(workoutsTable.status, "finished"),
        eq(workoutExercisesTable.section, "warmup"),
        eq(workoutSetsTable.skipped, false)
      )
    )
    .groupBy(workoutExercisesTable.exerciseId);
  return new Map(rows.flatMap(r => (r.last ? [[r.exerciseId, Date.parse(r.last)]] : [])));
};

/**
 * Calendar days from today on with a routine and no workout started for them yet, with the
 * routine's exercises and patterns outside the warm-up (start cards leave the warm-up out too)
 */
export const loadPlanDays = async (now = new Date()): Promise<PlanDay[]> => {
  const [events, presets, items] = await Promise.all([
    db
      .select({
        start: eventsTable.start,
        presetId: eventsTable.presetId,
        title: eventsTable.title,
      })
      .from(eventsTable)
      .leftJoin(workoutsTable, eq(workoutsTable.eventId, eventsTable.id))
      .where(and(gte(eventsTable.start, startOfDay(now).toISOString()), isNull(workoutsTable.id))),
    loadPresets(),
    db
      .select({
        presetId: templateItemsTable.presetId,
        exerciseId: templateItemsTable.exerciseId,
        pattern: exercisesTable.pattern,
      })
      .from(templateItemsTable)
      .innerJoin(exercisesTable, eq(exercisesTable.id, templateItemsTable.exerciseId))
      .where(ne(templateItemsTable.section, "warmup")),
  ]);
  return events.flatMap(e => {
    const preset = resolveEventPreset(e, presets);
    if (!preset) return [];
    const mine = items.filter(i => i.presetId === preset.id);
    return [
      {
        date: ymd(new Date(e.start)),
        exerciseIds: mine.map(i => i.exerciseId),
        patterns: [...new Set(mine.map(i => i.pattern))],
      },
    ];
  });
};

/** Exercises in the template of a preset that isn't archived: an add-back of one adds nothing */
export const loadTemplateExerciseIds = async (): Promise<Set<string>> => {
  const rows = await db
    .selectDistinct({ exerciseId: templateItemsTable.exerciseId })
    .from(templateItemsTable)
    .innerJoin(presetsTable, eq(presetsTable.id, templateItemsTable.presetId))
    .where(eq(presetsTable.archived, false));
  return new Set(rows.map(r => r.exerciseId));
};

/** Every pain row with the exercise it hurt on: through its set, or its skipped exercise */
export const loadGuardrailPain = async (): Promise<PainRow[]> => {
  const setCard = alias(workoutExercisesTable, "set_card");
  const skipCard = alias(workoutExercisesTable, "skip_card");
  const rows = await db
    .select({
      pain: painTable,
      log: bodyLogTable,
      setExerciseId: workoutSetsTable.exerciseId,
      setCardExerciseId: setCard.exerciseId,
      skipCardExerciseId: skipCard.exerciseId,
    })
    .from(painTable)
    .leftJoin(workoutSetsTable, eq(workoutSetsTable.id, painTable.setId))
    .leftJoin(setCard, eq(setCard.id, workoutSetsTable.workoutExerciseId))
    .leftJoin(skipCard, eq(skipCard.id, painTable.workoutExerciseId))
    .leftJoin(bodyLogTable, eq(bodyLogTable.id, painTable.logId));
  return rows
    .filter(r => r.log?.status !== "gone")
    .map(r => toPainRow(r.pain, painExercises(r), r.log));
};

export const loadGuardrailActions = async (): Promise<GuardrailAction[]> =>
  (await db.select().from(guardrailActionTable)).map(parseAction);

// ---------- actions ----------

export const actionsSync = (tx: Pick<typeof db, "select">) =>
  tx.select().from(guardrailActionTable).all().map(parseAction);

export const undoActionTx = (tx: Pick<typeof db, "update">, id: string) =>
  tx
    .update(guardrailActionTable)
    .set({ undoneAt: new Date().toISOString() })
    .where(eq(guardrailActionTable.id, id))
    .run();

/**
 * Queues the warning's fix for the next workout, with the warning beside it (spec 3.1). A cap ends
 * with its week. A new ease-in undoes any live one. Returns the action id, or null without a fix
 * or when this warning's fix is already queued or running (a double tap).
 */
export const queueFix = (warning: Warning | Watched) => {
  const fix = warning.fix;
  if (!fix) return null;
  const id = newId();
  const now = new Date();
  let queued = false;
  db.transaction(tx => {
    const actions = actionsSync(tx);
    if (hasLiveFix(warning.key, actions, now)) return;
    queued = true;
    for (const old of supersededEaseIns(fix, actions, now)) undoActionTx(tx, old);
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
  if (!queued) return null;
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

/**
 * "I've removed this exercise" on a dropped-out warning: a dismissal with no end, which hides it
 * until the exercise is done again (watchList). `level` is the days since it was last done.
 */
export const markRemoved = (key: string, level: number) => {
  db.insert(guardrailActionTable)
    .values({
      id: newId(),
      key,
      kind: "dismiss",
      fix: null,
      level,
      createdAt: new Date().toISOString(),
      until: null,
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

/**
 * Before a workout that never finished is deleted (cancelled, discarded): the fixes written into
 * it weren't trained, so each goes back to where it was. A one-time fix is queued again; an
 * ease-in steps back and points at the workout before that has it. A finished workout's fixes stay
 * used, so deleting an old workout can't bring back a fix weeks later.
 */
export const reopenFixesTx = (tx: Tx, workoutId: string) => {
  const [w] = tx
    .select({ status: workoutsTable.status })
    .from(workoutsTable)
    .where(eq(workoutsTable.id, workoutId))
    .all();
  if (!w || w.status === "finished") return;
  for (const a of actionsSync(tx)) {
    if (a.appliedWorkoutId !== workoutId || a.undoneAt || !a.fix) continue;
    const [before] = tx
      .select({ id: workoutsTable.id })
      .from(workoutExercisesTable)
      .innerJoin(workoutsTable, eq(workoutsTable.id, workoutExercisesTable.workoutId))
      .where(
        and(ne(workoutsTable.id, workoutId), like(workoutExercisesTable.guardrail, `%"${a.id}"%`))
      )
      .orderBy(desc(workoutsTable.startedAt))
      .limit(1)
      .all();
    const fix = a.fix.kind === "easeIn" ? { ...a.fix, step: Math.max(0, a.fix.step - 1) } : a.fix;
    tx.update(guardrailActionTable)
      .set({ fix: serializeFix(fix, a.warning), appliedWorkoutId: before?.id ?? null })
      .where(eq(guardrailActionTable.id, a.id))
      .run();
  }
};

// ---------- apply ----------

/**
 * The workout's exercises in workout order, last time's set counts for them and `extraIds`, and
 * the workout's preset with the presets each of `extraIds` had working sets in (an add-back's home)
 */
const readPlan = (tx: Tx, workoutId: string, extraIds: string[]) => {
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
  const ids = [...new Set([...exercises.map(e => e.exerciseId), ...extraIds])];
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
  const [w] = tx
    .select({ presetId: workoutsTable.presetId })
    .from(workoutsTable)
    .where(eq(workoutsTable.id, workoutId))
    .all();
  const presets = new Map<string, Set<number | null>>();
  if (extraIds.length)
    for (const r of tx
      .selectDistinct({
        exerciseId: workoutExercisesTable.exerciseId,
        presetId: workoutsTable.presetId,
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
          inArray(workoutExercisesTable.exerciseId, extraIds)
        )
      )
      .all()) {
      let set = presets.get(r.exerciseId);
      if (!set) presets.set(r.exerciseId, (set = new Set()));
      set.add(r.presetId);
    }
  return { rows, exercises, lastSets, home: { presetId: w?.presetId ?? null, presets } };
};

const addBackIds = (actions: GuardrailAction[]) =>
  actions.flatMap(a => (a.fix?.kind === "addBack" ? [a.fix.exerciseId] : []));

const json = (g: WeGuardrail) => JSON.stringify(g);

/** Writes a plan into the workout and moves its actions on */
const writeFixes = (
  tx: Tx,
  workoutId: string,
  rows: { section: string; position: number }[],
  writes: FixWrites,
  actions: GuardrailAction[],
  now: Date
) => {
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

  const byId = new Map(actions.map(a => [a.id, a]));
  for (const a of writes.applied)
    tx.update(guardrailActionTable)
      .set({
        fix: serializeFix(a.fix, byId.get(a.id)?.warning),
        appliedWorkoutId: workoutId,
        // A deload's week, from its first workout (spec 3.1)
        ...(a.fix.kind === "deload" ? { until: a.fix.until } : {}),
      })
      .where(eq(guardrailActionTable.id, a.id))
      .run();
};

/**
 * Writes the live fixes into a just-started workout (spec 2.2). Synchronous, so it runs inside
 * startWorkout's transaction. Actions already written into this workout are left out; with
 * `onlyActionId`, only that one is written (a fix tapped on a start card).
 */
export const applyGuardrailFixes = (tx: Tx, workoutId: string, onlyActionId?: string) => {
  const now = new Date();
  const live = actionsToApply(actionsSync(tx), workoutId, now, onlyActionId);
  if (!live.length) return;
  const { rows, exercises, lastSets, home } = readPlan(tx, workoutId, addBackIds(live));
  writeFixes(tx, workoutId, rows, planFixWrites(exercises, live, lastSets, now, home), live, now);
};

/**
 * A new ease-in tapped on a start card after the old one (now undone) was written into this
 * workout: the exercises' sets go back to before the fixes, and the fixes written here run again
 * with the new one (replanWorkout)
 */
export const replanGuardrailFixes = (tx: Tx, workoutId: string, newActionId: string) => {
  const now = new Date();
  const actions = actionsSync(tx);
  const { rows, exercises, lastSets } = readPlan(tx, workoutId, addBackIds(actions));
  const { resets, writes } = replanWorkout(
    exercises,
    actions,
    workoutId,
    newActionId,
    lastSets,
    now
  );
  for (const r of resets)
    tx.update(workoutExercisesTable)
      .set({ plannedSets: r.plannedSets, guardrail: json(r.guardrail) })
      .where(eq(workoutExercisesTable.id, r.weId))
      .run();
  writeFixes(tx, workoutId, rows, writes, actions, now);
};

/** After a workout-wide Undo: the other per-exercise fixes go back on the exercises it restored */
export const reapplyFixesTx = (tx: Tx, workoutId: string, weIds: string[]) => {
  const { exercises, lastSets } = readPlan(tx, workoutId, []);
  const updates = reapplyAfterUndo(
    exercises,
    actionsSync(tx),
    workoutId,
    weIds,
    lastSets,
    new Date()
  );
  for (const u of updates)
    tx.update(workoutExercisesTable)
      .set({ plannedSets: u.plannedSets, guardrail: json(u.guardrail) })
      .where(eq(workoutExercisesTable.id, u.weId))
      .run();
};
