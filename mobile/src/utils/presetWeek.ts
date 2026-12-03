import { isSameDay } from "date-fns";
import { REST_TITLE } from "./presets";

/** One day of a preset's week strip: trained, on the calendar but not trained, or nothing. */
export type DayMark = "done" | "planned" | null;

type WeekEvent = { id: number; presetId: number | null; title: string; start: string };
type WeekWorkout = {
  eventId: number | null;
  presetId: number | null;
  status: string;
  startedAt: string;
};

/**
 * Each preset's seven days for the presets tab. A finished workout marks its start day done;
 * a calendar event marks its day planned until its workout is finished or cancelled.
 * Events from before presetId existed match a preset by title.
 * Rest has no workout to finish, so a rest day counts as done once that day has arrived.
 */
export const presetWeek = (
  days: Date[],
  presets: { id: number; title: string }[],
  events: WeekEvent[],
  workouts: WeekWorkout[],
  now: Date
) => {
  const restId = presets.find(p => p.title === REST_TITLE)?.id;
  // Days are local midnights, so a day has arrived once its midnight has passed
  const arrived = (day: Date) => day <= now;
  const byTitle = new Map(presets.map(p => [p.title, p.id]));
  const week = new Map<number, DayMark[]>(presets.map(p => [p.id, days.map(() => null)]));
  const dayIndex = (iso: string) => days.findIndex(d => isSameDay(d, new Date(iso)));
  // A cancelled event wasn't trained; a finished one shows on the day it was actually done
  const settled = new Set(
    workouts.filter(w => w.status !== "active" && w.eventId != null).map(w => w.eventId)
  );

  for (const e of events) {
    const presetId = e.presetId ?? byTitle.get(e.title);
    const i = dayIndex(e.start);
    const marks = presetId != null ? week.get(presetId) : undefined;
    if (!marks || i < 0 || settled.has(e.id) || marks[i] != null) continue;
    marks[i] = presetId === restId && arrived(days[i]) ? "done" : "planned";
  }
  for (const w of workouts) {
    const i = dayIndex(w.startedAt);
    const marks = w.presetId != null ? week.get(w.presetId) : undefined;
    if (marks && i >= 0 && w.status === "finished") marks[i] = "done";
  }
  return week;
};
