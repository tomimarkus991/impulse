import { db } from "../../app/_layout";
import { Backup, createBackup } from "../backup/backup";
import {
  bodyLogTable,
  equipmentTable,
  eventsTable,
  exercisesTable,
  goalTable,
  guardrailActionTable,
  painTable,
  presetsTable,
  templateItemsTable,
  workoutExercisesTable,
  workoutSetSegmentsTable,
  workoutSetsTable,
  workoutsTable,
} from "../db/schema";

/** All local data in the backup/snapshot format. */
export const buildLocalSnapshot = async (now = new Date()): Promise<Backup> => {
  const [
    events,
    presets,
    equipment,
    exercises,
    templateItems,
    workouts,
    workoutExercises,
    workoutSets,
    workoutSetSegments,
    pain,
    goals,
    guardrailActions,
    bodyLogs,
  ] = await Promise.all([
    db.select().from(eventsTable),
    db.select().from(presetsTable),
    db.select().from(equipmentTable),
    db.select().from(exercisesTable),
    db.select().from(templateItemsTable),
    db.select().from(workoutsTable),
    db.select().from(workoutExercisesTable),
    db.select().from(workoutSetsTable),
    db.select().from(workoutSetSegmentsTable),
    db.select().from(painTable),
    db.select().from(goalTable),
    db.select().from(guardrailActionTable),
    db.select().from(bodyLogTable),
  ]);

  return createBackup(events, presets, now, {
    equipment,
    exercises,
    templateItems,
    workouts,
    workoutExercises,
    workoutSets,
    workoutSetSegments,
    pain,
    goals,
    guardrailActions,
    bodyLogs,
  });
};
