import {
  equipmentTable,
  eventsTable,
  exercisesTable,
  presetsTable,
  templateItemsTable,
  workoutExercisesTable,
  workoutSetSegmentsTable,
  workoutSetsTable,
  workoutsTable,
} from "./schema";

export type SelectEvent = typeof eventsTable.$inferSelect;
export type CreateEvent = typeof eventsTable.$inferInsert;

export type SelectPreset = typeof presetsTable.$inferSelect;
export type CreatePreset = typeof presetsTable.$inferInsert;

export type SelectEquipment = typeof equipmentTable.$inferSelect;
export type SelectExercise = typeof exercisesTable.$inferSelect;
export type SelectTemplateItem = typeof templateItemsTable.$inferSelect;
export type SelectWorkout = typeof workoutsTable.$inferSelect;
export type SelectWorkoutExercise = typeof workoutExercisesTable.$inferSelect;
export type SelectWorkoutSet = typeof workoutSetsTable.$inferSelect;
export type SelectWorkoutSetSegment = typeof workoutSetSegmentsTable.$inferSelect;

export type ExerciseKind = "reps" | "time" | "duration";
export type LoadStyle = "bodyweight" | "external";
export type Section = "warmup" | "main" | "accessory";
export type WorkoutStatus = "active" | "finished" | "cancelled";
export type WorkoutExerciseStatus = "planned" | "skipped" | "added";
export type SegmentKind = "full" | "partial" | "negative";
export type Side = "both" | "left" | "right";
export type BandUse = { equipmentId: string; wraps: 1 | 2 };

export const PATTERNS = [
  "vertical_pull",
  "horizontal_pull",
  "vertical_push",
  "horizontal_push",
  "straight_arm",
  "arms",
  "legs",
  "core",
  "wrist_forearm",
  "mobility",
  "cardio",
] as const;
export type Pattern = (typeof PATTERNS)[number];

export const AREAS = [
  "wrist",
  "fingers",
  "elbow",
  "shoulder",
  "trapezius_neck",
  "lower_back",
  "knee",
  "ankle",
] as const;
export type Area = (typeof AREAS)[number];
