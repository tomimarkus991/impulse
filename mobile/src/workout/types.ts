import type { PainEntry } from "./pain";
import type { StyleTag } from "./setTags";
import type { SetSettings } from "./settings";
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
   * Undefined leaves a logged set's style tags as they are. A ghost carries last time's (see
   * lastWorkSets), so ✓ saves the set done the same way.
   */
  style?: StyleTag[];
  /**
   * Tags (serialised like workout_set.tags), a note and pain spots picked with "Tag or note" on a
   * planned row before it is logged; ✓ saves them with the set. Only planned rows carry it.
   */
  pending?: { tags: string; note: string; pain?: PainEntry[] };
  /** A warm-up done as an easier ladder step: that exercise's id (see workout/warmup.ts) */
  asExerciseId?: string;
  /** The exercise's settings for this set (workout/settings.ts); absent when it has none */
  settings?: SetSettings;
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
   * way; lastWorkSets puts them on the work sets ghosts start from. Missing in older fixtures.
   */
  styles?: StyleTag[][];
  /** That workout_exercise's targetMax and plannedSets, for the progression bump; missing in fixtures */
  targetMax?: number | null;
  plannedSets?: number;
  /** The workout's source (workout/source.ts); progression suggestions count only "app". Missing in fixtures */
  source?: string;
  /**
   * Each work set's reps in reserve (spec 33), in order, null where not answered; a 0 holds the
   * bump and 3+ on all counts alone for a step (roadmap 35). Missing in fixtures
   */
  reserves?: (number | null)[];
};

export type ExerciseShape = { kind: ExerciseKind; perSide: boolean; loadStyle: LoadStyle };
