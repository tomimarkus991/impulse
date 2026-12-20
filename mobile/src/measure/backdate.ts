import { isSameDay } from "date-fns";

/** The hour a weigh-in or measurement on a past day is saved at: a morning, like a real one */
export const PAST_HOUR = 8;

/** When an entry for `day` is saved: now for today, that morning for a past day. */
export const entryAt = (day: Date, now: Date) =>
  isSameDay(day, now) ? now : new Date(day.getFullYear(), day.getMonth(), day.getDate(), PAST_HOUR);

/** The newest entry before `at` (entries newest first, as the loaders give them). */
export const before = <T extends { at: string }>(entries: T[], at: Date) =>
  entries.find(e => Date.parse(e.at) < at.getTime()) ?? null;
