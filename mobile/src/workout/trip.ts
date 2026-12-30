import { addDays, format } from "date-fns";
import { eventDays } from "../utils/eventSpan";

/**
 * Trips: an event marked "Away, training is different". Busy: one marked "Busy, quick workouts
 * only" (a move). Neither's days count as missed: a planned training day on one is excused, and a
 * week with one pauses the weekly streak instead of breaking it (as a sick week does). Both still
 * suggest a quick workout, in place of a lighter version of the planned one.
 */

type SpanEvent = { start: string; end: string };
type TripEvent = SpanEvent & { trip: boolean | null };
type PausedEvent = TripEvent & { busy: boolean | null };

/** The yyyy-MM-dd days (local) covered by the events `pick` keeps. */
const daysOf = <T extends SpanEvent>(events: T[], pick: (e: T) => unknown): Set<string> => {
  const days = new Set<string>();
  for (const e of events) {
    if (!pick(e)) continue;
    const start = new Date(e.start);
    for (let i = 0; i < eventDays(e); i++) days.add(format(addDays(start, i), "yyyy-MM-dd"));
  }
  return days;
};

/** The yyyy-MM-dd days (local) covered by trip events. */
export const tripDays = (events: TripEvent[]) => daysOf(events, e => e.trip);

/** The yyyy-MM-dd days (local) covered by busy events. */
export const busyDays = (events: PausedEvent[]) => daysOf(events, e => e.busy);

/** The yyyy-MM-dd days (local) that don't count as missed: on a trip or busy. */
export const pausedDays = (events: PausedEvent[]) => daysOf(events, e => e.trip || e.busy);

/** Whether any of `events` (those starting or running on `day`) is a trip covering it. */
export const isTripDay = (events: TripEvent[], day: Date) =>
  tripDays(events).has(format(day, "yyyy-MM-dd"));

/** A typed event's days off: a trip, busy, or neither */
export type DayOff = "trip" | "busy" | null;

export const dayOffOf = (e: { trip: boolean | null; busy: boolean | null }): DayOff =>
  e.trip ? "trip" : e.busy ? "busy" : null;

/** The event's flags for a day-off choice */
export const dayOffFlags = (d: DayOff) => ({ trip: d === "trip", busy: d === "busy" });

/** "These 3 days don't count as missed." for the trip toggle's caption. */
export const tripCaption = (days: number) =>
  days === 1 ? "This day doesn't count as missed." : `These ${days} days don't count as missed.`;

/** The day-off toggles' caption; away days keep the weekly ranges, busy days get no workout reminders */
export const dayOffCaption = (d: Exclude<DayOff, null>, days: number) =>
  d === "trip"
    ? `${tripCaption(days)} Weekly ranges stay the same.`
    : `${tripCaption(days)} No workout reminders.`;
