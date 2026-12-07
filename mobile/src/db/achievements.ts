import { asc, eq } from "drizzle-orm";
import { db } from "../../app/_layout";
import type { EventRow, FinishedWorkout } from "../achievements/types";
import type { WorkoutSource } from "../workout/source";
import { eventsTable, workoutsTable } from "./schema";

/** Every finished workout, oldest first, any source. */
export const loadFinishedWorkouts = async (): Promise<FinishedWorkout[]> =>
  (
    await db
      .select({
        id: workoutsTable.id,
        startedAt: workoutsTable.startedAt,
        source: workoutsTable.source,
        rpe: workoutsTable.rpe,
      })
      .from(workoutsTable)
      .where(eq(workoutsTable.status, "finished"))
      .orderBy(asc(workoutsTable.startedAt))
  ).map(r => ({ ...r, source: r.source as WorkoutSource }));

/** Every calendar event with the status of the workout or outcome on it (null when none). */
export const loadEventRows = async (): Promise<EventRow[]> =>
  db
    .select({
      start: eventsTable.start,
      presetId: eventsTable.presetId,
      title: eventsTable.title,
      status: workoutsTable.status,
    })
    .from(eventsTable)
    .leftJoin(workoutsTable, eq(workoutsTable.eventId, eventsTable.id));
