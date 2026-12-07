import { addDays, differenceInCalendarDays, format, startOfWeek, subWeeks } from "date-fns";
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
};

/**
 * The last `weeks` weeks as columns of Monday-to-Sunday days, oldest first, with each day's
 * working sets and whether there was a workout. Log results don't count.
 */
export const heatmap = (sets: ProgressSet[], workoutStarts: string[], now: Date, weeks = 26): HeatDay[][] => {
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
      return { date, sets: setsOn.get(k) ?? 0, workout: workoutOn.has(k) || setsOn.has(k), future: k > today };
    })
  );
};

/**
 * Weekly streaks: weeks in a row with at least `min` workouts. The current one runs back from this
 * week, or from last week while this week hasn't reached `min` yet.
 */
export const weekStreaks = (workoutStarts: string[], now: Date, min = 2) => {
  const perWeek = new Map<string, number>();
  for (const at of workoutStarts) {
    const k = weekKey(new Date(at));
    perWeek.set(k, (perWeek.get(k) ?? 0) + 1);
  }
  const full = (d: Date) => (perWeek.get(weekKey(d)) ?? 0) >= min;

  let current = 0;
  let d = startOfWeek(now, { weekStartsOn: 1 });
  if (!full(d)) d = subWeeks(d, 1);
  while (full(d)) {
    current++;
    d = subWeeks(d, 1);
  }

  let longest = 0;
  let run = 0;
  let prev: Date | null = null;
  const weeks = [...perWeek.keys()].filter(k => perWeek.get(k)! >= min).sort();
  for (const k of weeks) {
    const w = new Date(`${k}T12:00:00`);
    run = prev && differenceInCalendarDays(w, prev) === 7 ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = w;
  }
  return { current, longest };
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
