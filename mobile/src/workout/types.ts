import type { BandUse, ExerciseKind, LoadStyle, SegmentKind, Side } from "../db/types";

/** A segment as edited/shown, before it has ids. */
export type SegmentDraft = {
  kind: SegmentKind;
  side: Side;
  reps: number | null;
  seconds: number | null;
  loadKg: number | null;
  bands: BandUse[];
};

export type SetDraft = { warmup: boolean; segments: SegmentDraft[] };

/** One past workout_exercise of an exercise, with its confirmed sets in position order. */
export type HistoryEntry = {
  workoutExerciseId: string;
  presetId: number | null;
  startedAt: string;
  sets: SetDraft[];
};

export type ExerciseShape = { kind: ExerciseKind; perSide: boolean; loadStyle: LoadStyle };
