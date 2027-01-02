import {
  addMonths,
  addWeeks,
  differenceInCalendarDays,
  format,
  startOfMonth,
  startOfWeek,
  subDays,
  subMonths,
} from "date-fns";
import { settingRank, type ExerciseSetting } from "../settings";
import { setValues } from "./assist";
import { setOneRm, setScore } from "./strength";
import type { BandInfo, ProgressExercise, ProgressSet } from "./types";

export type Metric =
  "setting" | "strength" | "load" | "reps" | "total" | "time" | "band" | "volume";
export const METRIC_LABEL: Record<Metric, string> = {
  setting: "Setting",
  strength: "Est. 1RM",
  load: "Added load",
  reps: "Reps",
  total: "Total reps",
  time: "Time",
  band: "Band",
  volume: "Volume",
};

/** The toggle's label: the setting metric is named after the exercise's first setting. */
export const metricLabel = (m: Metric, exercise: ProgressExercise) =>
  m === "setting" && exercise.settings?.[0] ? exercise.settings[0].name : METRIC_LABEL[m];

/** The metrics that fit the exercise (spec 1.2), in toggle order. */
export const metricsFor = (exercise: ProgressExercise, sets: ProgressSet[]): Metric[] => {
  const segs = sets.flatMap(s => s.segments);
  const out: Metric[] = [];
  // Spec 26: the first setting's hardest value per workout, opened first
  const first = exercise.settings?.[0];
  if (first && sets.some(s => settingRank(first, s.settings?.[first.id]) != null))
    out.push("setting");
  // First, so the page opens on it: one number for reps, kg and bands together. Not with
  // settings: a notch or a height doesn't turn into kg
  if (
    exercise.kind === "reps" &&
    !exercise.settings?.length &&
    sets.some(s => setScore(s, exercise.loadStyle, new Map()) != null)
  )
    out.push("strength");
  if (exercise.loadStyle === "external" || segs.some(g => (g.loadKg ?? 0) > 0)) out.push("load");
  // Total reps: the session's work, which often still grows while the best set stalls
  if (exercise.kind === "reps") out.push("reps", "total");
  if (exercise.kind === "time") out.push("time");
  if (segs.some(g => g.bands.length > 0)) out.push("band");
  out.push("volume");
  return out;
};

export type Point = {
  at: string;
  workoutId: string;
  value: number;
  pr: boolean;
  flag: boolean;
  /** The set that gave the value, for the hold readout */
  setId: string;
};

/**
 * One point per session: the best set for the metric. Band points are the negative assistance, so
 * a lighter band is higher. `prSetIds` marks yellow dots; `flagWorkoutIds` (firsts and log results)
 * marks purple flags. Volume is drawn from exerciseWeeks instead.
 */
export const sessionPoints = (
  sets: ProgressSet[],
  metric: Exclude<Metric, "volume">,
  bands: Map<string, BandInfo>,
  prSetIds: Set<string>,
  flagWorkoutIds: Set<string>,
  /** For the 1RM estimate: total kg, or added kg for a bodyweight exercise */
  loadStyle: ProgressExercise["loadStyle"] = "bodyweight",
  /** For the setting metric: the exercise's settings, the first one is plotted */
  settings: ExerciseSetting[] = []
): Point[] => {
  const byWorkout = new Map<string, ProgressSet[]>();
  for (const s of sets) byWorkout.set(s.workoutId, [...(byWorkout.get(s.workoutId) ?? []), s]);
  const points: Point[] = [];
  for (const [workoutId, group] of byWorkout) {
    const values = group.map(s => {
      if (metric === "setting")
        return settings[0] ? settingRank(settings[0], s.settings?.[settings[0].id]) : null;
      if (metric === "strength") return setOneRm(s, loadStyle, bands);
      if (metric === "total") return setValues(s.segments, bands).anyReps;
      const v = setValues(s.segments, bands);
      if (metric === "load") return v.kg;
      if (metric === "reps") return v.anyReps;
      if (metric === "time") return v.anySeconds;
      return v.assist == null ? null : -v.assist;
    });
    const real = values.filter((x): x is number => x != null);
    if (!real.length) continue;
    const top = Math.max(...real);
    points.push({
      at: group[0].startedAt,
      workoutId,
      // Total reps adds the sets up; every other metric is the best set's
      value: metric === "total" ? real.reduce((a, b) => a + b, 0) : top,
      setId: group[values.indexOf(top)].setId,
      pr: group.some(s => prSetIds.has(s.setId)),
      flag: flagWorkoutIds.has(workoutId) || group[0].source === "log",
    });
  }
  return points.sort((a, b) => a.at.localeCompare(b.at));
};

