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
