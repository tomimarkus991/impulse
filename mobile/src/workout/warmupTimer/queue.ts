import { MAX_TARGET } from "../formatTarget";
import { DEFAULT_TIMED_SEC } from "../timedRows";

export type StepSide = "both" | "left" | "right";

/**
 * The usual gap between a per-side step's left and right halves, with its 3·2·1. A library drill
 * can set its own: 1 s to swap a foot, 5 s to get up and turn around (see `switchSecondsOf`).
 */
export const SWITCH_SEC = 3;

/**
 * One countdown: a set of a row. A per-side set is one step too: `seconds` is its total, the left
 * half, the switch, then the right half.
 */
export type Step = {
  workoutExerciseId: string;
  exerciseId: string;
  /** 1-based, among the card's rows */
  setNumber: number;
  setsTotal: number;
  perSide: boolean;
  seconds: number;
  /** A per-side step's switch between its halves */
  switchSec: number;
};

/** A Warm-up row as the timer needs it, in the card order */
export type QueueRow = {
  id: string;
  exerciseId: string;
  perSide: boolean;
  /** The card's set rows (its own count, at least 1) */
  rowCount: number;
  /** Sets already logged or skipped */
  doneCount: number;
  seconds: number;
  /** A per-side row's switch; 3 s when left out */
  switchSec?: number;
};

export const stepKey = (s: Pick<Step, "workoutExerciseId" | "setNumber">) =>
  `${s.workoutExerciseId}:${s.setNumber}`;

/** How long a step runs: its seconds, and the switch for a per-side one */
export const stepSeconds = (s: Pick<Step, "perSide" | "seconds" | "switchSec">) =>
  s.seconds + (s.perSide ? s.switchSec : 0);

/** A timed row's seconds per set: its top, else its bottom; none or "max" gets 30 s */
export const rowSeconds = (min: number | null, max: number | null) => {
  const n = max === MAX_TARGET ? null : (max ?? min);
  return n && n > 0 ? n : DEFAULT_TIMED_SEC;
};

export const buildSteps = (rows: QueueRow[]): Step[] =>
  rows.flatMap(r => {
    const steps: Step[] = [];
    for (let n = r.doneCount + 1; n <= r.rowCount; n++)
      steps.push({
        workoutExerciseId: r.id,
        exerciseId: r.exerciseId,
        setNumber: n,
        setsTotal: r.rowCount,
        perSide: r.perSide,
        seconds: r.seconds,
        switchSec: r.switchSec ?? SWITCH_SEC,
      });
    return steps;
  });

/** Seconds to the end: what's left of `steps[index]`, every later step, and a break before each */
export const secondsLeft = (steps: Step[], index: number, left: number, breakSec: number) => {
  const later = steps.slice(index + 1);
  return left + later.reduce((sum, s) => sum + stepSeconds(s), 0) + later.length * breakSec;
};

/** A section's Play button minutes: all of it with its breaks, at least 1 (0 with nothing left) */
export const playMinutes = (steps: Step[], breakSec: number) =>
  steps.length
    ? Math.max(1, Math.round(secondsLeft(steps, 0, stepSeconds(steps[0]), breakSec) / 60))
    : 0;

/**
 * The step to carry on with after the list was rebuilt: `key` itself when it's still there, else
 * the first later step (in the old order) that is. Null when none is left.
 */
export const relocate = (before: Step[], key: string, after: Step[]) => {
  const keys = new Set(after.map(stepKey));
  if (keys.has(key)) return key;
  const from = before.findIndex(s => stepKey(s) === key);
  const next = before.slice(from + 1).find(s => keys.has(stepKey(s)));
  return next ? stepKey(next) : null;
};
