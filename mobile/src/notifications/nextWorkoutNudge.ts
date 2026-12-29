import { addDays, set, startOfDay } from "date-fns";
import * as Notifications from "expo-notifications";
import { loadNextNudge } from "../db/nextWorkout";
import { getNotificationSettings } from "../settings/notificationSettings";
import { getTrainingGoal } from "../settings/trainingGoal";
import { getLevel } from "../settings/profile";
import { nudgeContent } from "../workout/progress/nextWorkout";
import { modesOf } from "../workout/progress/patternModes";
import { MEASURE_CHANNEL_ID } from "./measureReminder";

/** Its own type, so the digest's cancel-by-type never touches it */
export const NEXT_WORKOUT_TYPE = "next-workout";

/**
 * "Pull is behind" at its own time (10:00 by default), today if that's still to come and tomorrow, on a
 * day with nothing planned. Worked out from the history as it is now, so it's redone whenever the
 * app opens, a workout starts or ends, or the calendar changes.
 */
const reschedule = async () => {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter(r => r.content.data?.type === NEXT_WORKOUT_TYPE)
      .map(r => Notifications.cancelScheduledNotificationAsync(r.identifier))
  );
  const settings = getNotificationSettings();
  if (!settings.nextWorkout) return;
  if (!(await Notifications.getPermissionsAsync()).granted) return;

  const now = new Date();
  const modes = modesOf(getTrainingGoal());
  const level = getLevel();
  for (const days of [0, 1]) {
    const date = set(addDays(startOfDay(now), days), {
      hours: settings.nextWorkoutTime.hour,
      minutes: settings.nextWorkoutTime.minute,
    });
    if (date <= now) continue;
    const w = await loadNextNudge(date, modes, level);
    if (!w) continue;
    await Notifications.scheduleNotificationAsync({
      content: { ...nudgeContent(w), data: { type: NEXT_WORKOUT_TYPE } },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date,
        channelId: MEASURE_CHANNEL_ID,
      },
    });
  }
};

// Chain calls so overlapping reschedules never interleave cancel/schedule passes
let queue = Promise.resolve();
export const rescheduleNextWorkoutNudge = () => {
  queue = queue
    .then(reschedule)
    .catch(e => console.warn("Failed to reschedule the next workout nudge", e));
  return queue;
};
