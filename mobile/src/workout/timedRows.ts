import type { ExerciseKind } from "../db/types";
import { eachSideSeconds, MAX_TARGET } from "./formatTarget";
import type { SetDraft } from "./types";

/**
 * A timed row (warm-up timer) is time only: its targets are seconds per set, both sides together
 * for a per-side exercise, whatever its exercise's kind. See docs/superpowers/specs/2026-12-09-warmup-timer-design.md
 */
export const rowKind = (kind: string, timed: boolean): ExerciseKind =>
  timed ? "time" : (kind as ExerciseKind);

/** 3 s per rep, rounded to the nearest 5 s, at least 5 s: 8 reps → 25 s */
export const repsToSeconds = (reps: number) => Math.max(5, Math.round((reps * 3) / 5) * 5);

/** A row with no target, or an "as many as you can" one, gets this long */
export const DEFAULT_TIMED_SEC = 30;

/**
 * One −/+ on a timed row's seconds stepper: the stored seconds after it. A per-side row shows and
 * steps each side's seconds (5 s each side) while it stores both sides together, so 60 (30 s each
 * side) steps to 70 or 50. An empty row starts at DEFAULT_TIMED_SEC.
 */
export const stepTimedSeconds = (secs: number | null, dir: 1 | -1, perSide: boolean) => {
  if (secs == null) return DEFAULT_TIMED_SEC;
  const sides = perSide ? 2 : 1;
  const shown = perSide ? eachSideSeconds(secs) : secs;
  const max = Math.floor((MAX_TARGET - 1) / sides);
  return Math.min(max, Math.max(5, shown + dir * 5)) * sides;
};

const toSeconds = (kind: string, value: number) =>
  kind === "reps" ? repsToSeconds(value) : kind === "duration" ? value * 60 : value;

/**
 * A ready warm-up drill's target (reps, seconds or minutes by its kind) in seconds. A per-side
 * drill's target is each side, and a timed row's seconds cover both: 30 s each side → 60 s.
 */
export const drillSeconds = (target: number, kind: string, perSide = false) =>
  toSeconds(kind, target) * (perSide ? 2 : 1);

/**
 * A row's targets when it becomes timed; each end of a range converts by itself, the same as a
 * ready drill (`drillSeconds`): a per-side row's target is each side, so 10 each side → 60 s
 */
export const toTimedTarget = (
  kind: string,
  min: number | null,
  max: number | null,
  perSide = false
) => {
  const none = min == null && max == null;
  if (none || max === MAX_TARGET || (kind !== "reps" && kind !== "time" && kind !== "duration"))
    return { targetMin: DEFAULT_TIMED_SEC, targetMax: DEFAULT_TIMED_SEC };
  return {
    targetMin: drillSeconds((min ?? max)!, kind, perSide),
    targetMax: drillSeconds((max ?? min)!, kind, perSide),
  };
};

/** A timed row's targets back in its exercise's own unit (the finish page's add line into Main) */
export const fromTimedTarget = (kind: string, min: number | null, max: number | null) => {
  const back = (v: number | null) =>
    v == null
      ? null
      : kind === "reps"
        ? Math.max(1, Math.round(v / 3))
        : kind === "duration"
          ? Math.max(1, Math.round(v / 60))
          : v;
  return { targetMin: back(min), targetMax: back(max) };
};

/**
 * Last time's sets for a timed row's prefill. A set with no seconds was logged as reps before the
 * row was timed: the target's row takes its place, so the card keeps its row count.
 */
export const timedHistory = (last: SetDraft[], blank: SetDraft) =>
  last.map(s => (s.segments.some(g => (g.seconds ?? 0) > 0) ? s : blank));

/**
 * Last time's sets for an untimed reps row: the warm-up timer's seconds-only sets of the same
 * exercise (logged in a timed Warm-up) are left out, so Main and Accessory stay as they were.
 */
export const untimedHistory = (last: SetDraft[], kind: string) =>
  kind !== "reps"
    ? last
    : last.filter(s => !s.segments.every(g => g.reps == null && (g.seconds ?? 0) > 0));
