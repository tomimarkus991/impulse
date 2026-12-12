import type { ExerciseKind } from "../db/types";
import { isStyleTag, parseSetTags, type StyleTag, type Tag } from "./setTags";
import type { HistoryEntry, SetDraft } from "./types";

/**
 * How a logged number did against the same set last time:
 * better (green), traded (orange: fewer reps but heavier, or more reps but lighter) or worse (red).
 * Null: no change.
 */
export type Trend = "better" | "traded" | "worse";

export type SetTrend = { reps: Trend | null; load: Trend | null };

/** Rest within this many seconds of last time counts as the same. */
export const REST_SLACK_SEC = 10;

const repsOf = (s: SetDraft) => s.segments.reduce((sum, seg) => sum + (seg.reps ?? 0), 0);
const loadOf = (s: SetDraft) => s.segments[0]?.loadKg ?? 0;

/**
 * Today's set against last time's set with the same number. More reps is better, but a trade when
 * the kg went down; fewer reps is a trade when the kg went up and worse otherwise. Heavier is
 * better, lighter is worse.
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
    reps: repTrend(reps, kg),
    load,
  };
};

const repTrend = (reps: number, kg: number): Trend | null =>
  reps > 0 ? (kg < 0 ? "traded" : "better") : reps < 0 ? (kg > 0 ? "traded" : "worse") : null;

/**
 * A per-side set's reps, each side against the same side last time, by the same rule as
 * compareSet. Null for a side either day didn't log, and for exercises that aren't reps.
 */
export const compareSides = (
  today: SetDraft,
  last: SetDraft | undefined,
  kind: ExerciseKind
): { left: Trend | null; right: Trend | null } => {
  const side = (s: "left" | "right"): Trend | null => {
    if (!last || kind !== "reps") return null;
    const a = today.segments.filter(x => x.side === s);
    const b = last.segments.filter(x => x.side === s);
    if (!a.length || !b.length) return null;
    const sum = (xs: typeof a) => xs.reduce((n, x) => n + (x.reps ?? 0), 0);
    return repTrend(sum(a) - sum(b), (a[0].loadKg ?? 0) - (b[0].loadKg ?? 0));
  };
  return { left: side("left"), right: side("right") };
};

/**
 * "−10 kg": how much lighter today's set was than last time's, for a row whose text has no kg left
 * to colour red (all the kg came off). Null when it wasn't lighter.
 */
export const kgDropText = (today: SetDraft, last: SetDraft | undefined) => {
  if (!last) return null;
  const drop = Math.round((loadOf(last) - loadOf(today)) * 100) / 100;
  return drop > 0 ? `−${drop} kg` : null;
};

/**
 * Whether two sets were done the same way: the same style tags (Slow, Paused…) in any order.
 * How the set felt doesn't count. A set with no style known (undefined) was done plainly.
 */
export const sameStyle = (today: readonly Tag[], last: readonly Tag[] | undefined) => {
  const a = new Set(today.filter(isStyleTag));
  const b = new Set((last ?? []).filter(isStyleTag));
  return a.size === b.size && [...a].every(t => b.has(t));
};

/** The style tags of each work set (workout_set.tags), one per work set in order, like restsBefore. */
export const workStyles = (sets: { warmup: boolean; tags: string | null }[]): StyleTag[][] =>
  sets.filter(s => !s.warmup).map(s => parseSetTags(s.tags).tags.filter(isStyleTag));

/**
 * Last time's work sets, each with its own style tags (see workStyles): a row prefilled from one
 * keeps them, so ✓ saves the set done the same way, and filtering these sets (untimedHistory)
 * keeps each style on its set.
 */
export const lastWorkSets = (entry: HistoryEntry | null): SetDraft[] =>
  (entry?.sets ?? [])
    .filter(s => !s.warmup)
    .map((s, i) => (entry?.styles?.[i]?.length ? { ...s, style: entry.styles[i] } : s));

/** Shorter rest than last time is better, longer is worse; close enough is no change. */
export const compareRest = (today: number | null, last: number | null): Trend | null => {
  if (today == null || last == null) return null;
  const diff = today - last;
  return diff <= -REST_SLACK_SEC ? "better" : diff >= REST_SLACK_SEC ? "worse" : null;
};

/** A rest shorter than this isn't a rest worth showing. */
export const MIN_REST_SEC = 10;

/**
 * The rest stored with each work set (the rest timer that ran before it), one per work set in
 * order. Null for a set without one (no timer, or logged before sets kept it), a skipped set,
 * or one under MIN_REST_SEC.
 */
export const restsBefore = (
  sets: { warmup: boolean; restSec?: number | null; skipped?: boolean }[]
) =>
  sets
    .filter(s => !s.warmup)
    .map(s => (!s.skipped && s.restSec != null && s.restSec >= MIN_REST_SEC ? s.restSec : null));
