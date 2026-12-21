import { stepKey, SWITCH_SEC, type Step, type StepSide } from "./queue";

export type ClockState = {
  /** The step running, or the one a break leads to */
  key: string;
  phase: "step" | "break" | "done";
  /** ms; moves forward by the pause when resumed */
  phaseStart: number;
  pausedAt: number | null;
  /** This phase's seconds: the step's (after − / +), or the break's. A per-side step's total. */
  length: number;
  /**
   * A per-side step's left half once it is fixed: − / + after the left side ended keeps it as it
   * ran. Null: the left half is `length` / 2 (the extra second of an odd total on the left).
   */
  leftSeconds: number | null;
  /** The switch between a per-side step's halves (3 s); 0 for other steps and breaks */
  gap?: number;
};

/** A set to log: one side, or left and right of a per-side set */
export type ClockLog = {
  workoutExerciseId: string;
  setNumber: number;
  sides: { side: StepSide; seconds: number }[];
};

const indexOf = (steps: Step[], key: string) => steps.findIndex(s => stepKey(s) === key);

export const stepState = (step: Step, at: number): ClockState => ({
  key: stepKey(step),
  phase: "step",
  phaseStart: at,
  pausedAt: null,
  length: step.seconds,
  leftSeconds: null,
  gap: step.perSide ? SWITCH_SEC : 0,
});

const done = (at: number): ClockState => ({
  key: "",
  phase: "done",
  phaseStart: at,
  pausedAt: null,
  length: 0,
  leftSeconds: null,
  gap: 0,
});

/** The whole phase's seconds: a per-side step's switch included */
const phaseSec = (c: ClockState) => c.length + (c.gap ?? 0);

/** A per-side step's left half: fixed, or half the total with an odd second on the left */
const leftHalf = (c: ClockState) => c.leftSeconds ?? Math.ceil(c.length / 2);

/** A per-side step's right side in seconds (−5 s / +5 s included); null for any other phase */
export const rightSeconds = (c: ClockState) =>
  c.phase === "step" && c.gap ? c.length - leftHalf(c) : null;

/** After a step (or a skip) ends at `at`: the break before `next`, `next` itself, or the end */
const toNext = (next: Step | undefined, at: number, breakSec: number): ClockState =>
  !next
    ? done(at)
    : breakSec > 0
      ? { ...stepState(next, at), phase: "break", length: breakSec, gap: 0 }
      : stepState(next, at);

export const start = (steps: Step[], now: number): ClockState =>
  steps.length ? stepState(steps[0], now) : done(now);

export const elapsedMs = (c: ClockState, now: number) => (c.pausedAt ?? now) - c.phaseStart;

/**
 * Where a step is `elapsed` seconds in: its part ("both", or a per-side step's "left", "switch",
 * "right"), that part's whole seconds left, and for the ring how much of the part has run (0–1).
 * Each side runs its own ring, so the right side starts full again; the switch shows it run out.
 */
export const partAt = (c: ClockState, elapsed: number) => {
  const left = (end: number) => Math.max(0, Math.ceil(end - elapsed));
  const ring = (ran: number, of: number) => (of ? Math.min(1, Math.max(0, ran / of)) : 0);
  if (c.phase !== "step")
    return { part: "rest" as const, left: left(c.length), ring: 0, length: 0 };
  if (!c.gap)
    return {
      part: "both" as const,
      left: left(c.length),
      ring: ring(elapsed, c.length),
      length: c.length,
    };
  const half = leftHalf(c);
  if (elapsed < half)
    return { part: "left" as const, left: left(half), ring: ring(elapsed, half), length: half };
  if (elapsed < half + c.gap)
    return { part: "switch" as const, left: left(half + c.gap), ring: 1, length: 0 };
  const right = c.length - half;
  return {
    part: "right" as const,
    left: left(phaseSec(c)),
    ring: ring(elapsed - half - c.gap, right),
    length: right,
  };
};
export type StepPart = ReturnType<typeof partAt>["part"];

/**
 * Moves the clock to `now`: every phase that ended since is closed in order (a step logs its set),
 * so a phone back from the background catches up. `left` is the running phase's whole seconds
 * left, `elapsed` its seconds in.
 */
