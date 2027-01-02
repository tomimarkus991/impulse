import {
  bodyLogTable,
  equipmentTable,
  eventsTable,
  exerciseGroupItemTable,
  exerciseGroupTable,
  exercisesTable,
  foodLogTable,
  goalTable,
  guardrailActionTable,
  loadPlanEventTable,
  loadPlanTable,
  measurementSessionTable,
  measurementTable,
  painTable,
  presetsTable,
  templateItemsTable,
  waterLogTable,
  weighInTable,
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
export type SelectExerciseGroup = typeof exerciseGroupTable.$inferSelect;
export type SelectExerciseGroupItem = typeof exerciseGroupItemTable.$inferSelect;
export type SelectPain = typeof painTable.$inferSelect;
export type SelectBodyLog = typeof bodyLogTable.$inferSelect;
export type SelectWeighIn = typeof weighInTable.$inferSelect;
export type SelectMeasurementSession = typeof measurementSessionTable.$inferSelect;
export type SelectMeasurement = typeof measurementTable.$inferSelect;
export type SelectFoodLog = typeof foodLogTable.$inferSelect;
export type SelectWaterLog = typeof waterLogTable.$inferSelect;
export type SelectGoal = typeof goalTable.$inferSelect;
export type CreateGoal = typeof goalTable.$inferInsert;
export type SelectLoadPlan = typeof loadPlanTable.$inferSelect;
export type CreateLoadPlan = typeof loadPlanTable.$inferInsert;
export type SelectLoadPlanEvent = typeof loadPlanEventTable.$inferSelect;
export type SelectGuardrailAction = typeof guardrailActionTable.$inferSelect;
export type InsertGuardrailAction = typeof guardrailActionTable.$inferInsert;
export type SelectWorkout = typeof workoutsTable.$inferSelect;
export type SelectWorkoutExercise = typeof workoutExercisesTable.$inferSelect;
export type SelectWorkoutSet = typeof workoutSetsTable.$inferSelect;
export type SelectWorkoutSetSegment = typeof workoutSetSegmentsTable.$inferSelect;

// distance: a run or ride, logged as km, time and average heart rate
export type ExerciseKind = "reps" | "time" | "duration" | "distance";
export type LoadStyle = "bodyweight" | "external";
export type Section = "warmup" | "main" | "accessory";
// The last five are day outcomes without sets (see workout/eventOutcome)
export type WorkoutStatus =
  "active" | "finished" | "cancelled" | "sick" | "injured" | "rested" | "didnt_rest";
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
  "head",
] as const;
export type Area = (typeof AREAS)[number];

/** The fingers of a hand, thumb first: which ones a fingers pain spot names (pain.digits) */
export const DIGITS = ["thumb", "index", "middle", "ring", "little"] as const;
export type Digit = (typeof DIGITS)[number];

/** Muscle groups of the library and the body map, front to back and top to bottom. */
export const MUSCLES = [
  "chest",
  "shoulders",
  "biceps",
  "triceps",
  "forearms",
  "lats",
  "upper_back",
  "traps",
  "abs",
  "obliques",
  "lower_back",
  "glutes",
  "hip_flexors",
  "quads",
  "hamstrings",
  "adductors",
  "calves",
  "shins",
] as const;
export type Muscle = (typeof MUSCLES)[number];

/**
 * Parts of the glutes an exercise works: max, or the side glutes (med and min), which the
 * library's source lists as abductors. The source can't tell med from min apart.
 */
export const GLUTE_PARTS = ["max", "side"] as const;
export type GlutePart = (typeof GLUTE_PARTS)[number];
