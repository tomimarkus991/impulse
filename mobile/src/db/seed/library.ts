import type { GlutePart, Muscle } from "../types";
import seed from "./exercises.json";

/** What the library knows about an exercise beyond the phone's columns. */
export type LibraryInfo = {
  muscles: { primary: Muscle[]; secondary: Muscle[] };
  /** Which parts of the glutes it works, main or helping; empty when it doesn't work them */
  gluteParts: GlutePart[];
  /** As the source lists it, e.g. "body only", "dumbbell", "e-z curl bar" */
  equipment: string | null;
  level: "beginner" | "intermediate" | "expert" | null;
  instructions: string[];
};

const INFO = new Map(
  seed.map(e => [
    e.id,
    {
      muscles: e.muscles as LibraryInfo["muscles"],
      gluteParts: ("gluteParts" in e ? e.gluteParts : []) as GlutePart[],
      equipment: e.equipment,
      level: e.level as LibraryInfo["level"],
      instructions: e.instructions,
    },
  ])
);
const PRIORITY = new Map(seed.map(e => [e.id, e.priority]));

/** Muscles, equipment, level and instructions of a library exercise; null for one made in the app. */
export const libraryInfo = (exerciseId: string): LibraryInfo | null => INFO.get(exerciseId) ?? null;

/**
 * The order for filming library exercises: 1 first. Only for the library's owner, so the app
 * shows it in development builds only. Null for the user's own exercises.
 */
export const libraryPriority = (exerciseId: string) => PRIORITY.get(exerciseId) ?? null;

const PHOTO_PREFIX = "free-exercise-db:";
const PHOTO_SOURCE = new Map(
  seed.flatMap(e =>
    e.source?.startsWith(PHOTO_PREFIX) ? [[e.id, e.source.slice(PHOTO_PREFIX.length)] as const] : []
  )
);

/**
 * The exercise's id in free-exercise-db (public domain), which has a start and an end photo for
 * it; null for library exercises from elsewhere and the user's own.
 */
export const libraryPhotoSource = (exerciseId: string) => PHOTO_SOURCE.get(exerciseId) ?? null;
