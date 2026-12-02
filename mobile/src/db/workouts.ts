import { and, eq, inArray, isNotNull } from "drizzle-orm";
import { db } from "../../app/_layout";
import { markDataChanged } from "../sync/upload";
import { workoutMinutes } from "../utils/week";
import {
  workoutExercisesTable,
  workoutSetSegmentsTable,
  workoutSetsTable,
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

/** eventId → minutes each finished session took, for the week view's "✓ Done · 52 min". */
export const loadFinishedDurations = async () => {
  const rows = await db
    .select({
      eventId: workoutsTable.eventId,
      startedAt: workoutsTable.startedAt,
      finishedAt: workoutsTable.finishedAt,
    })
    .from(workoutsTable)
    .where(and(eq(workoutsTable.status, "finished"), isNotNull(workoutsTable.eventId)));

  const result = new Map<number, number>();
  for (const r of rows) {
    const minutes = workoutMinutes(r.startedAt, r.finishedAt);
    if (minutes != null) result.set(r.eventId as number, minutes);
  }
  return result;
};

/** Deletes a session and its exercises, sets and segments. The calendar event stays. */
export const deleteWorkoutTx = (tx: Tx, workoutId: string) => {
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
  tx.delete(workoutExercisesTable).where(eq(workoutExercisesTable.workoutId, workoutId)).run();
  tx.delete(workoutsTable).where(eq(workoutsTable.id, workoutId)).run();
};

export const deleteWorkout = (workoutId: string) => {
  db.transaction(tx => deleteWorkoutTx(tx, workoutId));
  markDataChanged();
};
