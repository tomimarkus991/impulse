import type { PainEntry } from "./pain";
import type { StyleTag } from "./setTags";
import type { BandUse, ExerciseKind, LoadStyle, SegmentKind, Side } from "../db/types";

/** A segment as edited/shown, before it has ids. */
export type SegmentDraft = {
  kind: SegmentKind;
  side: Side;
  reps: number | null;
  seconds: number | null;
  loadKg: number | null;
  bands: BandUse[];
  /** Distance exercises only: metres and average heart rate (bpm) */
  distanceM?: number | null;
  avgHr?: number | null;
};

export type SetDraft = {
  warmup: boolean;
  segments: SegmentDraft[];
  /**
   * How the reps were done (Explosive…), picked in the set editor and saved as the set's tags.
   * Undefined leaves a logged set's style tags as they are; history never carries it to ghosts.
   */
  style?: StyleTag[];
  /**
   * Tags (serialised like workout_set.tags), a note and pain spots picked with "Tag or note" on a
   * planned row before it is logged; ✓ saves them with the set. Only planned rows carry it.
   */
  pending?: { tags: string; note: string; pain?: PainEntry[] };
  /** A warm-up done as an easier ladder step: that exercise's id (see workout/warmup.ts) */
  asExerciseId?: string;
};

/** One past workout_exercise of an exercise, with its confirmed sets in position order. */
export type HistoryEntry = {
  workoutExerciseId: string;
  presetId: number | null;
  startedAt: string;
  sets: SetDraft[];
  /** Seconds of rest timer before each work set (see restsBefore); missing in older fixtures */
  rests?: (number | null)[];
  /**
   * The style tags (Slow, Paused…) of each work set (see workStyles), to tell a set done another
   * way. Kept apart from `sets` so ghosts never carry them; missing in older fixtures.
   */
  styles?: StyleTag[][];
  /** That workout_exercise's targetMax and plannedSets, for the progression bump; missing in fixtures */
  targetMax?: number | null;
  plannedSets?: number;
};

export type ExerciseShape = { kind: ExerciseKind; perSide: boolean; loadStyle: LoadStyle };
