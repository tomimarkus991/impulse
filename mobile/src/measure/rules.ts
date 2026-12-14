import { addDays, differenceInCalendarDays, startOfDay } from "date-fns";
import type { Side, SiteKey } from "./sites";

const HOUR = 3_600_000;
export const PUMP_HOURS = 24;
/** Two readings further apart than this get "check the tape spot" (a guess, unverified) */
export const READINGS_APART_CM = 1.0;

export const round1 = (n: number) => Math.round(n * 10) / 10;

/** Whether the latest finished workout is recent enough to swell muscles (spec §3.3 step 2) */
export const pumpStatus = (lastFinishedAt: string | null, now: Date) => {
  if (!lastFinishedAt) return { pumped: false, hours: null };
  const hours = (now.getTime() - Date.parse(lastFinishedAt)) / HOUR;
  return { pumped: hours < PUMP_HOURS, hours };
};

/** The value a measurement row stands for: its reading, or the mean of its two */
export const measuredCm = (r: { cm: number; cm2: number | null }) =>
  r.cm2 == null ? r.cm : round1((r.cm + r.cm2) / 2);

export const readingsApart = (cm: number, cm2: number | null) => {
  if (cm2 == null) return null;
  const gap = round1(Math.abs(cm - cm2));
  return gap > READINGS_APART_CM ? gap : null;
};

export type SiteEntry = {
  at: string;
  site: SiteKey;
  side: Side;
  cm: number;
  cm2: number | null;
  pumped: boolean;
};

/** The latest non-pumped value and its change since the one before (null if fewer than two) */
export const changeSinceLast = (entries: SiteEntry[], site: SiteKey, side: Side) => {
  const list = entries
    .filter(e => e.site === site && e.side === side && !e.pumped)
    .sort((a, b) => a.at.localeCompare(b.at));
  if (list.length < 2) return null;
  const [prev, last] = list.slice(-2);
  return {
    value: measuredCm(last),
    change: round1(measuredCm(last) - measuredCm(prev)),
    since: prev.at,
  };
};

export const TREND_DAYS = 7;
export const TREND_MIN = 3;
export const MEASURE_EVERY_DAYS = 28;

/** Weighed at 12:00 local time or later: food and water inflate it (spec §3.5) */
export const isAfternoon = (at: string) => new Date(at).getHours() >= 12;

type Weigh = { at: string; kg: number };

/** Mean of a window's weigh-ins, mornings only when it has any; null under TREND_MIN */
const windowAverage = (list: Weigh[]) => {
  const mornings = list.filter(x => !isAfternoon(x.at));
  const use = mornings.length ? mornings : list;
  if (use.length < TREND_MIN) return null;
  return round1(use.reduce((sum, x) => sum + x.kg, 0) / use.length);
};

const inDays = (list: Weigh[], from: Date, to: Date) =>
  list.filter(x => {
    const t = new Date(x.at);
    return t >= from && t < to;
  });

/** 7-day average and its change against the 7 days before (spec §3.4) */
export const weightTrend = (list: Weigh[], now: Date) => {
  const end = addDays(startOfDay(now), 1);
  const start = addDays(end, -TREND_DAYS);
  const average = windowAverage(inDays(list, start, end));
  const before = windowAverage(inDays(list, addDays(start, -TREND_DAYS), start));
  return { average, weekly: average != null && before != null ? round1(average - before) : null };
};

/** The 7-day average for each of the last `days` days that has one, oldest first (card trend line) */
export const trendLine = (list: Weigh[], now: Date, days = 30) =>
  Array.from({ length: days }, (_, i) => addDays(startOfDay(now), i - days + 1))
    .map(day => ({ day, average: weightTrend(list, day).average }))
    .filter((p): p is { day: Date; average: number } => p.average != null);

/** The last non-pumped session is 28 days old or more (spec §3.3, due reminder) */
export const measureDue = (sessions: { at: string; pumped: boolean }[], now: Date) => {
  const last = sessions
    .filter(s => !s.pumped)
    .map(s => s.at)
    .sort()
    .at(-1);
  return last != null && differenceInCalendarDays(now, new Date(last)) >= MEASURE_EVERY_DAYS;
};

/** A new workout's bodyweight: the latest weigh-in, else the last workout's (spec §3.9) */
export const startBodyweight = (weighInKg: number | null, lastWorkoutKg: number | null) =>
  weighInKg ?? lastWorkoutKg ?? null;

/** Whether the session's bodyweight step writes a weigh-in (spec §3.3 step 3) */
export const sessionWeighIn = (todayKg: number | null, enteredKg: number | null) =>
  enteredKg != null && enteredKg !== todayKg;
