import * as Notifications from "expo-notifications";
import { loadTodayWeighIn, onMeasureChange } from "../db/measurements";
import { getNotificationSettings } from "../settings/notificationSettings";
import { MEASURE_CHANNEL_ID } from "./measureReminder";
import { WEIGH_IN_TYPE, weighInTimes } from "./weighInReminder";

const reschedule = async () => {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter(r => r.content.data?.type === WEIGH_IN_TYPE)
      .map(r => Notifications.cancelScheduledNotificationAsync(r.identifier))
  );
  const settings = getNotificationSettings();
  if (!settings.weighIn) return;
  if (!(await Notifications.getPermissionsAsync()).granted) return;
  const now = new Date();
  const weighed = loadTodayWeighIn(now) != null;
  for (const date of weighInTimes(now, weighed, settings.weighInTime, settings.weighInDays)) {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: "Morning weigh-in",
        body: "Before eating, as little on as you can",
        data: { type: WEIGH_IN_TYPE },
      },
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
export const rescheduleWeighInReminders = () => {
  queue = queue
    .then(reschedule)
    .catch(e => console.warn("Failed to reschedule weigh-in reminders", e));
  return queue;
};

/** A weigh-in saved, edited or deleted moves today's reminder; returns the unsubscribe */
export const watchWeighIns = () => onMeasureChange(() => void rescheduleWeighInReminders());
