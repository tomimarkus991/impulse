import { addDays, differenceInCalendarDays, startOfDay, subMonths } from "date-fns";
import { round1, weightTrend } from "./rules";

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

/**
 * The 7-day average per day from `from` to `to`, days without one left out. `weekly` (3Y and All,
 * spec 2.3) steps a week at a time so a long range stays cheap; `to` itself is always included,
 * so the line ends today.
 */
export const weightAverageLine = (list: Weigh[], from: Date, to: Date, weekly = false) => {
  const start = startOfDay(from);
  const days = differenceInCalendarDays(to, start);
  const step = weekly ? 7 : 1;
  const out: { day: Date; average: number }[] = [];
  const add = (day: Date) => {
    const average = weightTrend(list, day).average;
    if (average != null) out.push({ day, average });
  };
  for (let i = 0; i < days; i += step) add(addDays(start, i));
  add(startOfDay(to));
  return out;
};

/** 3Y and All draw a weekly line */
export const isWeeklyRange = (range: WeightRange) => range === "3Y" || range === "All";
