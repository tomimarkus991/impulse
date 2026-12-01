export const UNFINISHED_AFTER_MS = 6 * 60 * 60 * 1000;

/** Banner state for the calendar: null when nothing is active. */
export const resumeState = (workout: { status: string; startedAt: string } | null, now: Date) => {
  if (!workout || workout.status !== "active") return null;
  return { unfinished: now.getTime() - Date.parse(workout.startedAt) >= UNFINISHED_AFTER_MS };
};
