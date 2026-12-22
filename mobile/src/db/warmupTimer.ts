import { and, asc, desc, eq, ne } from "drizzle-orm";
import { db } from "../../app/_layout";
import { markDataChanged } from "../sync/upload";
import { plannedSettingsAt } from "../workout/plannedDrafts";
import { parseSetSettings, startSettings, type SetSettings } from "../workout/settings";
import { exerciseSettings } from "./exerciseSettings";
import { toTimedTarget } from "../workout/timedRows";
import type { StepSide } from "../workout/warmupTimer/queue";
import { confirmSet, updateSet } from "./workoutSession";
import { syncGroupsTx, updateRoutineRowTx } from "./exerciseGroups";
import {
  exercisesTable,
  templateItemsTable,
  workoutExercisesTable,
  workoutSetsTable,
  workoutsTable,
} from "./schema";
import type { LoadStyle, Section } from "./types";

const presetOf = (workoutId: string) =>
  db
    .select({ presetId: workoutsTable.presetId })
    .from(workoutsTable)
    .where(eq(workoutsTable.id, workoutId))
    .all()[0]?.presetId ?? null;

/**
 * A section's Play, the first time: every row of that section in the workout and in its routine
 * that isn't timed yet becomes timed, its target converted to seconds, both sides together for a
 * per-side exercise (spec 2.3).
 */
export const makeSectionTimed = (workoutId: string, section: Section) => {
  const presetId = presetOf(workoutId);
  db.transaction(tx => {
    const today = tx
      .select({
        row: workoutExercisesTable,
        kind: exercisesTable.kind,
        perSide: exercisesTable.perSide,
      })
      .from(workoutExercisesTable)
      .innerJoin(exercisesTable, eq(exercisesTable.id, workoutExercisesTable.exerciseId))
      .where(
        and(
          eq(workoutExercisesTable.workoutId, workoutId),
          eq(workoutExercisesTable.section, section),
          eq(workoutExercisesTable.timed, false)
        )
      )
      .all();
    for (const { row, kind, perSide } of today)
      tx.update(workoutExercisesTable)
        .set({ timed: true, ...toTimedTarget(kind, row.targetMin, row.targetMax, perSide) })
        .where(eq(workoutExercisesTable.id, row.id))
        .run();
    if (presetId == null) return;
    const routine = tx
      .select({
        row: templateItemsTable,
        kind: exercisesTable.kind,
        perSide: exercisesTable.perSide,
      })
      .from(templateItemsTable)
      .innerJoin(exercisesTable, eq(exercisesTable.id, templateItemsTable.exerciseId))
      .where(
        and(
          eq(templateItemsTable.presetId, presetId),
          eq(templateItemsTable.section, section),
          eq(templateItemsTable.timed, false)
        )
      )
      .all();
    // A group row's timed and seconds are its group's: once per group row, every routine takes them
    const groupItems = new Set<string>();
    const groups = routine.flatMap(({ row, kind, perSide }) => {
      if (row.groupItemId && groupItems.has(row.groupItemId)) return [];
      if (row.groupItemId) groupItems.add(row.groupItemId);
      return [
        updateRoutineRowTx(tx, row.id, {
          timed: true,
          ...toTimedTarget(kind, row.targetMin, row.targetMax, perSide),
        }),
      ];
    });
    syncGroupsTx(tx, groups);
  });
  markDataChanged();
};

/**
 * A timed row's new seconds, today and in its routine. The routine row is matched by order:
 * the n-th row with this exercise in its section today is the routine's n-th one there. Rows added today only
 * (status "added": ready drills, + Exercise) aren't the routine's, so they don't count and save
 * to today only. A routine row not timed yet keeps its reps.
 */
export const setTimedSeconds = (workoutExerciseId: string, seconds: number) => {
  db.transaction(tx => {
    const we = tx
      .select()
      .from(workoutExercisesTable)
      .where(eq(workoutExercisesTable.id, workoutExerciseId))
      .all()[0];
    if (!we) return;
    tx.update(workoutExercisesTable)
      .set({ targetMin: seconds, targetMax: seconds })
      .where(eq(workoutExercisesTable.id, workoutExerciseId))
      .run();
    const presetId = tx
      .select({ presetId: workoutsTable.presetId })
      .from(workoutsTable)
      .where(eq(workoutsTable.id, we.workoutId))
      .all()[0]?.presetId;
    if (presetId == null || we.status === "added") return;
    const nth = tx
      .select({ id: workoutExercisesTable.id })
      .from(workoutExercisesTable)
      .where(
        and(
          eq(workoutExercisesTable.workoutId, we.workoutId),
          eq(workoutExercisesTable.section, we.section),
          eq(workoutExercisesTable.exerciseId, we.exerciseId),
          ne(workoutExercisesTable.status, "added")
        )
      )
      .orderBy(asc(workoutExercisesTable.position))
      .all()
      .findIndex(r => r.id === workoutExerciseId);
    const item = tx
      .select({ id: templateItemsTable.id, timed: templateItemsTable.timed })
      .from(templateItemsTable)
      .where(
        and(
          eq(templateItemsTable.presetId, presetId),
          eq(templateItemsTable.section, we.section),
          eq(templateItemsTable.exerciseId, we.exerciseId)
        )
      )
      .orderBy(asc(templateItemsTable.position))
      .all()[nth];
    // A group row's seconds are its group's, in every routine
    if (item?.timed)
      syncGroupsTx(tx, [
        updateRoutineRowTx(tx, item.id, { targetMin: seconds, targetMax: seconds }),
      ]);
  });
  markDataChanged();
};

