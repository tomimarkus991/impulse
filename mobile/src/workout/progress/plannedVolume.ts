import { addWeeks, startOfDay, startOfWeek } from "date-fns";
import type { ProgressExercise } from "./types";

/**
 * Sets still to come: a calendar event with a routine and no workout yet ("event"), or a workout
 * in progress ("active"), whose sets aren't in the progress history until it's finished.
 */
export type PlannedSession = {
  kind: "event" | "active";
  /** The event's start, or the workout's, ISO */
  start: string;
  rows: { exerciseId: string; sets: number }[];
  /** An event's routine, so a suggestion can add to a routine still to come this week */
  presetId?: number | null;
};

/**
 * The planned sets per pattern in the week holding `now`. Events count from today on, so one
 * missed earlier in the week doesn't count as still to come; a workout in progress counts if it
 * started this week.
 */
export const plannedByPattern = (
  sessions: readonly PlannedSession[],
  exercises: Map<string, ProgressExercise>,
  now: Date
) => {
  const monday = startOfWeek(now, { weekStartsOn: 1 });
  const end = addWeeks(monday, 1).getTime();
  const out = new Map<string, number>();
  for (const s of sessions) {
    const t = Date.parse(s.start);
    const from = (s.kind === "event" ? startOfDay(now) : monday).getTime();
    if (t < from || t >= end) continue;
    for (const r of s.rows) {
      const pattern = exercises.get(r.exerciseId)?.pattern;
      if (!pattern || r.sets <= 0) continue;
      out.set(pattern, (out.get(pattern) ?? 0) + r.sets);
    }
  }
  return out;
};

/**
 * The routines still on the calendar this week (events from today on), each with its first start,
 * ISO. A suggestion's Add to one of these changes this week's sets.
 */
export const upcomingRoutines = (sessions: readonly PlannedSession[], now: Date) => {
  const from = startOfDay(now).getTime();
  const end = addWeeks(startOfWeek(now, { weekStartsOn: 1 }), 1).getTime();
  const out = new Map<number, string>();
  for (const s of sessions) {
    if (s.kind !== "event" || s.presetId == null) continue;
    const t = Date.parse(s.start);
    if (t < from || t >= end) continue;
    const seen = out.get(s.presetId);
    if (!seen || s.start < seen) out.set(s.presetId, s.start);
  }
  return out;
};
