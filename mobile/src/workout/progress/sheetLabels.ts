import { format, startOfWeek } from "date-fns";
import type { ExerciseKind, LoadStyle } from "../../db/types";
import { formatSet, formatSetParts } from "../formatSet";
import type { SegmentDraft } from "../types";
import type { ExerciseSetting } from "../settings";
import type { Metric } from "./chart";
import { PR_ORDER, records, type Best, type PrKind } from "./records";
import type { BandInfo, ProgressSet } from "./types";
import type { WeekBar } from "./weeklyBars";

/** What one weekly bar is: the week's best set, its reps added up, or its set count */
export const barsTitle = (metric: Metric) =>
  metric === "total"
    ? "Total reps each week"
    : metric === "volume"
      ? "Sets each week"
      : "Best set each week";

/** The progress sheet's history columns: the day, its sets, and what the row's value is */
export const historyHeader = (metric: Metric) => ({
  day: "Day",
  sets: "Sets",
  value: metric === "total" ? "Total" : metric === "volume" ? "Sets" : "Best",
});

/**
 * A session's sets for the history rows, one line each. When every set had the same load, each
 * line is the set alone and the load shows once, on the first: ["12 · +2.5 kg", "10", "9"].
 * Else each set carries its own: ["8 · +5 kg", "6 · +7.5 kg"]. Empty for no sets.
 */
export const historySetLines = (
  sets: SegmentDraft[][],
  kind: ExerciseKind,
  loadStyle: LoadStyle,
  bandNames: Map<string, string>
): string[] => {
  if (!sets.length) return [];
  const parts = sets.map(s => formatSetParts(s, kind, loadStyle, bandNames));
  if (parts.every(p => p.load === parts[0].load))
    return parts.map((p, i) => (i === 0 && p.load ? `${p.what} · ${p.load}` : p.what));
  return sets.map(s => formatSet(s, kind, loadStyle, bandNames));
};

/**
 * Every how many bars a label fits under (or over) them: 1 when each one fits in its bar's slot,
 * else every 2nd, 3rd… `slot` is a bar's width plus the gap, `labelWidth` the widest label's.
 */
export const labelStep = (slot: number, labelWidth: number) =>
  slot <= 0 ? 1 : Math.max(1, Math.ceil(labelWidth / slot));

/**
 * The label under each weekly bar: its Monday ("4 Dec"), "now" for this week's. Counted back from
 * the newest with `step`, so the newest always has one; the skipped bars get null.
 */
export const weekLabels = (bars: WeekBar[], now: Date, step = 1): (string | null)[] => {
  const thisWeek = startOfWeek(now, { weekStartsOn: 1 }).getTime();
  return bars.map((b, i) => {
    if ((bars.length - 1 - i) % step !== 0) return null;
    const start = new Date(b.weekStart);
    return start.getTime() === thisWeek ? "now" : format(start, "d MMM");
  });
};

export type BestWithToday = {
  /** The bests with today's logged sets counted; undefined with nothing logged ever */
  best: Best | undefined;
  /** The kinds today's sets beat, best first; empty when today set no record */
  newKinds: PrKind[];
  /** Today is the exercise's first session, so everything in `best` is today's */
  first: boolean;
  /** The bests before today, for "was 7 · 4 Dec", with the date of the beaten kind's best */
  was?: { best: Best; at: string };
};

/**
 * An exercise's bests with today's logged sets counted, for the progress sheet's Best line. The
 * stored bests only count finished workouts, so 8 reps logged mid-workout would still read as the
 * old 7. `history` is the exercise's other sessions, `today` this workout's logged sets. Only
 * computed for the sheet: stored PRs and achievements don't change.
 */
export const bestWithToday = (
  history: ProgressSet[],
  today: ProgressSet[],
  bands: Map<string, BandInfo>,
  settings: ExerciseSetting[]
): BestWithToday => {
  if (!today.length) return { best: undefined, newKinds: [], first: false };
  const exerciseId = today[0].exerciseId;
  const workoutId = today[0].workoutId;
  // Today goes last whatever its start time, as it is the newest session
  const late = today.map(s => ({ ...s, startedAt: "9999-12-31T23:59:59.999Z" }));
  const { best, events } = records(
    [...history, ...late],
    bands,
    null,
    new Map([[exerciseId, settings]])
  );
  const b = best.get(exerciseId);
  const mine = events.find(e => e.workoutId === workoutId);
  // Today's start, not the sort key, in the "at" of every best today set
  const fixed = b && fixDates(b, today[0].startedAt);
  if (!mine) return { best: fixed, newKinds: [], first: false };
  if (mine.type === "first") return { best: fixed, newKinds: [], first: true };
  const newKinds =
    mine.type === "no_band"
      ? (["band"] as PrKind[])
      : PR_ORDER.filter(k => mine.kinds?.includes(k));
  return {
    best: fixed,
    newKinds,
    first: false,
    was: mine.prev && { best: mine.prev.best, at: mine.prev.at },
  };
};

const fixDates = (b: Best, at: string): Best => {
  const late = (x?: string) => x?.startsWith("9999");
  const out: Best = { ...b };
  for (const k of PR_ORDER) {
    const v = out[k];
    if (!v) continue;
    if ("none" in v) {
      if (late(v.since)) out.band = { ...v, since: at };
    } else if (late(v.at)) (out as Record<PrKind, unknown>)[k] = { ...v, at };
  }
  if (late(out.lastPrAt)) out.lastPrAt = at;
  if (late(out.lastTrained)) out.lastTrained = at;
  return out;
};
