import { librarySettings } from "./seed/library";
import { parseExerciseSettings, type ExerciseSetting } from "../workout/settings";

/** The exercise's own settings where set (`[]` is none), otherwise the library's. */
export const exerciseSettings = (exercise: {
  id: string;
  settings: string | null;
}): ExerciseSetting[] => parseExerciseSettings(exercise.settings) ?? librarySettings(exercise.id);
