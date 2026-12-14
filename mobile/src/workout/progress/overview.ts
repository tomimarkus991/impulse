import { addDays, differenceInCalendarDays, differenceInCalendarWeeks, format, startOfWeek, subWeeks } from "date-fns";
import type { Outcome } from "./chart";
import type { ProgressSet } from "./types";

const dayKey = (d: Date) => format(d, "yyyy-MM-dd");
const weekKey = (d: Date) => dayKey(startOfWeek(d, { weekStartsOn: 1 }));

export type HeatDay = {
  date: Date;
  /** Working sets that day; 0 on a workout day without sets (a timer session, a calendar day) */
  sets: number;
  workout: boolean;
  /** After today: drawn empty */
  future: boolean;
  /** 0 well, 1 sick, 2 injured (a long injury covers every day to its finishedAt) */
  ill: 0 | 1 | 2;
};

/** Days off sick or injured by day key; injured wins when both fall on one day. */
const illDays = (outcomes: Outcome[]) => {
  const days = new Map<string, 1 | 2>();
  for (const o of outcomes) {
    const start = new Date(o.startedAt);
    const n = o.finishedAt ? Math.max(differenceInCalendarDays(new Date(o.finishedAt), start), 0) + 1 : 1;
    const v = o.status === "injured" ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const k = dayKey(addDays(start, i));
      if ((days.get(k) ?? 0) < v) days.set(k, v);
    }
  }
  return days;
};

/** Weeks from the first workout's week to this one, at least `min`, for a heatmap of everything. */
export const weeksSince = (first: string | null | undefined, now: Date, min = 26) =>
  first ? Math.max(differenceInCalendarWeeks(now, new Date(first), { weekStartsOn: 1 }) + 1, min) : min;

/** Workouts in each of the last `weeks` weeks, oldest first, this week last. */
export const weekCounts = (workoutStarts: string[], now: Date, weeks = 26): number[] => {
  const perWeek = new Map<string, number>();
  for (const at of workoutStarts) {
    const k = weekKey(new Date(at));
    perWeek.set(k, (perWeek.get(k) ?? 0) + 1);
  }
  const first = subWeeks(startOfWeek(now, { weekStartsOn: 1 }), weeks - 1);
  return Array.from({ length: weeks }, (_, w) => perWeek.get(dayKey(addDays(first, w * 7))) ?? 0);
};

/**
 * The last `weeks` weeks as columns of Monday-to-Sunday days, oldest first, with each day's
 * working sets, whether there was a workout, and whether it was a day off sick or injured. Log
 * results don't count.
 */
export const heatmap = (
  sets: ProgressSet[],
  workoutStarts: string[],
  now: Date,
  weeks = 26,
  illness: Outcome[] = []
): HeatDay[][] => {
  const ill = illDays(illness);
  const setsOn = new Map<string, number>();
  for (const s of sets) {
    if (s.source === "log") continue;
    const k = dayKey(new Date(s.startedAt));
    setsOn.set(k, (setsOn.get(k) ?? 0) + 1);
  }
  const workoutOn = new Set(workoutStarts.map(at => dayKey(new Date(at))));
  const first = subWeeks(startOfWeek(now, { weekStartsOn: 1 }), weeks - 1);
  const today = dayKey(now);
  return Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const date = addDays(first, w * 7 + d);
      const k = dayKey(date);
      return {
        date, sets: setsOn.get(k) ?? 0, workout: workoutOn.has(k) || setsOn.has(k), future: k > today, ill: ill.get(k) ?? 0,
      };
    })
  );
};

/** Mondays (week keys) of weeks with a day off sick or injured. */
export const illWeeks = (outcomes: Outcome[]) => new Set([...illDays(outcomes).keys()].map(k => weekKey(new Date(`${k}T12:00:00`))));

/** Mondays (yyyy-MM-dd) of the weeks that hold a trip or busy day (yyyy-MM-dd). */
export const awayWeeks = (away: ReadonlySet<string>) =>
  new Set([...away].map(k => weekKey(new Date(`${k}T12:00:00`))));

/**
 * Weekly streaks: weeks in a row with at least `min` workouts. A week with a day off sick or
 * injured pauses a streak instead of breaking it (it doesn't add to it either), so nobody has to
 * train hurt or fake a log to keep one. The current streak runs back from this week, or from last
 * week while this week hasn't reached `min` yet. A week with a trip or busy day (`away`, yyyy-MM-dd) pauses
 * a streak the same way.
 */
export const weekStreaks = (
  workoutStarts: string[],
  now: Date,
  min = 2,
  illness: Outcome[] = [],
  away: ReadonlySet<string> = new Set()
) => {
  const perWeek = new Map<string, number>();
  for (const at of workoutStarts) {
    const k = weekKey(new Date(at));
    perWeek.set(k, (perWeek.get(k) ?? 0) + 1);
  }
  const ill = illWeeks(illness);
  const trips = awayWeeks(away);
  const full = (d: Date) => (perWeek.get(weekKey(d)) ?? 0) >= min;
  const paused = (d: Date) => ill.has(weekKey(d)) || trips.has(weekKey(d));

  let current = 0;
  let d = startOfWeek(now, { weekStartsOn: 1 });
  if (!full(d)) d = subWeeks(d, 1);
  for (; full(d) || paused(d); d = subWeeks(d, 1)) if (full(d)) current++;

  let longest = 0;
  let run = 0;
  let runFrom: Date | null = null;
  /** The longest run's first and last full Mondays; the latest run when two tie */
  let longestFrom: Date | null = null;
  let longestTo: Date | null = null;
  const firstKey = [...perWeek.keys()].sort()[0];
  const end = startOfWeek(now, { weekStartsOn: 1 });
  for (let w = firstKey ? new Date(`${firstKey}T12:00:00`) : end; firstKey && w <= end; w = addDays(w, 7)) {
    if (full(w)) {
      if (run === 0) runFrom = w;
      run++;
      if (run >= longest) {
        longest = run;
        longestFrom = runFrom;
        longestTo = w;
      }
    } else if (!paused(w)) run = 0;
  }
  return { current, longest, longestFrom, longestTo };
};

