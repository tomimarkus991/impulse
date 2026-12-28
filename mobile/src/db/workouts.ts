import { addDays } from "date-fns";
import { and, eq, gte, inArray, isNotNull, lt } from "drizzle-orm";
import { db } from "../../app/_layout";
import { markDataChanged } from "../sync/upload";
import { workoutMinutes } from "../utils/week";
import { reopenFixesTx } from "./guardrails";
import { deletePainForWorkout } from "./pain";
import {
  workoutExercisesTable,
  workoutSetSegmentsTable,
  workoutSetsTable,
  eventsTable,
  workoutsTable,
} from "./schema";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export const hasWorkoutsForPreset = async (presetId: number) =>
  (
    await db
      .select({ id: workoutsTable.id })
      .from(workoutsTable)
      .where(eq(workoutsTable.presetId, presetId))
      .limit(1)
  ).length > 0;

/**
 * A session's minutes once finished (null while it runs), and its start when it was logged live
 * in the app
 */
export type SessionTime = { minutes: number | null; startedAt: string | null };

/**
 * eventId → how long each finished session took and, for one logged live in the app, when it
 * started (a typed-in one's times aren't real), for the week view's "✓ Done · 18:30 · 52 min".
 * A running session has only its start: "In progress · since 18:30".
 */
export const loadSessionTimes = async () => {
  const rows = await db
    .select({
      eventId: workoutsTable.eventId,
      startedAt: workoutsTable.startedAt,
      finishedAt: workoutsTable.finishedAt,
      pausedMs: workoutsTable.pausedMs,
      source: workoutsTable.source,
      status: workoutsTable.status,
    })
    .from(workoutsTable)
    .where(
      and(inArray(workoutsTable.status, ["finished", "active"]), isNotNull(workoutsTable.eventId))
    );

  const result = new Map<number, SessionTime>();
  for (const r of rows) {
    if (r.status === "active") {
      if (r.source === "app")
        result.set(r.eventId as number, { minutes: null, startedAt: r.startedAt });
      continue;
    }
    const minutes = workoutMinutes(r.startedAt, r.finishedAt, r.pausedMs);
    if (minutes != null)
      result.set(r.eventId as number, {
        minutes,
        startedAt: r.source === "app" ? r.startedAt : null,
      });
  }
  return result;
};

/** eventId → metres run or ridden in each finished session, for the week view's "5.2 km". */
export const loadFinishedDistances = async () => {
  const rows = await db
    .select({ eventId: workoutsTable.eventId, distanceM: workoutSetSegmentsTable.distanceM })
    .from(workoutSetSegmentsTable)
    .innerJoin(workoutSetsTable, eq(workoutSetsTable.id, workoutSetSegmentsTable.workoutSetId))
    .innerJoin(
      workoutExercisesTable,
      eq(workoutExercisesTable.id, workoutSetsTable.workoutExerciseId)
    )
    .innerJoin(workoutsTable, eq(workoutsTable.id, workoutExercisesTable.workoutId))
    .where(
      and(
        eq(workoutsTable.status, "finished"),
        isNotNull(workoutsTable.eventId),
        isNotNull(workoutSetSegmentsTable.distanceM)
      )
    );

  const result = new Map<number, number>();
  for (const r of rows) {
    const id = r.eventId as number;
    result.set(id, (result.get(id) ?? 0) + (r.distanceM ?? 0));
  }
  return result;
};

/** eventId → note of a day outcome (e.g. why you didn't train), for the week view's subline. */
export const loadOutcomeNotes = async () => {
  const rows = await db
    .select({ eventId: workoutsTable.eventId, note: workoutsTable.note })
    .from(workoutsTable)
    .where(and(isNotNull(workoutsTable.eventId), isNotNull(workoutsTable.note)));
  return new Map(rows.map(r => [r.eventId as number, r.note as string]));
};

