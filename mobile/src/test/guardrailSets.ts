import type { ProgressSet } from "../workout/progress/types";

let n = 0;
/** A working set of workout `workoutId` at local noon of the day */
export const set = (
  workoutId: string,
  exerciseId: string,
  y: number,
  m: number,
  d: number,
  extra: Partial<ProgressSet> = {}
): ProgressSet => ({
  setId: `s${++n}`,
  workoutId,
  exerciseId,
  startedAt: new Date(y, m - 1, d, 12).toISOString(),
  source: "app",
  segments: [],
  ...extra,
});
