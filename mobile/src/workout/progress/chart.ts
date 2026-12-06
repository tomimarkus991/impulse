import { differenceInCalendarDays } from "date-fns";
import { setValues } from "./assist";
import type { BandInfo, ProgressExercise, ProgressSet } from "./types";

export type Metric = "load" | "reps" | "time" | "band" | "volume";
export const METRIC_LABEL: Record<Metric, string> = {
  load: "Added load", reps: "Reps", time: "Time", band: "Band", volume: "Volume",
};

/** The metrics that fit the exercise (spec 1.2), in toggle order. */
export const metricsFor = (exercise: ProgressExercise, sets: ProgressSet[]): Metric[] => {
  const segs = sets.flatMap(s => s.segments);
  const out: Metric[] = [];
  if (exercise.loadStyle === "external" || segs.some(g => (g.loadKg ?? 0) > 0)) out.push("load");
  if (exercise.kind === "reps") out.push("reps");
  if (exercise.kind === "time") out.push("time");
  if (segs.some(g => g.bands.length > 0)) out.push("band");
  out.push("volume");
  return out;
};

export type Point = { at: string; workoutId: string; value: number; pr: boolean; flag: boolean };

/**
 * One point per session: the best set for the metric. Band points are the negative assistance, so
 * a lighter band is higher. `prSetIds` marks yellow dots; `flagWorkoutIds` (firsts and log results)
 * marks purple flags. Volume is drawn from exerciseWeeks instead.
 */
export const sessionPoints = (
  sets: ProgressSet[],
  metric: Exclude<Metric, "volume">,
  bands: Map<string, BandInfo>,
  prSetIds: Set<string>,
  flagWorkoutIds: Set<string>
): Point[] => {
  const byWorkout = new Map<string, ProgressSet[]>();
  for (const s of sets) byWorkout.set(s.workoutId, [...(byWorkout.get(s.workoutId) ?? []), s]);
  const points: Point[] = [];
  for (const [workoutId, group] of byWorkout) {
    const values = group.map(s => {
      const v = setValues(s.segments, bands);
      if (metric === "load") return v.kg;
      if (metric === "reps") return v.anyReps;
      if (metric === "time") return v.anySeconds;
      return v.assist == null ? null : -v.assist;
    });
    const real = values.filter((x): x is number => x != null);
    if (!real.length) continue;
    points.push({
      at: group[0].startedAt,
      workoutId,
      value: Math.max(...real),
      pr: group.some(s => prSetIds.has(s.setId)),
      flag: flagWorkoutIds.has(workoutId) || group[0].source === "log",
    });
  }
  return points.sort((a, b) => a.at.localeCompare(b.at));
};

export type Outcome = { startedAt: string; status: "sick" | "injured" };

/** The first day of each run of sick or injured days; a gap of more than a day starts a new run. */
export const illnessStarts = (outcomes: Outcome[]) => {
  const sorted = [...outcomes].sort((a, b) => a.startedAt.localeCompare(b.startedAt));
  const starts: { at: string; status: Outcome["status"] }[] = [];
  sorted.forEach((o, i) => {
    const prev = sorted[i - 1];
    const continues =
      prev &&
      prev.status === o.status &&
      differenceInCalendarDays(new Date(o.startedAt), new Date(prev.startedAt)) <= 1;
    if (!continues) starts.push({ at: o.startedAt, status: o.status });
  });
  return starts;
};

/** Sessions for the history list, newest first, with each one's sets in order. */
export const historySessions = (sets: ProgressSet[]) => {
  const byWorkout = new Map<string, ProgressSet[]>();
  for (const s of sets) byWorkout.set(s.workoutId, [...(byWorkout.get(s.workoutId) ?? []), s]);
  return [...byWorkout.entries()]
    .map(([workoutId, group]) => ({
      workoutId,
      startedAt: group[0].startedAt,
      source: group[0].source,
      sets: group.map(s => s.segments),
    }))
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
};
