import { asc, eq } from "drizzle-orm";
import { db } from "../../app/_layout";
import { markDataChanged } from "../sync/upload";
import { newId } from "./ids";
import { exercisesTable, templateItemsTable, workoutExercisesTable } from "./schema";
import type { Area, SelectExercise } from "./types";

export type ExerciseInput = Pick<
  SelectExercise,
  "name" | "kind" | "perSide" | "loadStyle" | "pattern"
> & {
  areas: Area[];
};

export const loadExercises = () =>
  db.select().from(exercisesTable).orderBy(asc(exercisesTable.name));

export const parseAreas = (exercise: Pick<SelectExercise, "areas">): Area[] => {
  try {
    return JSON.parse(exercise.areas) as Area[];
  } catch {
    return [];
  }
};

export const createExercise = async (input: ExerciseInput) => {
  const [row] = await db
    .insert(exercisesTable)
    .values({ ...input, id: newId(), areas: JSON.stringify(input.areas) })
    .returning();
  markDataChanged();
  return row;
};

export const updateExercise = async (
  id: string,
  input: Partial<ExerciseInput & { archived: boolean }>
) => {
  const { areas, ...rest } = input;
  await db
    .update(exercisesTable)
    .set({ ...rest, ...(areas ? { areas: JSON.stringify(areas) } : {}) })
    .where(eq(exercisesTable.id, id));
  markDataChanged();
};

/**
 * Exercises in any session are archived. Unused ones are deleted with their template items.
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
  db.transaction(tx => {
    tx.delete(templateItemsTable).where(eq(templateItemsTable.exerciseId, id)).run();
    tx.delete(exercisesTable).where(eq(exercisesTable.id, id)).run();
  });
  markDataChanged();
  return "deleted";
};
