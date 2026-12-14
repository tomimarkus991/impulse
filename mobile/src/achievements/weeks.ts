import { addDays, addWeeks, differenceInCalendarDays, format, startOfWeek } from "date-fns";
import type { SelectPreset } from "../db/types";
import type { Outcome } from "../workout/progress/chart";
import type { ProgressExercise, ProgressSet } from "../workout/progress/types";
import { resolveEventPreset } from "../workout/planWorkout";
import { isRestPreset } from "../utils/presets";
import type { EventRow, PlannedDay } from "./types";

const monday = (d: Date) => startOfWeek(d, { weekStartsOn: 1 });
export const dayKey = (d: Date) => format(d, "yyyy-MM-dd");

/**
 * Calendar events whose preset resolves (by id, or by title for old events among presets that
 * aren't archived), each marked rest or training. Events with no preset are left out.
 */
export const plannedDays = (events: EventRow[], presets: SelectPreset[]): PlannedDay[] =>
  events.flatMap(e => {
    const preset = resolveEventPreset(e, presets);
    return preset ? [{ start: e.start, rest: isRestPreset(preset), status: e.status }] : [];
  });

/** Days covered by a sick or injured outcome, from its start to its finishedAt. */
const illDays = (illness: Outcome[]) => {
  const days = new Set<string>();
  for (const o of illness) {
    const start = new Date(o.startedAt);
    const n = o.finishedAt
      ? Math.max(differenceInCalendarDays(new Date(o.finishedAt), start), 0) + 1
      : 1;
    for (let i = 0; i < n; i++) days.add(dayKey(addDays(start, i)));
  }
  return days;
};

export type JudgedWeek = { weekStart: Date; weekEnd: Date; ok: boolean };

/**
 * Spec 3.3: ended Monday–Sunday weeks that have planned training days, oldest first. A week is
 * ok when every training day finished, or was sick or injured, or fell on a trip or busy day (`away`,
 * yyyy-MM-dd). Rest days don't count either way.
 */
export const noGapWeeks = (
  planned: PlannedDay[],
  illness: Outcome[],
  now: Date,
  trainedDays: ReadonlySet<string> = new Set(),
  away: ReadonlySet<string> = new Set()
): JudgedWeek[] => {
  const ill = illDays(illness);
  const weeks = new Map<number, boolean>();
  for (const p of planned) {
    if (p.rest) continue;
    const d = new Date(p.start);
    const start = monday(d).getTime();
    if (addWeeks(new Date(start), 1).getTime() > now.getTime()) continue;
    const excused =
      p.status === "finished" ||
      p.status === "sick" ||
      p.status === "injured" ||
      ill.has(dayKey(d)) ||
      trainedDays.has(dayKey(d)) ||
      away.has(dayKey(d));
    weeks.set(start, (weeks.get(start) ?? true) && excused);
  }
  return [...weeks.entries()]
    .sort(([a], [b]) => a - b)
    .map(([start, ok]) => ({
      weekStart: new Date(start),
      weekEnd: addWeeks(new Date(start), 1),
      ok,
    }));
};

const PUSH = ["vertical_push", "horizontal_push"];
const PULL = ["vertical_pull", "horizontal_pull"];

/**
 * Spec 3.4: every ended week from the first set's week on (empty weeks included), ok when push
 * and pull working sets are both ≥ 1 and the smaller is ≥ 80% of the larger. Log results don't count.
 */
export const balancedWeeks = (
  sets: ProgressSet[],
  exercises: Map<string, ProgressExercise>,
  now: Date
): JudgedWeek[] => {
  const counts = new Map<number, { push: number; pull: number }>();
  for (const s of sets) {
    if (s.source === "log") continue;
    const pattern = exercises.get(s.exerciseId)?.pattern ?? "";
    const side = PUSH.includes(pattern) ? "push" : PULL.includes(pattern) ? "pull" : null;
    if (!side) continue;
    const key = monday(new Date(s.startedAt)).getTime();
    const c = counts.get(key) ?? { push: 0, pull: 0 };
    c[side]++;
    counts.set(key, c);
  }
  const first = sets.find(s => s.source !== "log");
  if (!first) return [];
  const out: JudgedWeek[] = [];
  for (
    let w = monday(new Date(first.startedAt));
    addWeeks(w, 1).getTime() <= now.getTime();
    w = addWeeks(w, 1)
  ) {
    const c = counts.get(w.getTime()) ?? { push: 0, pull: 0 };
    const lo = Math.min(c.push, c.pull);
    const hi = Math.max(c.push, c.pull);
    out.push({ weekStart: w, weekEnd: addWeeks(w, 1), ok: lo >= 1 && lo >= 0.8 * hi });
  }
  return out;
};
