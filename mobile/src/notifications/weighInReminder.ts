import { addDays, getDay, set, startOfDay } from "date-fns";
import type { DigestTime } from "./digest";

/** Its own type, so other cancel-by-type passes never touch it */
export const WEIGH_IN_TYPE = "weigh-in";

/** 08:00 by default: the morning weigh-in (spec 8) before eating; the user can move it */
export const WEIGH_IN_TIME: DigestTime = { hour: 8, minute: 0 };

/** Monday only by default: a weekly weigh-in on the same morning (date-fns getDay numbers) */
export const WEIGH_IN_WEEKDAYS: readonly number[] = [1];

/** How many days ahead are scheduled, so each chosen weekday once; opening the app tops them up */
export const WEIGH_IN_DAYS = 7;

/**
 * The reminder times from `now`: `time` (08:00 by default) on each of the next days that falls on
 * one of `weekdays` (0 Sunday … 6 Saturday), leaving out one already passed and today when a
 * weigh-in is already logged today.
 */
export const weighInTimes = (
  now: Date,
  weighedToday: boolean,
  time: DigestTime = WEIGH_IN_TIME,
  weekdays: readonly number[] = WEIGH_IN_WEEKDAYS
) => {
  const out: Date[] = [];
  for (let i = 0; i < WEIGH_IN_DAYS; i++) {
    if (i === 0 && weighedToday) continue;
    const day = addDays(startOfDay(now), i);
    if (!weekdays.includes(getDay(day))) continue;
    const at = set(day, { hours: time.hour, minutes: time.minute });
    if (at > now) out.push(at);
  }
  return out;
};

/** A weekday chip tapped: on or off, in getDay order. The last day stays on, so some day remains */
export const toggleWeighInDay = (days: readonly number[], day: number): number[] => {
  if (!days.includes(day)) return [...days, day].sort((a, b) => a - b);
  return days.length > 1 ? days.filter(d => d !== day) : [...days];
};
