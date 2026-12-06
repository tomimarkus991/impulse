/**
 * Where a workout's data comes from. "app" is logged live in Impulse; "notion" is imported from the
 * old Notion log, where set times are made up, there are no check-ins and some sessions were copied
 * from the one before instead of recorded. "log" is a result logged on the Progress tab: one
 * exercise, one set, no event and no preset. Find results by this source, never by a null eventId.
 */
export type WorkoutSource = "app" | "notion" | "log";

/** 2 Dec 2026 00:00 in Tallinn: every workout before it came from Notion. */
export const NOTION_CUTOFF = "2026-12-01T22:00:00.000Z";

/** The source of a workout stored before workouts had one. */
export const sourceByDate = (startedAt: string): WorkoutSource =>
  Date.parse(startedAt) < Date.parse(NOTION_CUTOFF) ? "notion" : "app";
