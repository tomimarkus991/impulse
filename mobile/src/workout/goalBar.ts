import type { ExerciseKind } from "../db/types";
import { formatSeconds, MAX_TARGET, timeRange } from "./formatTarget";
import type { SetDraft } from "./types";

/**
 * A target range the card shows as a goal: reps or seconds, min below max. An open "13 s–max"
 * counts too, with a floor above 0.
 */
const hasGoal = (kind: ExerciseKind, min: number | null, max: number | null) =>
  (kind === "reps" || kind === "time") &&
  min != null &&
  max != null &&
  min < max &&
  (max !== MAX_TARGET || min > 0);

/** The bar's right end: the range's top, or twice the floor of an open "13 s–max". */
const barTop = (min: number, max: number) => (max === MAX_TARGET ? min * 2 : max);

/**
 * "Goal 10–30 s", "Goal 8–12 reps", "Goal 13 s+" or "Goal 8+ reps" above an exercise's sets, or
 * null without a goal range.
 */
export const goalText = (kind: ExerciseKind, min: number | null, max: number | null) => {
  if (!hasGoal(kind, min, max)) return null;
  if (max === MAX_TARGET)
    return `Goal ${kind === "time" ? `${formatSeconds(min!)}+` : `${min}+ reps`}`;
  return `Goal ${kind === "time" ? timeRange(min, max) : `${min}–${max} reps`}`;
};

/**
 * The bar along a set row's bottom edge: 0 on the left, the goal's top (twice the floor of an open
 * goal) on the right. The goal zone runs from `zoneStart` (min ÷ top) to the end; `fill` is the
 * set's reps or seconds as a share of the top, capped at a full bar, or null for a row not logged
 * yet. A per-side set fills to its weaker
 * side; a drop set's later segments don't count.
 */
export const goalBar = (
  kind: ExerciseKind,
  min: number | null,
  max: number | null,
  set: SetDraft | null
): { zoneStart: number; fill: number | null } | null => {
  if (!hasGoal(kind, min, max)) return null;
  const top = barTop(min!, max!);
  const firsts = new Map<string, number>();
  for (const s of set?.segments ?? []) {
    const v = kind === "time" ? s.seconds : s.reps;
    if (v != null && !firsts.has(s.side)) firsts.set(s.side, v);
  }
  const value = firsts.size ? Math.min(...firsts.values()) : null;
  return { zoneStart: min! / top, fill: value == null ? null : Math.min(value / top, 1) };
};
