import { addDays, set } from "date-fns";
import * as Notifications from "expo-notifications";
import { getMeasureReminderId, setMeasureReminderId } from "../settings/measureSettings";

/** Its own type, so the digest's cancel-by-type never touches it */
export const MEASURE_TYPE = "measure";
export const MEASURE_CHANNEL_ID = "reminders";

const REMIND_HOUR = 8;

/** 08:00 local time the next day: a day after training, muscles no longer hold the pump's fluid */
export const nextMeasureTime = (now: Date) =>
  set(addDays(now, 1), { hours: REMIND_HOUR, minutes: 0, seconds: 0, milliseconds: 0 });

const hasPermission = async () => {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  return (await Notifications.requestPermissionsAsync()).granted;
};

export const cancelMeasureReminder = async () => {
  const id = getMeasureReminderId();
  if (id == null) return;
  await Notifications.cancelScheduledNotificationAsync(id).catch(() => {});
  setMeasureReminderId(null);
};

/** "Remind me tomorrow 08:00": replaces any earlier reminder. Asks for permission once. */
export const scheduleMeasureReminder = async (): Promise<"scheduled" | "denied"> => {
  if (!(await hasPermission())) return "denied";
  await cancelMeasureReminder();
  const id = await Notifications.scheduleNotificationAsync({
    content: {
      title: "Good time to measure",
      body: "No workout in the last day, so muscles measure true.",
      data: { type: MEASURE_TYPE },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: nextMeasureTime(new Date()),
      channelId: MEASURE_CHANNEL_ID,
    },
  });
  setMeasureReminderId(id);
  return "scheduled";
};
