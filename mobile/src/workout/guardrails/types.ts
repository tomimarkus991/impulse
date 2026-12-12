import type { Outcome } from "../progress/chart";
import type { ProgressExercise, ProgressSet } from "../progress/types";

export type Rule = "volume" | "rampUp" | "droppedOut" | "pain" | "deload" | "empty" | "massage";
export type Severity = "red" | "amber" | "blue";

/** One pain row with the exercise it hurt on (from its set or its skipped exercise), when known */
export type PainRow = {
  date: string; // yyyy-MM-dd, local
  kind: "muscle" | "joint";
  part: string;
  side: "left" | "right" | null;
  score: number;
  reason: string | null;
  workoutId: string | null;
  exerciseId: string | null;
  /** A warm-up set done as an easier step: that step's exercise, also hurt on */
  stepExerciseId?: string | null;
  /** A spot of a body log that is still there: counts as today's pain (body log spec §2) */
  ongoing?: boolean;
  /** That log's cause key */
  cause?: string | null;
  /** A spot of a body log marked gone: kept for history, never a pain warning */
  gone?: true;
  /** A massaged area (reason massage): its log, which the massage rule warns about once */
  logId?: string | null;
  /** That massage log's type (deep_tissue | sports | relaxing) and intensity 1–5 */
  massage?: { type: string | null; intensity: number | null };
};

export type GuardrailInput = {
  /** loadProgressSets(): working sets of finished workouts, oldest first, log results included */
  sets: ProgressSet[];
  exercises: Map<string, ProgressExercise>;
  /** loadIllness(): sick and injured days */
  outcomes: Outcome[];
  pain: PainRow[];
  now: Date;
  /**
   * loadWarmupLastDone(): per exercise, its last set in a warm-up section (ms). `sets` leaves the
   * warm-up out, but an exercise moved there hasn't dropped out (dropped-out rule only).
   */
  warmupLast?: Map<string, number>;
  /** loadTemplateExerciseIds(): exercises in a preset's template, whose add-back would add nothing */
  inTemplates?: Set<string>;
};

export type Fix =
  | { kind: "cap"; pattern: string; maxSets: number; weekEnd: string }
  | { kind: "easeIn"; step: number } // applied steps so far; EASE_STEPS[step] is the next %
  | { kind: "addBack"; exerciseId: string }
  | {
      kind: "skip";
      exerciseIds: string[];
      spot: { kind: "muscle" | "joint"; part: string; side: "left" | "right" | null };
    }
  | { kind: "deload"; until: string }
  | { kind: "lighter" };

export const EASE_STEPS = [0.6, 0.8] as const; // the third workout is back at 100%

export type Warning = {
  rule: Rule;
  key: string;
  severity: Severity;
  /** Page title: the pattern, spot, exercise or "Comeback" / "Deload" / "Readiness" */
  subject: string;
  title: string;
  reason: string;
  /** How bad; a dismissed warning shows again when this rises above the dismissal's */
  level: number;
  fix: Fix | null;
  /** Pain only: the spot it is about; a start card matches it to exercises that load its region */
  spot?: { kind: "muscle" | "joint"; part: string; side: "left" | "right" | null };
  /** Shown as a workout-start card only, not on the Progress tab (pain felt months ago) */
  startOnly?: true;
  /** Massage only: the regions (regionOf) it massaged; a start card matches exercises to them */
  regions?: string[];
};

/** A guardrail_action row, parsed */
export type GuardrailAction = {
  id: string;
  key: string;
  kind: "fix" | "dismiss" | "override";
  fix: Fix | null;
  level: number;
  createdAt: string;
  until: string | null;
  appliedWorkoutId: string | null;
  undoneAt: string | null;
  /** The warning as it was when the fix was queued, kept in the fix JSON as `warning` */
  warning?: Warning;
};

/** workout_exercise.guardrail JSON: this exercise's part of the fixes written into it */
export type WeGuardrail = {
  actionIds: string[];
  /** plannedSets before any fix; restored by Undo */
  plannedSetsBefore: number;
  /** Added kg share for ease in; null keeps the load */
  loadPct: number | null;
  noBump: boolean;
  /** Added by an add-back fix: Undo removes the exercise */
  added: boolean;
  /**
   * The add-back action that added it. Other fixes written into it later add their ids to
   * `actionIds`; undoing one of those keeps the exercise. Rows from before this field use
   * `actionIds[0]` (addedByOf).
   */
  addedBy?: string;
  /** Skipped by a pain fix: Undo unskips it */
  skipped: boolean;
  /** The status before a pain fix skipped it (planned, or added by hand); Undo gives it back */
  statusBefore?: string;
  undone: boolean;
  /**
   * A lighter version of the workout picked for this exercise (workout/lightVersion), and the
   * plannedSets Full gives back. A guardrail JSON that holds only a version is `undone`, so the
   * fix lines and Undo pass over it.
   */
  version?: { kind: "lighter" | "minimum"; plannedSetsBefore: number };
};
