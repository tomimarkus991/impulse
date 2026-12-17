import { addDays, differenceInCalendarDays, startOfDay, subMonths } from "date-fns";
import { isAfternoon, round1, TREND_DAYS, weightTrend } from "./rules";

export const WEIGHT_RANGES = ["1M", "3M", "6M", "1Y", "3Y", "All"] as const;
export type WeightRange = (typeof WEIGHT_RANGES)[number];
const MONTHS: Record<Exclude<WeightRange, "All">, number> = {
  "1M": 1,
  "3M": 3,
  "6M": 6,
  "1Y": 12,
  "3Y": 36,
};

type Weigh = { at: string; kg: number };

/** Where a range begins, counting back from now; All has no start (spec 2.3) */
export const weightRangeStart = (range: WeightRange, now: Date) =>
  range === "All" ? null : subMonths(now, MONTHS[range]);

/** The weigh-ins inside the range, in the order given */
export const weighInsInRange = <T extends Weigh>(list: T[], range: WeightRange, now: Date) => {
  const start = weightRangeStart(range, now);
  return start ? list.filter(x => new Date(x.at) >= start) : list;
};

/** Ranges with at least one weigh-in; All always */
export const availableWeightRanges = (list: Weigh[], now: Date): WeightRange[] =>
  WEIGHT_RANGES.filter(r => r === "All" || weighInsInRange(list, r, now).length > 0);

/** Latest minus the first in range, oldest-first input; null under two weigh-ins */
export const weightRangeChange = (oldestFirst: Weigh[]) =>
  oldestFirst.length < 2 ? null : round1(oldestFirst.at(-1)!.kg - oldestFirst[0].kg);

/** Mean of the weigh-ins, mornings only when there are any (as the 7-day average) */
const mean = (list: Weigh[]) => {
  const mornings = list.filter(x => !isAfternoon(x.at));
  const use = mornings.length ? mornings : list;
  return round1(use.reduce((sum, x) => sum + x.kg, 0) / use.length);
};

/**
 * The weight line from `from` to `to`: the 7-day average per day where it has one. Where it
 * hasn't (sparse weigh-ins), a day with weigh-ins gets their mean instead, so the line always
 * connects the weigh-ins. `weekly` (3Y and All, spec 2.3) steps a week at a time so a long range
 * stays cheap; a week without an average gets its weigh-ins' mean on the day of the latest one.
 * `to` itself is always sampled, so the line ends at the latest weigh-in. Sorted by day, one point
 * a day at most.
 */
export const weightAverageLine = (list: Weigh[], from: Date, to: Date, weekly = false) => {
  const start = startOfDay(from);
  const days = differenceInCalendarDays(to, start);
  const step = weekly ? 7 : 1;
  const out: { day: Date; average: number }[] = [];
  const push = (day: Date, average: number) => {
    const last = out.at(-1);
    if (!last || day > last.day) out.push({ day, average });
  };
  const add = (day: Date) => {
    const average = weightTrend(list, day).average;
    if (average != null) return push(day, average);
    // The window weightTrend averages: the day itself, or the 7 days ending it
    const end = addDays(day, 1);
    const begin = addDays(end, -(weekly ? TREND_DAYS : 1));
    const inWindow = list.filter(x => {
      const t = new Date(x.at);
      return t >= begin && t < end;
    });
    if (!inWindow.length) return;
    const latest = Math.max(...inWindow.map(x => Date.parse(x.at)));
    push(startOfDay(latest), mean(inWindow));
  };
  for (let i = 0; i < days; i += step) add(addDays(start, i));
  add(startOfDay(to));
  return out;
};

/** 3Y and All draw a weekly line */
export const isWeeklyRange = (range: WeightRange) => range === "3Y" || range === "All";
