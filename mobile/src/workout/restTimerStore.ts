import * as Notifications from "expo-notifications";
import { Storage } from "expo-sqlite/kv-store";

export const REST_TIMER_KEY = "workout.restTimer";
export const REST_NOTIFICATION_TYPE = "rest";

export type StoredRestTimer = {
  endsAt: string;
  notificationId: string | null;
  workoutExerciseId: string;
};

export const getStoredRestTimer = (): StoredRestTimer | null => {
  try {
    const raw = Storage.getItemSync(REST_TIMER_KEY);
    return raw ? (JSON.parse(raw) as StoredRestTimer) : null;
  } catch {
    return null;
  }
};

/** Cancels the pending rest notification (if any) and forgets the timer. */
export const clearRestTimer = async () => {
  const timer = getStoredRestTimer();
  Storage.removeItemSync(REST_TIMER_KEY);
  if (timer?.notificationId) {
    await Notifications.cancelScheduledNotificationAsync(timer.notificationId).catch(() => {});
  }
};
