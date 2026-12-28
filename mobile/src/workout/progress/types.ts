import type { ExerciseKind, LoadStyle, Section } from "../../db/types";
import type { WorkoutSource } from "../source";
import type { SegmentDraft } from "../types";
import type { ExerciseSetting, SetSettings } from "../settings";

/** One working set (not a warm-up, not skipped) of a finished workout, oldest first. */
export type ProgressSet = {
  setId: string;
  workoutId: string;
  exerciseId: string;
  /** The workout's start, ISO */
  startedAt: string;
  /** When this set was confirmed, ISO; goals count only sets after they were made */
  completedAt?: string;
  /** The workout's finish, ISO; null for workouts saved without one */
  finishedAt?: string | null;
  /** The routine section the exercise was in; Notion rows say "main" by default (spec 2.1) */
  section?: Section;
  source: WorkoutSource;
  segments: SegmentDraft[];
  /** The workout's bodyweight, or the last weighed before it (fillBodyweight); null when unknown */
  bodyweightKg?: number | null;
  /** For the hold readout's context line: the set's tags JSON, rest and reps in reserve, the workout's ratings */
  tags?: string;
  restSec?: number | null;
  reserve?: number | null;
  readiness?: number | null;
  rpe?: number | null;
  /** The set's settings values (spec 26); absent for sets without */
  settings?: SetSettings | null;
};

export type ProgressExercise = {
  id: string;
  name: string;
  pattern: string;
  kind: ExerciseKind;
  perSide: boolean;
  loadStyle: LoadStyle;
  /** The user's own photo, for the picture at the top of the exercise's progress */
  image?: string | null;
  /** For the ladder card (workout/progressions): its own steps toward harder exercises */
  progressions?: string | null;
  archived?: boolean;
  /** Its settings, own or the library's (db/exerciseSettings); empty or absent for most */
  settings?: ExerciseSetting[];
};

/** The band fields assistance needs. */
export type BandInfo = { id: string; name: string; assistKg: number | null; strength: string };

/** A set's values, as spec 2.1 counts them. Null means the set has none of that. */
export type SetValues = {
  /** Most added kg on a full segment with ≥ 1 rep or second */
  kg: number | null;
  /** Most reps on a full segment without band or kg */
  reps: number | null;
  /** Most seconds on a full segment without band or kg */
  seconds: number | null;
  /** Least assistance on a full segment with bands and ≥ 1 rep or second */
  assist: number | null;
  /** That segment's band ids, for the label */
  bandIds: string[];
  /** Has a full segment with no band */
  noBand: boolean;
  /** Has a full segment with a band */
  banded: boolean;
  /** The best reps / seconds of any full segment (any load), for chart "Reps" / "Time" */
  anyReps: number | null;
  anySeconds: number | null;
};
