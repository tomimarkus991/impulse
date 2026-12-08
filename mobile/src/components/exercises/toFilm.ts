import { exerciseImageUri } from "../../db/exerciseImages";
import { libraryPhotos } from "../../db/seed/library";
import type { SelectExercise } from "../../db/types";
import { showFilmingTools } from "../../utils/buildVariant";
import { isToFilm } from "../../workout/exerciseFilter";

/**
 * Whether the exercise has no picture yet, its own or the library's (free-exercise-db or wger);
 * undefined in production builds, where the badge and the filter are hidden (the filter then
 * ignores toFilmOnly).
 */
export const toFilm = showFilmingTools
  ? (exercise: SelectExercise) =>
      isToFilm(exercise, e => exerciseImageUri(e) != null || libraryPhotos(e.id).length > 0)
  : undefined;
