/**
 * The clock of an open-ended activity (a duration or distance exercise such as Climbing or Running):
 * started on its card, paused and resumed, then ended to log one set with the time. Kept as times,
 * not a counter, so it survives the app being closed.
 */

/** Times in ms since the epoch. `pausedAt` is set while paused; `pausedMs` is earlier pauses. */
export type ActivityClock = {
  workoutExerciseId: string;
  startedAt: number;
  pausedAt: number | null;
  pausedMs: number;
};

/** A duration or distance exercise has a clock instead of set rows; a timed warm-up row doesn't */
export const isActivity = (kind: string, timed = false) =>
  !timed && (kind === "duration" || kind === "distance");

export const startClock = (workoutExerciseId: string, now: number): ActivityClock => ({
  workoutExerciseId,
  startedAt: now,
  pausedAt: null,
  pausedMs: 0,
});

/** "Forgot to start?": the minutes-ago choices before At… */
export const STARTED_AGO_MIN = [10, 20, 30] as const;

/** A time picked with At…, on today's date; never later than now */
export const startAtTime = (picked: Date, now: number) => {
  const at = new Date(now);
  at.setHours(picked.getHours(), picked.getMinutes(), 0, 0);
  return Math.min(at.getTime(), now);
};

export const pauseClock = (c: ActivityClock, now: number): ActivityClock =>
  c.pausedAt != null ? c : { ...c, pausedAt: now };

export const resumeClock = (c: ActivityClock, now: number): ActivityClock =>
  c.pausedAt == null
    ? c
    : { ...c, pausedAt: null, pausedMs: c.pausedMs + Math.max(0, now - c.pausedAt) };

/** Whole seconds it has run, pauses left out; frozen while paused */
export const elapsedSec = (c: ActivityClock, now: number) => {
  const end = c.pausedAt ?? now;
  return Math.max(0, Math.floor((end - c.startedAt - c.pausedMs) / 1000));
};

/** The big clock: "0:07:05", "1:12:00" */
export const formatClock = (seconds: number) => {
  const h = Math.floor(seconds / 3600);
  const m = String(Math.floor((seconds % 3600) / 60)).padStart(2, "0");
  const s = String(seconds % 60).padStart(2, "0");
  return `${h}:${m}:${s}`;
};

/** "18:05", the start time under the clock */
export const formatStart = (ms: number) => {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

/**
 * The seconds an ended activity logs. A duration exercise is logged in whole minutes, at least 1;
 * a distance exercise keeps the exact time, since pace needs it.
 */
export const loggedSeconds = (kind: string, seconds: number) =>
  kind === "duration" ? Math.max(1, Math.round(seconds / 60)) * 60 : Math.max(1, seconds);

/** A logged duration on the done card: "45 min", "1 h", "1 h 12 min" */
export const formatDuration = (seconds: number) => {
  const min = Math.round(seconds / 60);
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
};