/**
 * The settings a timed set starts with, matching the strip's start when nothing was touched: the
 * row's planned values, else startSettings from this workout's finished work sets of the exercise
 * (every card of it) and last time's, so a list starts at its first option and a removed option
 * goes back to it. Null for an exercise without settings.
 */
const startSettingsFor = (workoutExerciseId: string, setNumber: number): SetSettings | null => {
  const we = db
    .select({
      plannedDrafts: workoutExercisesTable.plannedDrafts,
      exerciseId: workoutExercisesTable.exerciseId,
      workoutId: workoutExercisesTable.workoutId,
      exercise: { id: exercisesTable.id, settings: exercisesTable.settings },
    })
    .from(workoutExercisesTable)
    .innerJoin(exercisesTable, eq(exercisesTable.id, workoutExercisesTable.exerciseId))
    .where(eq(workoutExercisesTable.id, workoutExerciseId))
    .all()[0];
  if (!we) return null;
  const settings = exerciseSettings(we.exercise);
  if (!settings.length) return null;
  const planned = plannedSettingsAt(we.plannedDrafts, setNumber - 1);
  if (planned) return planned;
  const doneSets = (workoutId: string) =>
    and(
      eq(workoutExercisesTable.workoutId, workoutId),
      eq(workoutExercisesTable.exerciseId, we.exerciseId),
      eq(workoutSetsTable.warmup, false),
      eq(workoutSetsTable.skipped, false)
    );
  const thisWorkout = db
    .select({ settings: workoutSetsTable.settings })
    .from(workoutSetsTable)
    .innerJoin(
      workoutExercisesTable,
      eq(workoutExercisesTable.id, workoutSetsTable.workoutExerciseId)
    )
    .where(doneSets(we.workoutId))
    .orderBy(asc(workoutSetsTable.completedAt))
    .all();
  // Last time: the newest finished workout with the exercise, not a result logged on Progress
  const lastWorkout = db
    .select({ id: workoutsTable.id })
    .from(workoutExercisesTable)
    .innerJoin(workoutsTable, eq(workoutsTable.id, workoutExercisesTable.workoutId))
    .where(
      and(
        eq(workoutExercisesTable.exerciseId, we.exerciseId),
        eq(workoutsTable.status, "finished"),
        ne(workoutsTable.source, "log"),
        ne(workoutsTable.id, we.workoutId)
      )
    )
    .orderBy(desc(workoutsTable.startedAt))
    .limit(1)
    .all()[0];
  const lastTime = lastWorkout
    ? db
        .select({ settings: workoutSetsTable.settings })
        .from(workoutSetsTable)
        .innerJoin(
          workoutExercisesTable,
          eq(workoutExercisesTable.id, workoutSetsTable.workoutExerciseId)
        )
        .where(doneSets(lastWorkout.id))
        .orderBy(asc(workoutExercisesTable.position), asc(workoutSetsTable.position))
        .all()
    : [];
  const parsed = (rows: { settings: string | null }[]) =>
    rows.map(r => parseSetSettings(r.settings));
  return startSettings(settings, parsed(thisWorkout), parsed(lastTime));
};

/**
 * A set the timer finished: seconds only, one segment per side. `setNumber` is the card's row: a
 * row already logged or skipped (a step played again with ⏮) has its set replaced, never doubled.
 */
export const logTimedSet = (
  workoutExerciseId: string,
  setNumber: number,
  sides: { side: StepSide; seconds: number }[],
  loadStyle: LoadStyle,
  bodyweightKg: number | null
) => {
  const draft = {
    warmup: false,
    segments: sides.map(s => ({
      kind: "full" as const,
      side: s.side,
      reps: null,
      seconds: s.seconds,
      loadKg: null,
      bands: [],
    })),
  };
  const existing = db
    .select({ id: workoutSetsTable.id, settings: workoutSetsTable.settings })
    .from(workoutSetsTable)
    .where(
      and(
        eq(workoutSetsTable.workoutExerciseId, workoutExerciseId),
        eq(workoutSetsTable.warmup, false)
      )
    )
    .orderBy(asc(workoutSetsTable.position))
    .all()[setNumber - 1];
  // A row played again keeps the values it was logged with
  const settings = existing?.settings ? null : startSettingsFor(workoutExerciseId, setNumber);
  const withSettings = settings ? { ...draft, settings } : draft;
  if (!existing) return confirmSet(workoutExerciseId, withSettings, loadStyle, bodyweightKg);
  db.update(workoutSetsTable)
    .set({ skipped: false, completedAt: new Date().toISOString() })
    .where(eq(workoutSetsTable.id, existing.id))
    .run();
  updateSet(existing.id, withSettings, loadStyle, bodyweightKg);
  return existing.id;
};
