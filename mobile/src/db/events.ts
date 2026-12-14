import { format } from "date-fns";
import { eq, or } from "drizzle-orm";
import { busyDays, pausedDays, tripDays } from "../workout/trip";
import { db } from "../../app/_layout";
import { eventsTable, workoutsTable } from "./schema";

/**
 * Deletes a calendar event. Its session (if any) stays, detached from the calendar.
 * Callers keep reporting the change with onDataChanged(), as before.
 */
export const deleteEvent = (id: number) => {
  db.transaction(tx => {
    tx.update(workoutsTable).set({ eventId: null }).where(eq(workoutsTable.eventId, id)).run();
    tx.delete(eventsTable).where(eq(eventsTable.id, id)).run();
  });
};

/** "2024-10" for every month (local time) with at least one event, for the month strip's dots. */
export const monthsWithEvents = (): Set<string> =>
  new Set(
    db
      .select({ start: eventsTable.start })
      .from(eventsTable)
      .all()
      .map(e => format(new Date(e.start), "yyyy-MM"))
  );

/** The yyyy-MM-dd days covered by trip events, which don't count as missed. */
export const loadTripDays = async (): Promise<Set<string>> =>
  tripDays(
    await db
      .select({ start: eventsTable.start, end: eventsTable.end, trip: eventsTable.trip })
      .from(eventsTable)
      .where(eq(eventsTable.trip, true))
  );

const flaggedEvents = () =>
  db
    .select({
      start: eventsTable.start,
      end: eventsTable.end,
      trip: eventsTable.trip,
      busy: eventsTable.busy,
    })
    .from(eventsTable)
    .where(or(eq(eventsTable.trip, true), eq(eventsTable.busy, true)));

/** The yyyy-MM-dd days covered by busy events, which get no workout nudges. */
export const loadBusyDays = async (): Promise<Set<string>> => busyDays(await flaggedEvents());

/** The yyyy-MM-dd days on a trip or busy, which don't count as missed or break a streak. */
export const loadPausedDays = async (): Promise<Set<string>> => pausedDays(await flaggedEvents());
