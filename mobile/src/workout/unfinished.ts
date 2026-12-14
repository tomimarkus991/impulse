/** A workout still active this long after it started is probably forgotten. */
export const UNFINISHED_AFTER_MS = 6 * 60 * 60 * 1000;

/** When the "still running" notification fires: six hours after the start. */
export const unfinishedAt = (startedAt: string) =>
  new Date(Date.parse(startedAt) + UNFINISHED_AFTER_MS);

/** True once the workout has run for six hours (the bubble turns grey with a "!"). */
export const isUnfinished = (startedAt: string, now: Date) =>
  now.getTime() - Date.parse(startedAt) >= UNFINISHED_AFTER_MS;

type Reminder = { workoutId: string; notificationId: string | null } | null;
type Active = { id: string; startedAt: string } | null;

/**
 * What the reminder needs to match the active workout: cancel a reminder for another (or no)
 * workout, schedule one for an active workout that has none. A scheduled reminder is never
 * rescheduled, but one that couldn't be scheduled (notifications not allowed yet) is retried.
 */
export const reminderPlan = (stored: Reminder, active: Active) => ({
  cancel: !!stored && stored.workoutId !== active?.id,
  schedule: !!active && (stored?.workoutId !== active.id || stored.notificationId == null),
});

/** "Workout paused 2 h — resume or finish?" comes this long into a pause */
export const PAUSED_REMIND_MS = 2 * 60 * 60 * 1000;

type PausedReminder = { workoutId: string; pausedAt: string; notificationId: string | null } | null;
type PausedActive = { id: string; pausedAt: string | null } | null;

/**
 * What the paused reminder needs to match the active workout: cancel one for another workout or
 * an earlier pause (resumed, finished, paused again), schedule one for a pause that has none. One
 * that couldn't be scheduled (notifications not allowed yet) is retried.
 */
export const pausedReminderPlan = (stored: PausedReminder, active: PausedActive) => ({
  cancel: !!stored && (stored.workoutId !== active?.id || stored.pausedAt !== active?.pausedAt),
  schedule:
    !!active?.pausedAt &&
    (stored?.workoutId !== active.id ||
      stored.pausedAt !== active.pausedAt ||
      stored.notificationId == null),
});
