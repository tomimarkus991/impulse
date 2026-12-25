import { addDays, set, startOfDay } from "date-fns";
import type { DigestTime } from "./digest";

/** Its own type, so other cancel-by-type passes never touch it */
export const WEIGH_IN_TYPE = "weigh-in";

/** 08:00 by default: the morning weigh-in (spec 8) before eating; the user can move it */
export const WEIGH_IN_TIME: DigestTime = { hour: 8, minute: 0 };

/** How many days ahead are scheduled; opening the app tops them up */
export const WEIGH_IN_DAYS = 7;

/**
 * The reminder times from `now`: `time` (08:00 by default) on each of the next days, leaving out
 * one already passed and today when a weigh-in is already logged today.
 */
export const weighInTimes = (
  now: Date,
  weighedToday: boolean,
  time: DigestTime = WEIGH_IN_TIME,
  days = WEIGH_IN_DAYS
) => {
  const out: Date[] = [];
  for (let i = 0; i < days; i++) {
    if (i === 0 && weighedToday) continue;
    const at = set(addDays(startOfDay(now), i), { hours: time.hour, minutes: time.minute });
    if (at > now) out.push(at);
  }
  return out;
};
