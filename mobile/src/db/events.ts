import { eq } from "drizzle-orm";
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
