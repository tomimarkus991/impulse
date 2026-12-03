import { libraryInfo, type LibraryInfo } from "./seed/library";
import type { SelectExercise } from "./types";

export type ExerciseInfo = LibraryInfo;

type DetailColumns = Pick<
  SelectExercise,
  "id" | "muscles" | "gluteParts" | "equipment" | "level" | "instructions"
>;

const parse = <T>(json: string | null): T | null => {
  if (json == null) return null;
  try {
    return JSON.parse(json) as T;
  } catch {
    return null;
  }
};

const EMPTY: ExerciseInfo = {
  muscles: { primary: [], secondary: [] },
  gluteParts: [],
  equipment: null,
  level: null,
  instructions: [],
  mistakes: [],
  benefits: [],
};

// Filters ask for every exercise many times a draw; a row object only changes when it reloads
const cache = new WeakMap<object, ExerciseInfo>();

/**
 * Muscles, glute parts, equipment, level and instructions: the exercise's own where set (made in
 * the app, or edited), otherwise the library's. An exercise with neither gets empty ones.
 */
export const exerciseInfo = (exercise: DetailColumns): ExerciseInfo => {
  const hit = cache.get(exercise);
  if (hit) return hit;
  const base = libraryInfo(exercise.id) ?? EMPTY;
  const info: ExerciseInfo = {
    muscles: parse<ExerciseInfo["muscles"]>(exercise.muscles) ?? base.muscles,
    gluteParts: parse<ExerciseInfo["gluteParts"]>(exercise.gluteParts) ?? base.gluteParts,
    equipment: exercise.equipment ?? base.equipment,
    level: (exercise.level as ExerciseInfo["level"]) ?? base.level,
    instructions: parse<string[]>(exercise.instructions) ?? base.instructions,
    // Only the library has these
    mistakes: base.mistakes,
    benefits: base.benefits,
  };
  cache.set(exercise, info);
  return info;
};
