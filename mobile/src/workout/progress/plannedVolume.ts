import { addWeeks, format, startOfDay, startOfWeek } from "date-fns";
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
  /** An event's title, for "Legs on Mon was skipped" */
  title?: string;
  /** An event marked Didn't train, Sick or Injured: not to come, whatever its day */
  skipped?: boolean;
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
    if (s.skipped || t < from || t >= end) continue;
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
    if (s.kind !== "event" || s.presetId == null || s.skipped) continue;
    const t = Date.parse(s.start);
    if (t < from || t >= end) continue;
    const seen = out.get(s.presetId);
    if (!seen || s.start < seen) out.set(s.presetId, s.start);
  }
  return out;
};

/** A pattern's skipped sets this week, the days ("Legs on Mon") and their routines */
export type Skipped = { sets: number; days: string[]; routines: number[] };

/**
 * This week's routine days that won't happen: passed with no workout, or marked off. Their sets
 * per pattern, with "Legs on Mon" for each day. The advice still counts them as the plan, so one
 * bad day doesn't ask for more sets in a routine that already has plenty.
 */
export const skippedByPattern = (
  sessions: readonly PlannedSession[],
  exercises: Map<string, ProgressExercise>,
  now: Date
) => {
  const monday = startOfWeek(now, { weekStartsOn: 1 }).getTime();
  const today = startOfDay(now).getTime();
  const end = addWeeks(monday, 1).getTime();
  const out = new Map<string, Skipped>();
  for (const s of sessions) {
    const t = Date.parse(s.start);
    if (s.kind !== "event" || t < monday || t >= end || (!s.skipped && t >= today)) continue;
    const day = `${s.title ?? "Routine"} on ${format(new Date(t), "EEE")}`;
    for (const r of s.rows) {
      const pattern = exercises.get(r.exerciseId)?.pattern;
      if (!pattern || r.sets <= 0) continue;
      const got = out.get(pattern) ?? { sets: 0, days: [], routines: [] };
      got.sets += r.sets;
      if (!got.days.includes(day)) got.days.push(day);
      if (s.presetId != null && !got.routines.includes(s.presetId)) got.routines.push(s.presetId);
      out.set(pattern, got);
    }
  }
  return out;
};
