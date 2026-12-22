import { eq } from "drizzle-orm";
import { db } from "../../app/_layout";
import { markDataChanged } from "../sync/upload";
import { newId } from "./ids";
import { workoutExercisesTable, workoutSetSegmentsTable, workoutSetsTable, workoutsTable } from "./schema";
import type { BandUse, LoadStyle } from "./types";
import { totalKg } from "../workout/totalKg";
import { serializeSetSettings, type SetSettings } from "../workout/settings";
import { deleteWorkoutTx } from "./workouts";

export type ResultInput = {
  exerciseId: string;
  perSide: boolean;
  kind: "reps" | "time";
  loadStyle: LoadStyle;
  /** Local day at 12:00 */
  date: Date;
  value: number;
  loadKg: number | null;
  bands: BandUse[];
  note: string | null;
  /** The exercise settings it was done at (spec 26) */
  settings?: SetSettings;
};

/**
 * A result done outside a workout (spec 3.1): a finished workout with source "log", no event, no
 * preset and no bodyweight, holding one added exercise with one set. A per-side exercise logs the
 * same value for both sides.
 */
export const saveResult = (r: ResultInput) => {
  const workoutId = newId();
  const weId = newId();
  const setId = newId();
  const at = r.date.toISOString();
  db.transaction(tx => {
    tx.insert(workoutsTable)
      .values({ id: workoutId, eventId: null, presetId: null, status: "finished", startedAt: at, finishedAt: at, source: "log" })
      .run();
    tx.insert(workoutExercisesTable)
      .values({ id: weId, workoutId, exerciseId: r.exerciseId, position: 0, status: "added", plannedSets: 0 })
      .run();
    tx.insert(workoutSetsTable)
      .values({
        id: setId,
        workoutExerciseId: weId,
        position: 0,
        completedAt: at,
        note: r.note,
        settings: serializeSetSettings(r.settings),
      })
      .run();
    const sides = r.perSide ? (["left", "right"] as const) : (["both"] as const);
    tx.insert(workoutSetSegmentsTable)
      .values(
        sides.map((side, position) => ({
          id: newId(),
          workoutSetId: setId,
          position,
          kind: "full",
          side,
          reps: r.kind === "reps" ? r.value : null,
          seconds: r.kind === "time" ? r.value : null,
          loadKg: r.loadKg,
          bands: JSON.stringify(r.bands),
          totalKg: totalKg(r.loadStyle, null, r.loadKg),
        }))
      )
      .run();
  });
  markDataChanged();
};

/** Deletes a logged result's workout, exercise, set and segments. Only for source "log". */
export const deleteResult = (workoutId: string) => {
  db.transaction(tx => {
    const [w] = tx.select({ source: workoutsTable.source }).from(workoutsTable).where(eq(workoutsTable.id, workoutId)).all();
    if (w?.source !== "log") return;
    deleteWorkoutTx(tx, workoutId);
  });
  markDataChanged();
};
