import type { ExerciseKind } from "../db/types";
import type { SetDraft } from "./types";

/**
 * How a logged number did against the same set last time:
 * better (green), traded (orange: fewer reps, but heavier) or worse (red). Null: no change.
 */
export type Trend = "better" | "traded" | "worse";

export type SetTrend = { reps: Trend | null; load: Trend | null };

/** Rest within this many seconds of last time counts as the same. */
export const REST_SLACK_SEC = 10;

const repsOf = (s: SetDraft) => s.segments.reduce((sum, seg) => sum + (seg.reps ?? 0), 0);
const loadOf = (s: SetDraft) => s.segments[0]?.loadKg ?? 0;

/**
 * Today's set against last time's set with the same number. More reps is better; fewer reps is a
 * trade when the kg went up and worse otherwise. Heavier is better, lighter is worse.
 * Only reps exercises get a reps trend.
 */
export const compareSet = (
  today: SetDraft,
  last: SetDraft | undefined,
  kind: ExerciseKind
): SetTrend => {
  if (!last || kind === "distance") return { reps: null, load: null };
  const kg = loadOf(today) - loadOf(last);
  const load: Trend | null = kg > 0 ? "better" : kg < 0 ? "worse" : null;
  if (kind !== "reps") return { reps: null, load };
  const reps = repsOf(today) - repsOf(last);
  return {
    reps: reps > 0 ? "better" : reps < 0 ? (kg > 0 ? "traded" : "worse") : null,
    load,
  };
};

/** Shorter rest than last time is better, longer is worse; close enough is no change. */
export const compareRest = (today: number | null, last: number | null): Trend | null => {
  if (today == null || last == null) return null;
  const diff = today - last;
  return diff <= -REST_SLACK_SEC ? "better" : diff >= REST_SLACK_SEC ? "worse" : null;
};

/**
 * Seconds between each work set and the set logged before it, one per work set in order.
 * The first work set has none (what came before it was a warm-up or nothing).
 */
export const restsBefore = (
  sets: { warmup: boolean; completedAt: string; skipped?: boolean }[]
) => {
  const rests: (number | null)[] = [];
  sets.forEach((s, i) => {
    if (s.warmup) return;
    const prev = sets[i - 1];
    // A skipped set, and the set after one, have no rest worth comparing
    rests.push(
      rests.length === 0 || !prev || s.skipped || prev.skipped
        ? null
        : Math.max(0, Math.round((Date.parse(s.completedAt) - Date.parse(prev.completedAt)) / 1000))
    );
  });
  return rests;
};
