import { exerciseImageUri } from "../../db/exerciseImages";
import { libraryPriority } from "../../db/seed/library";
import type { SelectExercise } from "../../db/types";
import { showFilmingTools } from "../../utils/buildVariant";
import { isToFilm } from "../../workout/exerciseFilter";

/**
 * Whether the exercise is one to film first and has no photo yet; undefined in production
 * builds, where the badge and the filter are hidden (the filter then ignores toFilmOnly).
 */
export const toFilm = showFilmingTools
  ? (exercise: SelectExercise) =>
      isToFilm(exercise, libraryPriority, e => exerciseImageUri(e) != null)
  : undefined;
