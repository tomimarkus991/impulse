import { asc, eq } from "drizzle-orm";
import { db } from "../../app/_layout";
import { deleteImageFile } from "./exerciseImages";
import { endLoneSupersets } from "./supersets";
import { markDataChanged } from "../sync/upload";
import { newId } from "./ids";
import {
  exerciseGroupItemTable,
  exercisesTable,
  templateItemsTable,
  workoutExercisesTable,
  workoutSetsTable,
} from "./schema";
import type { Area, GlutePart, Muscle, SelectExercise } from "./types";
import type { ExerciseSetting } from "../workout/settings";

export type ExerciseInput = Pick<
  SelectExercise,
  "name" | "kind" | "perSide" | "loadStyle" | "pattern"
> & {
  areas: Area[];
  muscles: { primary: Muscle[]; secondary: Muscle[] };
  gluteParts: GlutePart[];
  /** A filter group (bodyweight, dumbbell…), or the library's own name when left as it was */
  equipment: string | null;
  level: string | null;
  /** Spec 26: stored only when given, so an untouched library exercise keeps using the library's */
  settings?: ExerciseSetting[];
};

/** The form's values as columns: the lists stored as JSON */
const toColumns = (input: Partial<ExerciseInput>) => {
  const { areas, muscles, gluteParts, settings, ...rest } = input;
  return {
    ...rest,
    ...(areas && { areas: JSON.stringify(areas) }),
    ...(muscles && { muscles: JSON.stringify(muscles) }),
    ...(gluteParts && { gluteParts: JSON.stringify(gluteParts) }),
    ...(settings && { settings: JSON.stringify(settings) }),
  };
};

/** Whether any set was ever logged for the exercise: removing a setting asks first then */
export const hasLoggedSets = async (exerciseId: string) =>
  (
    await db
      .select({ id: workoutSetsTable.id })
      .from(workoutSetsTable)
      .innerJoin(
        workoutExercisesTable,
        eq(workoutExercisesTable.id, workoutSetsTable.workoutExerciseId)
      )
      .where(eq(workoutExercisesTable.exerciseId, exerciseId))
      .limit(1)
  ).length > 0;

export const loadExercises = () =>
  db.select().from(exercisesTable).orderBy(asc(exercisesTable.name));

export const parseAreas = (exercise: Pick<SelectExercise, "areas">): Area[] => {
  try {
    return JSON.parse(exercise.areas) as Area[];
  } catch {
    return [];
  }
};

/** `image` is a photo picked while creating, already copied into the images folder */
export const createExercise = async (input: ExerciseInput, image: string | null = null) => {
  const [row] = await db
    .insert(exercisesTable)
    .values({
      ...toColumns(input),
      id: newId(),
      name: input.name,
      kind: input.kind,
      pattern: input.pattern,
      image,
    })
    .returning();
  markDataChanged();
  return row;
};

export const updateExercise = async (
  id: string,
  input: Partial<ExerciseInput & { archived: boolean }>
) => {
  await db.update(exercisesTable).set(toColumns(input)).where(eq(exercisesTable.id, id));
  markDataChanged();
};

/** Remembers a step picked in the set editor: the kg under the weight, or a hold's seconds. */
export const setExerciseStep = async (
  id: string,
  step: { loadStepKg: number } | { timeStepSec: number }
) => {
  await db.update(exercisesTable).set(step).where(eq(exercisesTable.id, id));
  markDataChanged();
};

/** Turns warm-up suggestions on or off for the exercise. */
export const setExerciseWarmups = async (id: string, on: boolean) => {
  await db.update(exercisesTable).set({ warmups: on }).where(eq(exercisesTable.id, id));
  markDataChanged();
};

/** Remembers the easier ladder step picked in the warm-up box; null goes back to the default. */
export const setExerciseWarmupStep = async (id: string, stepId: string | null) => {
  await db
    .update(exercisesTable)
    .set({ warmupExerciseId: stepId })
    .where(eq(exercisesTable.id, id));
  markDataChanged();
};

/**
 * Exercises in any session are archived. Unused ones are deleted with their template items and
 * their rows in exercise groups (an archived one keeps both).
 */
export const removeExercise = async (id: string): Promise<"archived" | "deleted"> => {
  const used = await db
    .select({ id: workoutExercisesTable.id })
    .from(workoutExercisesTable)
    .where(eq(workoutExercisesTable.exerciseId, id))
    .limit(1);

  if (used.length) {
    await updateExercise(id, { archived: true });
    return "archived";
  }
  const [row] = await db
    .select({ image: exercisesTable.image })
    .from(exercisesTable)
    .where(eq(exercisesTable.id, id));
  db.transaction(tx => {
    tx.delete(templateItemsTable).where(eq(templateItemsTable.exerciseId, id)).run();
    tx.delete(exerciseGroupItemTable).where(eq(exerciseGroupItemTable.exerciseId, id)).run();
    tx.delete(exercisesTable).where(eq(exercisesTable.id, id)).run();
    endLoneSupersets(tx);
  });
  // The app's own copy of the photo; an archived exercise above keeps it for old workouts
  deleteImageFile(row?.image ?? null);
  markDataChanged();
  return "deleted";
};
