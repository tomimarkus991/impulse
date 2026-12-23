import { addMinutes, set, startOfDay } from "date-fns";

/** A routine event on a day before today: it gets "Log workout" instead of Start. */
export const isPastDay = (event: { start: string }, now: Date) =>
  Date.parse(event.start) < startOfDay(now).getTime();

/** The routine's length when it has no usual one yet */
const DEFAULT_MS = 60 * 60_000;

/**
 * Where "Log workout" starts its times: the event's time, or noon when the event sits at midnight
 * (a planned day with no time), and the routine's usual length (else an hour) after it.
 */
export const defaultLogTimes = (event: { start: string }, usualMs: number | null) => {
  const at = new Date(event.start);
  const midnight = at.getHours() === 0 && at.getMinutes() === 0;
  const start = set(at, {
    ...(midnight ? { hours: 12, minutes: 0 } : {}),
    seconds: 0,
    milliseconds: 0,
  });
  return { start, minutes: Math.round((usualMs ?? DEFAULT_MS) / 60_000) };
};

/** The end of a logged workout: its start plus the minutes it took. */
export const logEnd = (start: Date, minutes: number) => addMinutes(start, minutes);
