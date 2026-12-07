import { differenceInCalendarDays, startOfDay } from "date-fns";

export type ShinyHit = { startedAt: string; workoutId: string; setId: string };

/** Spec 3.6: whole days with no finished workout that make a comeback. */
export const SHINY_GAP_DAYS = 21;

/**
 * Spec 3.6: the first set that reaches the badge's own number again after 21+ empty days.
 * `hits` are the sets reaching it, oldest first (hits[0] is the unlock); `workoutDates` are the
 * counted (app or Notion) finished workouts. A hit's own day ends a gap too, so a log result can.
 * One pass over both lists. Pure.
 */
export const firstShiny = <H extends ShinyHit>(hits: H[], workoutDates: string[]): H | null => {
  if (hits.length < 2) return null;
  const day = (iso: string) => startOfDay(new Date(iso));
  let latest = day(hits[0].startedAt);
  const days = workoutDates
    .map(day)
    .filter(d => d > latest)
    .sort((a, b) => a.getTime() - b.getTime());
  let gap = false;
  const see = (d: Date) => {
    if (differenceInCalendarDays(d, latest) - 1 >= SHINY_GAP_DAYS) gap = true;
    if (d > latest) latest = d;
  };
  let i = 0;
  for (const h of hits.slice(1)) {
    const d = day(h.startedAt);
    while (i < days.length && days[i] <= d) see(days[i++]);
    // A hit ends a gap but doesn't close the next one: a log result isn't a finished workout
    if (gap || differenceInCalendarDays(d, latest) - 1 >= SHINY_GAP_DAYS) return h;
  }
  return null;
};
