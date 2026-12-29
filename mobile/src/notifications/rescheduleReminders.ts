import { syncUnfinishedReminder } from "../workout/unfinishedReminder";
import { rescheduleBodyLogReminders } from "./bodyLogNotifications";
import { rescheduleDailyDigest } from "./dailyDigest";
import { rescheduleLightOffers } from "./lightOfferNotifications";
import { rescheduleNextWorkoutNudge } from "./nextWorkoutNudge";
import { rescheduleWeighInReminders } from "./weighInNotifications";

/**
 * Every scheduled reminder, redone from the data and settings as they are now: at launch, on return
 * to the app, and right after the first-launch Allow. Each one skips itself without permission.
 */
export const rescheduleReminders = () => {
  rescheduleDailyDigest();
  rescheduleBodyLogReminders();
  rescheduleLightOffers();
  rescheduleNextWorkoutNudge();
  rescheduleWeighInReminders();
  // Notifications may have just been allowed; retry a reminder that couldn't be set
  syncUnfinishedReminder();
};
