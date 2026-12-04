import type { GlutePart, Muscle } from "../types";
import seed from "./exercises.json";

/** What the library knows about an exercise beyond the phone's columns. */
export type LibraryInfo = {
  muscles: { primary: Muscle[]; secondary: Muscle[] };
  /** Which parts of the glutes it works, main or helping; empty when it doesn't work them */
  gluteParts: GlutePart[];
  /** As the source lists it, e.g. "body only", "dumbbell", "e-z curl bar" */
  equipment: string | null;
  level: "beginner" | "intermediate" | "advanced" | "expert" | "elite" | null;
  instructions: string[];
  /** Common form mistakes; empty when the library has none */
  mistakes: string[];
  /** What it's good for; empty when the library has none */
  benefits: string[];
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
      mistakes: "mistakes" in e ? (e.mistakes as string[]) : [],
      benefits: "benefits" in e ? (e.benefits as string[]) : [],
    },
  ])
);
const PRIORITY = new Map(seed.map(e => [e.id, e.priority]));

/** Whether the user made the exercise themselves, rather than it coming from the library. */
export const isPersonal = (exerciseId: string) => !INFO.has(exerciseId);

const CALISTHENICS = new Set(
  seed.flatMap(e => ("calisthenics" in e && e.calisthenics ? [e.id] : []))
);

/** Whether the library counts it as a calisthenics exercise (bodyweight skills and their steps). */
export const isCalisthenics = (exerciseId: string) => CALISTHENICS.has(exerciseId);

const WARMUP = new Set(seed.flatMap(e => ("warmup" in e && e.warmup ? [e.id] : [])));

/** Whether the library suggests it for warming up (light cardio, joint circles, activation). */
export const isWarmup = (exerciseId: string) => WARMUP.has(exerciseId);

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

const LOAD_STEP = new Map(
  seed.flatMap(e =>
    "loadStepKg" in e && typeof e.loadStepKg === "number" ? [[e.id, e.loadStepKg] as const] : []
  )
);

/** The library's kg step for − / + (0.5 on small weights); null for the usual 1 kg. */
export const libraryLoadStep = (exerciseId: string) => LOAD_STEP.get(exerciseId) ?? null;

/** A step toward a harder exercise: its id, and which step (1 is the easiest). */
export type ProgressionLink = { of: string; step: number };

const PROGRESSIONS = new Map(
  seed.flatMap(e =>
    "progressions" in e && e.progressions?.length
      ? [[e.id, e.progressions as ProgressionLink[]] as const]
      : []
  )
);

/** The harder library exercises this one is a step toward; empty when none. */
export const libraryProgressions = (exerciseId: string): ProgressionLink[] =>
  PROGRESSIONS.get(exerciseId) ?? [];
