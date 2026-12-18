import { differenceInCalendarDays } from "date-fns";
import type { LoggedBody } from "../db/bodyLog";
import type { Lasted } from "./bodyLog";
import { fromYmd, ymd } from "./guardrails/history";

const daysSince = (date: string, now: Date) => differenceInCalendarDays(now, fromYmd(date));

/**
 * How long a log that's gone today lasted, from the day it started: null on that same day (minutes
 * or hours, which only the user knows), "day" a day later, "days" after that
 */
export const lastedFrom = (date: string, now: Date): Lasted | null => {
  const days = daysSince(date, now);
  return days <= 0 ? null : days === 1 ? "day" : "days";
};

/** "lasted 10 days", for a log gone today */
export const lastedText = (date: string, now: Date) => {
  const days = daysSince(date, now);
  return days === 1 ? "lasted a day" : `lasted ${days} days`;
};

/**
 * The "Still there?" sheet's logs on opening the app: pain or feeling off, still there and started
 * before today, oldest first; none once it was asked today (`askedOn`, yyyy-MM-dd)
 */
export const stillThereLogs = (logs: LoggedBody[], askedOn: string | null, now: Date) => {
  const today = ymd(now);
  if (askedOn === today) return [];
  return logs
    .filter(
      l =>
        l.log.status === "ongoing" &&
        l.log.kind !== "massage" &&
        l.spots.length > 0 &&
        l.log.date < today
    )
    .sort((a, b) => a.log.date.localeCompare(b.log.date));
};
