import type { WorkoutSource } from "../workout/source";
import type { Pattern } from "../db/types";
import type { Level } from "./levels";

/** A card's symbol (plan 2): an exercise's pattern, or one per counting badge */
export type Glyph = Pattern | "workouts" | "streaks" | "smart";

/** What the card shows in its centre (spec 3, "the mark") */
export type Mark = { glyph: Glyph; main: string; sub: string };

export type BadgeKind = "skill" | "strength" | "consistency" | "smart";

/** What a badge measures; evaluate switches on `type`. */
export type BadgeSource =
  | { type: "skill"; exerciseId: string }
  | {
      type: "track";
      trackId: string;
      exerciseId: string;
      metric: "load" | "reps" | "hold";
      value: number;
    }
  | { type: "workouts"; value: number }
  | { type: "no_gap"; value: number }
  | { type: "balanced" }
  | { type: "rpe"; value: number }
  | { type: "deload" }
  | { type: "steady" }
  | ({ type: "goal"; goalId: string; exerciseId: string; createdAt: string } & GoalSpec);

export type GoalMetric = "load" | "reps" | "hold" | "no_band";

/** What a goal asks for (spec 3.5), plus how its exercise is measured. */
export type GoalSpec = {
  metric: GoalMetric;
  /** kg, reps or seconds; 0 for no_band */
  value: number;
  /** load: reps at that load; no_band: the reps (seconds on a hold) needed */
  minReps: number | null;
  /** A hold: no_band counts seconds */
  time: boolean;
  /** kg is the whole load (a barbell), not added to bodyweight */
  external: boolean;
};

export type Badge = {
  /** URL-safe, stable: "skill-<exerciseId>", "pull-up-kg-20", "workouts-50" */
  id: string;
  kind: BadgeKind;
  name: string;
  /** One line for the detail page: "A pull-up with +20 kg, at least 1 rep" */
  rule: string;
  /** Spec 1: Beginner … Elite */
  level: Level;
  /** The card's symbol and two lines */
  mark: Mark;
  source: BadgeSource;
  /** Steps of one track, count or streak share a group; the grid shows the unlocked ones and the next */
  group?: string;
  /** Skills only: the ladder the exercise belongs to (its first, spec 2.1) and its place on it */
  ladder?: { goalId: string; goalName: string; step: number; of: number };
  /** Week-based (spec 3.3): unlocks when its last week ends, so it's never celebrated */
  quiet?: boolean;
};

export type EarnedBy = { workoutId: string; setId?: string };

export type BadgeState = {
  badge: Badge;
  /** ISO; null while locked */
  unlockedAt: string | null;
  earnedBy: EarnedBy | null;
  /** 0–1; 1 once unlocked */
  progress: number;
  /** The locked card's progress text: "90%", "5 / 12 wk", "tuck"; "" once unlocked */
  label: string;
  /** Spec 3.6: when its number was reached again after a 21+ day gap; skills and tracks only */
  shinyAt: string | null;
  shinyBy: EarnedBy | null;
};

/** A finished workout of any source (evaluate filters by source). */
export type FinishedWorkout = {
  id: string;
  startedAt: string;
  source: WorkoutSource;
  rpe: number | null;
};

/** A calendar event with the status of the workout or outcome on it, if any. */
export type EventRow = {
  start: string;
  presetId: number | null;
  title: string;
  /** finished | active | cancelled | sick | injured | rested | didnt_rest; undefined with no row */
  status: string | null;
};

/** A planned day after resolving its preset: rest days are kept so callers can see them. */
export type PlannedDay = { start: string; rest: boolean; status: string | null };