/** A sick or injured day; a long injury (a broken bone) is one row whose finishedAt is the last day off. */
export type Outcome = {
  startedAt: string;
  status: "sick" | "injured";
  note?: string | null;
  finishedAt?: string | null;
};
export type IllnessRun = {
  at: string;
  status: Outcome["status"];
  note: string | null;
  days: number;
  /** The last day off, for a long injury saved as one row; drawn as a band instead of a line */
  until: string | null;
};

/**
 * Each run of sick or injured days: its first day, its note (which injury) and how many days it
 * lasted. A gap of more than a day, or a change of status, starts a new run.
 */
export const illnessStarts = (outcomes: Outcome[]): IllnessRun[] => {
  const sorted = [...outcomes].sort((a, b) => a.startedAt.localeCompare(b.startedAt));
  const runs: IllnessRun[] = [];
  const span = (o?: Outcome) =>
    o?.finishedAt ? differenceInCalendarDays(new Date(o.finishedAt), new Date(o.startedAt)) : 0;
  sorted.forEach((o, i) => {
    const prev = sorted[i - 1];
    const note = o.note?.trim() || null;
    // A long injury stands on its own; single days next to it don't join it
    if (span(o) >= 1) {
      runs.push({
        at: o.startedAt,
        status: o.status,
        note,
        days: span(o) + 1,
        until: o.finishedAt!,
      });
      return;
    }
    const continues =
      prev &&
      span(prev) < 1 &&
      prev.status === o.status &&
      differenceInCalendarDays(new Date(o.startedAt), new Date(prev.startedAt)) <= 1;
    if (continues) runs[runs.length - 1].days += 1;
    else runs.push({ at: o.startedAt, status: o.status, note, days: 1, until: null });
  });
  return runs;
};

export const RANGES = ["1M", "2M", "6M", "1Y", "All"] as const;
export type Range = (typeof RANGES)[number];
const RANGE_MONTHS: Record<Exclude<Range, "All">, number> = { "1M": 1, "2M": 2, "6M": 6, "1Y": 12 };

/** Where a range begins, counting back from now; All has no start. */
export const rangeStart = (range: Range, now: Date) =>
  range === "All" ? null : subMonths(now, RANGE_MONTHS[range]);

/** The points (or illness runs) inside the range. */
export const inRange = <T extends { at: string }>(items: T[], range: Range, now: Date) => {
  const start = rangeStart(range, now);
  return start ? items.filter(i => Date.parse(i.at) >= start.getTime()) : items;
};

/** The ranges with at least one point, so empty ones can be greyed out. All is always there. */
export const availableRanges = (items: { at: string }[], now: Date): Range[] =>
  RANGES.filter(r => r === "All" || inRange(items, r, now).length > 0);

export type DateTick = { t: number; label: string };

/** Keeps at most 6 ticks: every other one (or every third) when there are more */
const thin = (ticks: DateTick[]) => {
  const step = Math.ceil(ticks.length / 6);
  return ticks.filter((_, i) => i % step === 0);
};

/**
 * Date labels for a chart spanning t0–t1: Mondays ("9 Nov") up to about two months, month starts
 * ("Jul") up to a year, and beyond that the start, middle and end with the year ("Jun 2025").
 * The first label carries its year, and so does each January, so the year is always readable; with
 * months the first label is the span's own start, so it says where the data begins.
 */
export const dateTicks = (t0: number, t1: number): DateTick[] => {
  const days = (t1 - t0) / 86_400_000;
  if (days > 400) {
    return [t0, (t0 + t1) / 2, t1].map(t => ({ t, label: format(new Date(t), "MMM yyyy") }));
  }
  const weeks = days <= 70;
  const ticks: DateTick[] = [];
  let d = weeks ? startOfWeek(new Date(t0), { weekStartsOn: 1 }) : startOfMonth(new Date(t0));
  for (; d.getTime() <= t1; d = weeks ? addWeeks(d, 1) : addMonths(d, 1)) {
    if (d.getTime() < t0) continue;
    // A month start right after the span's start would crowd its label
    if (!weeks && d.getTime() - t0 < (t1 - t0) * 0.12) continue;
    const year = d.getMonth() === 0 && !weeks;
    ticks.push({ t: d.getTime(), label: format(d, weeks ? "d MMM" : year ? "MMM yyyy" : "MMM") });
  }
  if (!weeks) ticks.unshift({ t: t0, label: format(new Date(t0), "MMM yyyy") });
  else if (ticks.length)
    ticks[0] = { ...ticks[0], label: format(new Date(ticks[0].t), "d MMM yyyy") };
  return thin(ticks);
};

