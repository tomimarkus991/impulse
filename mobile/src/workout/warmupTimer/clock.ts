import { stepKey, type Step, type StepSide } from "./queue";

export type ClockState = {
  /** The step running, or the one a break leads to */
  key: string;
  phase: "step" | "break" | "done";
  /** ms; moves forward by the pause when resumed */
  phaseStart: number;
  pausedAt: number | null;
  /** This phase's seconds: the step's (after − / +), or the break's */
  length: number;
  /** A per-side set's left seconds while its right side runs */
  leftSeconds: number | null;
};

/** A set to log: one side, or left and right of a per-side set */
export type ClockLog = { workoutExerciseId: string; sides: { side: StepSide; seconds: number }[] };

const indexOf = (steps: Step[], key: string) => steps.findIndex(s => stepKey(s) === key);

const stepState = (step: Step, at: number, leftSeconds: number | null): ClockState => ({
  key: stepKey(step),
  phase: "step",
  phaseStart: at,
  pausedAt: null,
  length: step.seconds,
  leftSeconds,
});

const done = (at: number): ClockState => ({
  key: "",
  phase: "done",
  phaseStart: at,
  pausedAt: null,
  length: 0,
  leftSeconds: null,
});

/** After a step (or a skip) ends at `at`: the break before `next`, `next` itself, or the end */
const toNext = (next: Step | undefined, at: number, breakSec: number, leftSeconds: number | null) =>
  !next
    ? done(at)
    : breakSec > 0
      ? { ...stepState(next, at, leftSeconds), phase: "break" as const, length: breakSec }
      : stepState(next, at, leftSeconds);

export const start = (steps: Step[], now: number): ClockState =>
  steps.length ? stepState(steps[0], now, null) : done(now);

const elapsedMs = (c: ClockState, now: number) => (c.pausedAt ?? now) - c.phaseStart;

/**
 * Moves the clock to `now`: every phase that ended since is closed in order (a step logs its set),
 * so a phone back from the background catches up. `left` is the running phase's whole seconds left.
 */
export const tick = (state: ClockState, steps: Step[], breakSec: number, now: number) => {
  let c = state;
  const logs: ClockLog[] = [];
  while (c.phase !== "done" && elapsedMs(c, now) >= c.length * 1000) {
    const at = c.phaseStart + c.length * 1000;
    const i = indexOf(steps, c.key);
    if (i < 0) {
      c = done(at);
      break;
    }
    const step = steps[i];
    if (c.phase === "break") {
      c = { ...stepState(step, at, c.leftSeconds), pausedAt: c.pausedAt };
      continue;
    }
    let leftSeconds: number | null = null;
    if (step.side === "left") leftSeconds = c.length;
    else if (step.side === "right")
      logs.push({
        workoutExerciseId: step.workoutExerciseId,
        sides: [
          { side: "left", seconds: c.leftSeconds ?? step.seconds },
          { side: "right", seconds: c.length },
        ],
      });
    else logs.push({ workoutExerciseId: step.workoutExerciseId, sides: [{ side: "both", seconds: c.length }] });
    c = { ...toNext(steps[i + 1], at, breakSec, leftSeconds), pausedAt: c.pausedAt };
  }
  const left = c.phase === "done" ? 0 : Math.max(0, Math.ceil(c.length - elapsedMs(c, now) / 1000));
  return { state: c, logs, left };
};

export const pause = (c: ClockState, now: number): ClockState =>
  c.pausedAt != null || c.phase === "done" ? c : { ...c, pausedAt: now };

export const resume = (c: ClockState, now: number): ClockState =>
  c.pausedAt == null ? c : { ...c, phaseStart: c.phaseStart + (now - c.pausedAt), pausedAt: null };

/** − / + 5 s on the running step: at least 5 s in all and 1 s left. A break doesn't change. */
export const adjust = (c: ClockState, delta: number, now: number): ClockState => {
  if (c.phase !== "step") return c;
  const ran = Math.ceil(elapsedMs(c, now) / 1000);
  return { ...c, length: Math.max(5, ran + 1, c.length + delta) };
};

/**
 * Skip: in a step, its whole set is skipped (`skipped` is its row; a per-side set's other side goes
 * too) and the break before the next set starts. In a break, the next step starts now.
 */
export const skip = (c: ClockState, steps: Step[], breakSec: number, now: number) => {
  const at = c.pausedAt ?? now;
  const i = indexOf(steps, c.key);
  if (c.phase === "done" || i < 0) return { state: done(at), skipped: null };
  if (c.phase === "break") return { state: { ...stepState(steps[i], at, c.leftSeconds), pausedAt: c.pausedAt }, skipped: null };
  const step = steps[i];
  const next = steps[step.side === "left" ? i + 2 : i + 1];
  return { state: { ...toNext(next, at, breakSec, null), pausedAt: c.pausedAt }, skipped: step.workoutExerciseId };
};
