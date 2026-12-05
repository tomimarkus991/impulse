import type { ExerciseKind } from "../db/types";

/** A newly added exercise's target: 8–12 reps for a rep exercise, none for holds, timed work or runs. */
export const startTarget = (kind: ExerciseKind) =>
  kind === "reps" ? { targetMin: 8, targetMax: 12 } : { targetMin: null, targetMax: null };
