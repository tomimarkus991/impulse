import { addDays, set, startOfDay } from "date-fns";

/** Its own type, so other cancel-by-type passes never touch it */
export const WEIGH_IN_TYPE = "weigh-in";

/** 08:00: the morning weigh-in (spec 8) before eating. A setting later (roadmap 32) */
export const WEIGH_IN_HOUR = 8;

/** How many days ahead are scheduled; opening the app tops them up */
export const WEIGH_IN_DAYS = 7;

/**
 * The reminder times from `now`: 08:00 on each of the next days, leaving out one already passed and
 * today when a weigh-in is already logged today.
 */
export const weighInTimes = (now: Date, weighedToday: boolean, days = WEIGH_IN_DAYS) => {
  const out: Date[] = [];
  for (let i = 0; i < days; i++) {
    if (i === 0 && weighedToday) continue;
    const at = set(addDays(startOfDay(now), i), { hours: WEIGH_IN_HOUR });
    if (at > now) out.push(at);
  }
  return out;
};