/** The index of the target x closest to the finger, or -1 with none. */
export const nearestIndex = (xs: number[], x: number) =>
  xs.reduce((best, v, i) => (best < 0 || Math.abs(v - x) < Math.abs(xs[best] - x) ? i : best), -1);

/** Sessions for the history list, newest first, with each one's sets in order. */
export const historySessions = (sets: ProgressSet[]) => {
  const byWorkout = new Map<string, ProgressSet[]>();
  for (const s of sets) byWorkout.set(s.workoutId, [...(byWorkout.get(s.workoutId) ?? []), s]);
  return [...byWorkout.entries()]
    .map(([workoutId, group]) => ({
      workoutId,
      startedAt: group[0].startedAt,
      source: group[0].source,
      sets: group.map(s => s.segments),
      /** Each set's style tags JSON and the rest before it, to compare sets across sessions */
      tags: group.map(s => s.tags ?? null),
      rests: group.map(s => s.restSec ?? null),
      /** Each set's settings values (spec 26), shown before what was done */
      settings: group.map(s => s.settings ?? null),
    }))
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
};

/**
 * Grid line values for a chart spanning lo–hi, highest first: about 3 on a round step
 * (1, 2, 2.5 or 5 × a power of ten), so labels read "+25 kg", never "+30.1 kg". Counts use whole steps.
 * With `top` (the highest value drawn), a finer step (up to about 5 lines) is used when it puts a
 * line at or above it, so the peak can be read off a label ("+30 kg" over a 28 kg PR). When no
 * step has a line in range that high, one is added above `hi`: the caller stretches the chart to it.
 */
export const gridLines = (lo: number, hi: number, whole: boolean, top?: number) => {
  const raw = (hi - lo) / 3;
  if (!(raw > 0)) return [Math.round(lo * 10) / 10];
  const lines = (step: number) => {
    const out: number[] = [];
    for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + 1e-9; v += step)
      out.push(Math.round(v * 1e6) / 1e6 + 0);
    return out.reverse();
  };
  const fits = (v: number) => !whole || (v >= 1 && Number.isInteger(v));
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step =
    [1, 2, 2.5, 5, 10].map(c => c * mag).find(v => v >= raw - 1e-9 && fits(v)) ??
    Math.max(1, Math.ceil(raw));
  const out = lines(step);
  if (top == null || out[0] >= top - 1e-9) return out;
  // Coarsest finer step that still reaches the top, no finer than 5 lines' worth
  const finest = (hi - lo) / 5;
  const finer = [10, 5, 2.5, 2, 1, 0.5, 0.25, 0.2, 0.1]
    .map(c => c * mag)
    .filter(v => v < step && v >= finest - 1e-9 && fits(v))
    .map(lines)
    .find(l => l[0] >= top - 1e-9);
  if (finer) return finer;
  // None fits inside the range: one more round line above the top, and the chart grows to it
  return [Math.round(Math.ceil(top / step - 1e-9) * step * 1e6) / 1e6, ...out];
};

/**
 * Each point's average with the points in the 4 weeks before it: the faint trend line, so one bad
 * day doesn't read as a drop.
 */
export const movingAverage = (points: { at: string; value: number }[], days = 28) =>
  points.map((p, i) => {
    const from = subDays(new Date(p.at), days).getTime();
    const window = points.slice(0, i + 1).filter(q => Date.parse(q.at) >= from);
    return window.reduce((sum, q) => sum + q.value, 0) / window.length;
  });

/** How much the line moved over what's shown: last value minus first, null with under two points. */
export const rangeChange = (points: { value: number }[]) =>
  points.length < 2 ? null : Math.round((points.at(-1)!.value - points[0].value) * 10) / 10;

/**
 * A sick or injured run near a session, for the readout: the session falls inside it (days 0) or
 * it starts or ends up to two days away (days > 0 after the session, < 0 before it).
 */
export const illnessNear = (
  at: string,
  runs: IllnessRun[]
): { run: IllnessRun; days: number } | null => {
  const day = new Date(at);
  let best: { run: IllnessRun; days: number } | null = null;
  for (const run of runs) {
    const toStart = differenceInCalendarDays(new Date(run.at), day);
    const toEnd = toStart + run.days - 1;
    const days = toStart <= 0 && toEnd >= 0 ? 0 : toStart > 0 ? toStart : toEnd;
    if (Math.abs(days) <= 2 && (!best || Math.abs(days) < Math.abs(best.days)))
      best = { run, days };
  }
  return best;
};
