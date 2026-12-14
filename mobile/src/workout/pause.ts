import { parsePauses } from "./sectionTimes";

/** The timing fields of a workout row that pausing touches. */
export type WorkoutTiming = {
  startedAt: string;
  finishedAt: string | null;
  pausedAt: string | null;
  pausedMs: number;
};

export const isPaused = (w: Pick<WorkoutTiming, "pausedAt">) => w.pausedAt != null;

/**
 * Time actually trained: from the start to the end (the pause, the finish or now), less the time
 * spent paused before. A workout finished while paused stops at the pause.
 */
export const activeMs = (w: WorkoutTiming, now: number) => {
  const end = w.pausedAt ? Date.parse(w.pausedAt) : w.finishedAt ? Date.parse(w.finishedAt) : now;
  return Math.max(0, end - Date.parse(w.startedAt) - w.pausedMs);
};

/**
 * Where a clock that counts up from it shows the trained time: the start, moved later by the
 * time paused. Android's notification and the bubble over other apps tick from this.
 */
export const clockStartMs = (w: Pick<WorkoutTiming, "startedAt" | "pausedMs">) =>
  Date.parse(w.startedAt) + w.pausedMs;

/** How long the pause that a resume at `now` closes lasted; null when the workout isn't paused */
export const closedPauseMs = (w: Pick<WorkoutTiming, "pausedAt">, now: number) =>
  w.pausedAt ? Math.max(0, now - Date.parse(w.pausedAt)) : null;

/**
 * The row changes that resume a paused workout at `now`, recording the pause in `pauses`;
 * nothing for a running one.
 */
export const resumeChanges = (
  w: Pick<WorkoutTiming, "pausedAt" | "pausedMs"> & { pauses?: string | null },
  now: number
) =>
  w.pausedAt
    ? {
        pausedAt: null,
        pausedMs: w.pausedMs + Math.max(0, now - Date.parse(w.pausedAt)),
        pauses: JSON.stringify([
          ...parsePauses(w.pauses),
          [w.pausedAt, new Date(now).toISOString()],
        ]),
      }
    : null;
