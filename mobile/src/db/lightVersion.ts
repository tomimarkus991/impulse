import { eq } from "drizzle-orm";
import { db } from "../../app/_layout";
import { markDataChanged } from "../sync/upload";
import {
  versionPlan,
  type VersionPlanExercise,
  type WorkoutVersion,
} from "../workout/lightVersion";
import { workoutExercisesTable } from "./schema";

/**
 * Switches the open workout to `version` (workout/lightVersion): each exercise's sets still to do
 * are cut or given back, and the version is kept in its guardrail JSON. Returns how many planned
 * sets that dropped (less than 0 when sets came back).
 */
export const setWorkoutVersion = (exercises: VersionPlanExercise[], version: WorkoutVersion) => {
  const { updates, dropped } = versionPlan(exercises, version);
  if (!updates.length) return dropped;
  db.transaction(tx => {
    for (const u of updates)
      tx.update(workoutExercisesTable)
        .set({
          plannedSets: u.plannedSets,
          guardrail: u.guardrail ? JSON.stringify(u.guardrail) : null,
        })
        .where(eq(workoutExercisesTable.id, u.weId))
        .run();
  });
  markDataChanged();
  return dropped;
};