export type IllnessYear = { year: number; sick: number; injured: number };

/**
 * Days off sick or injured per year, newest first: a day per outcome, or a long injury's whole
 * span (start to finishedAt), each counted in the year it began.
 */
export const illnessByYear = (outcomes: Outcome[]): IllnessYear[] => {
  const years = new Map<number, IllnessYear>();
  for (const o of outcomes) {
    const start = new Date(o.startedAt);
    const days = o.finishedAt ? Math.max(differenceInCalendarDays(new Date(o.finishedAt), start), 0) + 1 : 1;
    const year = start.getFullYear();
    const row = years.get(year) ?? { year, sick: 0, injured: 0 };
    row[o.status] += days;
    years.set(year, row);
  }
  return [...years.values()].sort((a, b) => b.year - a.year);
};

/** Every day from the first workout to today, oldest first, as heatmap days. */
export const historyDays = (
  sets: ProgressSet[],
  workoutStarts: string[],
  now: Date,
  illness: Outcome[] = []
): HeatDay[] => {
  const first = workoutStarts[0] ? dayKey(new Date(workoutStarts[0])) : dayKey(now);
  return heatmap(sets, workoutStarts, now, weeksSince(workoutStarts[0], now, 1), illness)
    .flat()
    .filter(d => !d.future && dayKey(d.date) >= first);
};

export type YearSummary = {
  year: number;
  /** Training days, working sets, and days off sick or injured */
  days: number;
  sets: number;
  off: number;
  /** Jan to Dec: training days, sick days and injured days; `has` is false before the history starts or after today */
  months: { train: number; sick: number; injured: number; has: boolean }[];
};

/** A summary per year, newest first, for the year rows. */
export const yearSummaries = (days: HeatDay[]): YearSummary[] => {
  const years = new Map<number, YearSummary>();
  for (const d of days) {
    const year = d.date.getFullYear();
    const y =
      years.get(year) ??
      { year, days: 0, sets: 0, off: 0, months: Array.from({ length: 12 }, () => ({ train: 0, sick: 0, injured: 0, has: false })) };
    const m = y.months[d.date.getMonth()];
    m.has = true;
    if (d.ill) {
      y.off++;
      if (d.ill === 2) m.injured++;
      else m.sick++;
    } else if (d.workout) {
      y.days++;
      m.train++;
    }
    y.sets += d.sets;
    years.set(year, y);
  }
  return [...years.values()].sort((a, b) => b.year - a.year);
};

export type YearColumn = {
  x: number;
  /** The week's Monday */
  monday: Date;
  /** Monday to Sunday; null for days outside the year or the history */
  cells: (HeatDay | null)[];
};

/**
 * One year's days as week columns, Monday on top, with a gap before each new month and the
 * month's name under it ("months apart"). A week that crosses into a new month splits in two:
 * each part sits under its own month, and every day keeps its weekday row.
 */
export const yearLayout = (days: HeatDay[], year: number, step: number, monthGap: number) => {
  const byDay = new Map(days.filter(d => d.date.getFullYear() === year).map(d => [dayKey(d.date), d]));
  const columns: YearColumn[] = [];
  const labels: { x: number; text: string }[] = [];
  let x = 0;
  let month = -1;
  const last = new Date(year, 11, 31, 12);
  for (let monday = startOfWeek(new Date(year, 0, 1, 12), { weekStartsOn: 1 }); monday <= last; monday = addDays(monday, 7)) {
    const week = Array.from({ length: 7 }, (_, i) => byDay.get(dayKey(addDays(monday, i))) ?? null);
    const months = [...new Set(week.flatMap(c => (c ? [c.date.getMonth()] : [])))];
    for (const m of months) {
      const cells = week.map(c => (c && c.date.getMonth() === m ? c : null));
      if (m !== month) {
        if (month !== -1) x += monthGap;
        labels.push({ x, text: format(cells.find(c => c != null)!.date, "MMM") });
        month = m;
      }
      columns.push({ x, monday, cells });
      x += step;
    }
  }
  /** `width` runs to the end of the last column's step, gap included */
  return { columns, labels, width: x };
};

export type YearGroup = { kind: "year"; summary: YearSummary } | { kind: "older"; years: YearSummary[] };

/** Year rows, newest first: the `recent` latest years as their own rows, every older year folded into one. */
export const groupYears = (years: YearSummary[], recent = 2): YearGroup[] => {
  const groups: YearGroup[] = years.slice(0, recent).map(summary => ({ kind: "year", summary }));
  if (years.length > recent) groups.push({ kind: "older", years: years.slice(recent) });
  return groups;
};