export const tick = (state: ClockState, steps: Step[], breakSec: number, now: number) => {
  let c = state;
  const logs: ClockLog[] = [];
  while (c.phase !== "done" && elapsedMs(c, now) >= phaseSec(c) * 1000) {
    const at = c.phaseStart + phaseSec(c) * 1000;
    const i = indexOf(steps, c.key);
    if (i < 0) {
      c = done(at);
      break;
    }
    const step = steps[i];
    if (c.phase === "break") {
      c = { ...stepState(step, at), pausedAt: c.pausedAt };
      continue;
    }
    const base = { workoutExerciseId: step.workoutExerciseId, setNumber: step.setNumber };
    logs.push(
      c.gap
        ? {
            ...base,
            sides: [
              { side: "left", seconds: leftHalf(c) },
              { side: "right", seconds: c.length - leftHalf(c) },
            ],
          }
        : { ...base, sides: [{ side: "both", seconds: c.length }] }
    );
    c = { ...toNext(steps[i + 1], at, breakSec), pausedAt: c.pausedAt };
  }
  const elapsed = c.phase === "done" ? 0 : elapsedMs(c, now) / 1000;
  const left = c.phase === "done" ? 0 : Math.max(0, Math.ceil(phaseSec(c) - elapsed));
  return { state: c, logs, left, elapsed };
};

export const pause = (c: ClockState, now: number): ClockState =>
  c.pausedAt != null || c.phase === "done" ? c : { ...c, pausedAt: now };

export const resume = (c: ClockState, now: number): ClockState =>
  c.pausedAt == null ? c : { ...c, phaseStart: c.phaseStart + (now - c.pausedAt), pausedAt: null };

/**
 * − / + 5 s on the running step: at least 5 s in all and 1 s left. A break doesn't change. On a
 * per-side step's left side both halves move (and the left keeps a second); once the left side has
 * ended it stays as it ran and only the right half changes.
 */
export const adjust = (c: ClockState, delta: number, now: number): ClockState => {
  if (c.phase !== "step") return c;
  const elapsed = elapsedMs(c, now) / 1000;
  const ran = Math.ceil(elapsed);
  if (!c.gap) return { ...c, length: Math.max(5, ran + 1, c.length + delta) };
  const half = leftHalf(c);
  if (elapsed < half && c.leftSeconds == null)
    return { ...c, length: Math.max(5, 2 * ran + 1, c.length + delta) };
  return {
    ...c,
    leftSeconds: half,
    length: Math.max(5, half + 1, ran - c.gap + 1, c.length + delta),
  };
};

/**
 * Skip: in a step, its whole set is skipped (`skipped` is its row) and the break before the next
 * set starts. In a break, the next step starts now.
 */
export const skip = (c: ClockState, steps: Step[], breakSec: number, now: number) => {
  const at = c.pausedAt ?? now;
  const i = indexOf(steps, c.key);
  if (c.phase === "done" || i < 0) return { state: done(at), skipped: null };
  if (c.phase === "break")
    return { state: { ...stepState(steps[i], at), pausedAt: c.pausedAt }, skipped: null };
  return {
    state: { ...toNext(steps[i + 1], at, breakSec), pausedAt: c.pausedAt },
    skipped: steps[i].workoutExerciseId,
  };
};

/** ⏮ restarts a step this far in; before that it goes to the step before */
export const BACK_RESTART_SEC = 3;

/**
 * ⏮ over `all` (every step, logged ones too): more than 3 s into a step restarts it; in its first
 * 3 s, or in a break, it goes to the step before (the first step restarts). A paused clock stays
 * paused at the new step's start.
 */
export const back = (c: ClockState, all: Step[], now: number): ClockState => {
  const i = indexOf(all, c.key);
  if (c.phase === "done" || i < 0) return c;
  const at = c.pausedAt ?? now;
  const into = c.phase === "step" ? elapsedMs(c, now) / 1000 : 0;
  const target = into > BACK_RESTART_SEC || i === 0 ? all[i] : all[i - 1];
  return { ...stepState(target, at), pausedAt: c.pausedAt };
};

/** The "Get ready" 3 · 2 · 1 before every resume */
export const GET_READY_SEC = 3;

/** The number the Get ready countdown shows `now`, since it started at `since` (ms); 0: play */
export const getReadyLeft = (since: number, now: number) =>
  Math.max(0, GET_READY_SEC - Math.floor((now - since) / 1000));