/** Finished workouts on a calendar event: where each session's goal pill goes */
export const loadFinishedWorkouts = () =>
  db
    .select({
      id: workoutsTable.id,
      eventId: workoutsTable.eventId,
      startedAt: workoutsTable.startedAt,
      finishedAt: workoutsTable.finishedAt,
    })
    .from(workoutsTable)
    .where(and(eq(workoutsTable.status, "finished"), isNotNull(workoutsTable.eventId)));

/**
 * Calendar events and sessions around the given days, for the presets tab's week strip.
 * Stored times are UTC, so a day of slack each side; presetWeek picks the exact local days.
 */
export const loadWeekActivity = async (days: Date[]) => {
  const from = addDays(days[0], -1).toISOString();
  const to = addDays(days[days.length - 1], 2).toISOString();
  const [events, workouts] = await Promise.all([
    db
      .select({
        id: eventsTable.id,
        presetId: eventsTable.presetId,
        title: eventsTable.title,
        start: eventsTable.start,
      })
      .from(eventsTable)
      .where(and(gte(eventsTable.start, from), lt(eventsTable.start, to))),
    db
      .select({
        eventId: workoutsTable.eventId,
        presetId: workoutsTable.presetId,
        status: workoutsTable.status,
        startedAt: workoutsTable.startedAt,
      })
      .from(workoutsTable)
      .where(and(gte(workoutsTable.startedAt, from), lt(workoutsTable.startedAt, to))),
  ]);
  return { events, workouts };
};

/** Deletes a session and its exercises, sets and segments. The calendar event stays. */
export const deleteWorkoutTx = (tx: Tx, workoutId: string) => {
  reopenFixesTx(tx, workoutId);
  const exerciseIds = tx
    .select({ id: workoutExercisesTable.id })
    .from(workoutExercisesTable)
    .where(eq(workoutExercisesTable.workoutId, workoutId))
    .all()
    .map(r => r.id);

  if (exerciseIds.length) {
    const setIds = tx
      .select({ id: workoutSetsTable.id })
      .from(workoutSetsTable)
      .where(inArray(workoutSetsTable.workoutExerciseId, exerciseIds))
      .all()
      .map(r => r.id);

    if (setIds.length) {
      tx.delete(workoutSetSegmentsTable)
        .where(inArray(workoutSetSegmentsTable.workoutSetId, setIds))
        .run();
    }
    tx.delete(workoutSetsTable)
      .where(inArray(workoutSetsTable.workoutExerciseId, exerciseIds))
      .run();
  }
  deletePainForWorkout(tx, workoutId);
  tx.delete(workoutExercisesTable).where(eq(workoutExercisesTable.workoutId, workoutId)).run();
  tx.delete(workoutsTable).where(eq(workoutsTable.id, workoutId)).run();
};

export const deleteWorkout = (workoutId: string) => {
  db.transaction(tx => deleteWorkoutTx(tx, workoutId));
  markDataChanged();
};

/**
 * Deletes a workout nothing was filled in on: no set (logged or skipped), no RPE and no note.
 * "Log workout" on a past day calls it on leaving, so a look without logging leaves no workout.
 * Returns whether it was deleted.
 */
export const deleteIfEmpty = (workoutId: string) => {
  const deleted = db.transaction(tx => {
    const w = tx
      .select({ rpe: workoutsTable.rpe, note: workoutsTable.note })
      .from(workoutsTable)
      .where(eq(workoutsTable.id, workoutId))
      .all()[0];
    if (!w || w.rpe != null || w.note) return false;
    const set = tx
      .select({ id: workoutSetsTable.id })
      .from(workoutSetsTable)
      .innerJoin(
        workoutExercisesTable,
        eq(workoutExercisesTable.id, workoutSetsTable.workoutExerciseId)
      )
      .where(eq(workoutExercisesTable.workoutId, workoutId))
      .limit(1)
      .all();
    if (set.length) return false;
    deleteWorkoutTx(tx, workoutId);
    return true;
  });
  if (deleted) markDataChanged();
  return deleted;
};
