import type { SiteEntry } from "../../measure/rules";
import type { Outcome } from "../progress/chart";
import type { ProgressExercise, ProgressSet } from "../progress/types";

export type Rule =
  "volume" | "rampUp" | "droppedOut" | "pain" | "deload" | "empty" | "massage" | "sideGap";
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
  /** A gone body log's last day (its goneOn), when known */
  goneOn?: string | null;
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
  /** loadSiteEntries(): body measurement rows with their session's time and pump (side gap rule) */
  measurements?: SiteEntry[];
};

/** A pain spot as the pain table keys it */
export type FixSpot = { kind: "muscle" | "joint"; part: string; side: "left" | "right" | null };

export type Fix =
  | { kind: "cap"; pattern: string; maxSets: number; weekEnd: string }
  | { kind: "easeIn"; step: number } // applied steps so far; EASE_STEPS[step] is the next %
  | { kind: "addBack"; exerciseId: string }
  | {
      kind: "skip";
      exerciseIds: string[];
      spot: FixSpot;
    }
  | { kind: "deload"; until: string }
  | { kind: "lighter" }
  /**
   * Ease a spot back in after pain (spec 2.5): `step` is the one the next workout with any of
   * the exercises gets (1 an easier step or 60%, 2 at 80%); at 3 the climb is over
   */
  | { kind: "easeSpot"; exerciseIds: string[]; spot: FixSpot; step: number };

export const EASE_STEPS = [0.6, 0.8] as const; // the third workout is back at 100%

/**
 * How long a queued cap waits for a workout with its pattern. Not just until its week ends: a cap
 * tapped on a Sunday would lapse at midnight, before the next workout could take it.
 */
export const CAP_QUEUE_DAYS = 7;
export const capLapses = (createdAt: string | Date) =>
  new Date(createdAt).getTime() + CAP_QUEUE_DAYS * 86_400_000;

/**
 * A cap's sets left for the pattern in a workout at `at`. They were that week's: a workout after
 * the week ends keeps 1 set per exercise of the pattern (0, as when the week is already over).
 */
export const capSets = (fix: Extract<Fix, { kind: "cap" }>, at: Date) =>
  at.getTime() < Date.parse(fix.weekEnd) ? fix.maxSets : 0;

export type Warning = {
  rule: Rule;
  key: string;
  severity: Severity;
  /** Page title: the pattern, spot, exercise or "Comeback" / "Lighter week" / "Readiness" */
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
  /**
   * Pain only: skip while it is still there or rising, else ease the spot back in (spec 2.5).
   * Also set when there is no `fix` (no exercise known yet), for the start card's own fix.
   */
  painFix?: "skip" | "easeSpot";
  /**
   * Pain only, for the start card (spec 1.3): the exercises the score was felt on, or the body
   * log still there that set it (its cause and yyyy-MM-dd date)
   */
  source?: { exerciseIds: string[]; log: { cause: string | null; since: string } | null };
  /** Start card only (startCards): the exercises of this workout its fix touches */
  here?: string[];
  /** Running on empty only: the low workouts that set it off, oldest first */
  runs?: { workoutId: string; startedAt: string; readiness: number | null; rpe: number | null }[];
  /** Volume only: the pattern's sets in the 4 weeks before (oldest first) and this week */
  weeks?: { before: number[]; thisWeek: number };
  /** Pain only: its last 3 pain days, oldest first, with the worst score and an exercise it hurt on */
  history?: { date: string; score: number; exerciseId: string | null }[];
  /** Massage only: its type and intensity (1–5), the areas and when */
  massage?: {
    type: string | null;
    intensity: number | null;
    areas: string;
    when: "today" | "yesterday";
  };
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
  /** Added by an add-back fix, or a drill added by an ease back in: Undo removes the exercise */
  added: boolean;
  /**
   * The add-back action that added it. Other fixes written into it later add their ids to
   * `actionIds`; undoing one of those keeps the exercise. Rows from before this field use
   * `actionIds[0]` (addedByOf).
   */
  addedBy?: string;
  /**
   * Skipped by a guardrail (the reason `guardrail`): by a pain fix, or a required drill left
   * when its warm-up was skipped. Undo unskips it.
   */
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
  /** Eased back in after pain (easeSpot): the step this workout got, 1 or 2 */
  easeStep?: number;
  /** Swapped for its easier step by easeSpot: the exercise Undo gives back */
  swappedFrom?: string;
  /**
   * A Warm-up drill an ease back in requires before its exercises (spec 2.5, spotLock.ts):
   * `added` when the fix put it in, else a drill the user had added already
   */
  drill?: boolean;
  /** Eased exercise only: the user skipped the spot's warm-up, so it is open this workout */
  drillsSkipped?: boolean;
};
