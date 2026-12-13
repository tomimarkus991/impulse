import { addDays, format } from "date-fns";
import { eventDays } from "../utils/eventSpan";

/**
 * Trips: an event marked "Away, training is different". Its days don't count as missed: a planned
 * training day on one is excused, and a week with one pauses the weekly streak instead of breaking
 * it (as a sick week does).
 */

type TripEvent = { start: string; end: string; trip: boolean | null };

/** The yyyy-MM-dd days (local) covered by trip events. */
export const tripDays = (events: TripEvent[]): Set<string> => {
  const days = new Set<string>();
  for (const e of events) {
    if (!e.trip) continue;
    const start = new Date(e.start);
    for (let i = 0; i < eventDays(e); i++) days.add(format(addDays(start, i), "yyyy-MM-dd"));
  }
  return days;
};

/** Whether any of `events` (those starting or running on `day`) is a trip covering it. */
export const isTripDay = (events: TripEvent[], day: Date) =>
  tripDays(events).has(format(day, "yyyy-MM-dd"));

/** "These 3 days don't count as missed." for the trip toggle's caption. */
export const tripCaption = (days: number) =>
  days === 1 ? "This day doesn't count as missed." : `These ${days} days don't count as missed.`;
