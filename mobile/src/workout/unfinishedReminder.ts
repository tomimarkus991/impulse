import { eq } from "drizzle-orm";
import * as Notifications from "expo-notifications";
import { Storage } from "expo-sqlite/kv-store";
import { Platform } from "react-native";
import { db } from "../../app/_layout";
import { presetsTable } from "../db/schema";
import type { SelectWorkout } from "../db/types";
import { getActiveWorkout } from "../db/workoutSession";
import { PAUSED_REMIND_MS, pausedReminderPlan, reminderPlan, unfinishedAt } from "./unfinished";

export const UNFINISHED_KEY = "workout.unfinishedReminder";
export const UNFINISHED_NOTIFICATION_TYPE = "unfinished";
export const UNFINISHED_CHANNEL_ID = "unfinished-workout";

type StoredReminder = { workoutId: string; notificationId: string | null };

const read = (): StoredReminder | null => {
  try {
    const raw = Storage.getItemSync(UNFINISHED_KEY);
    return raw ? (JSON.parse(raw) as StoredReminder) : null;
  } catch {
    return null;
  }
};

const write = (value: StoredReminder | null) => {
  if (value) Storage.setItemSync(UNFINISHED_KEY, JSON.stringify(value));
  else Storage.removeItemSync(UNFINISHED_KEY);
};

const presetTitle = async (workout: SelectWorkout) => {
  const [preset] =
    workout.presetId != null
      ? await db
          .select({ title: presetsTable.title })
          .from(presetsTable)
          .where(eq(presetsTable.id, workout.presetId))
      : [];
  return preset?.title ?? null;
};

/** "Push is still running", six hours after the start. Null when that has passed or not allowed. */
const schedule = async (workout: SelectWorkout) => {
  const date = unfinishedAt(workout.startedAt);
  if (date.getTime() <= Date.now()) return null;
  const { granted } = await Notifications.getPermissionsAsync();
  if (!granted) return null;
  const title = await presetTitle(workout);
  return Notifications.scheduleNotificationAsync({
    content: {
      title: `${title ?? "Your workout"} is still running`,
      body: "Finish or discard it.",
      data: { type: UNFINISHED_NOTIFICATION_TYPE, workoutId: workout.id },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date,
      ...(Platform.OS === "android" ? { channelId: UNFINISHED_CHANNEL_ID } : {}),
    },
  });
};

/**
 * Matches the reminder to the active workout: schedules it for a workout that just started and
 * cancels it once the workout is finished, discarded or gone. Its id lives in the kv-store, so it
 * can be cancelled after an app restart.
 */
const sync = async () => {
  const active = await getActiveWorkout();
  const stored = read();
  const plan = reminderPlan(stored, active);
  if (plan.cancel) {
    write(null);
    if (stored?.notificationId) {
      await Notifications.cancelScheduledNotificationAsync(stored.notificationId).catch(() => {});
    }
  }
  if (plan.schedule && active) {
    const notificationId = await schedule(active).catch(error => {
      console.warn("Failed to schedule the unfinished workout notification", error);
      return null;
    });
    write({ workoutId: active.id, notificationId });
  }
};

export const PAUSED_KEY = "workout.pausedReminder";
export const PAUSED_NOTIFICATION_TYPE = "paused";

type StoredPaused = { workoutId: string; pausedAt: string; notificationId: string | null };

const readPaused = (): StoredPaused | null => {
  try {
    const raw = Storage.getItemSync(PAUSED_KEY);
    return raw ? (JSON.parse(raw) as StoredPaused) : null;
  } catch {
    return null;
  }
};

const writePaused = (value: StoredPaused | null) => {
  if (value) Storage.setItemSync(PAUSED_KEY, JSON.stringify(value));
  else Storage.removeItemSync(PAUSED_KEY);
};

/** "Push paused 2 h", two hours into the pause. Null when that has passed or not allowed. */
const schedulePaused = async (workout: SelectWorkout, pausedAt: string) => {
  const date = new Date(Date.parse(pausedAt) + PAUSED_REMIND_MS);
  if (date.getTime() <= Date.now()) return null;
  const { granted } = await Notifications.getPermissionsAsync();
  if (!granted) return null;
  const title = await presetTitle(workout);
  return Notifications.scheduleNotificationAsync({
    content: {
      title: `${title ?? "Your workout"} paused 2 h`,
      body: "Resume or finish?",
      data: { type: PAUSED_NOTIFICATION_TYPE, workoutId: workout.id },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date,
      ...(Platform.OS === "android" ? { channelId: UNFINISHED_CHANNEL_ID } : {}),
    },
  });
};

/** Matches the paused reminder to the active workout's pause, as `sync` does the 6-hour one */
const syncPaused = async () => {
  const active = await getActiveWorkout();
  const stored = readPaused();
  const plan = pausedReminderPlan(stored, active);
  if (plan.cancel) {
    writePaused(null);
    if (stored?.notificationId) {
      await Notifications.cancelScheduledNotificationAsync(stored.notificationId).catch(() => {});
    }
  }
  if (plan.schedule && active?.pausedAt) {
    const pausedAt = active.pausedAt;
    const notificationId = await schedulePaused(active, pausedAt).catch(error => {
      console.warn("Failed to schedule the paused workout notification", error);
      return null;
    });
    writePaused({ workoutId: active.id, pausedAt, notificationId });
  }
};

// Chained so a start and a finish right after it never interleave
let queue = Promise.resolve();

/** Both workout reminders: "still running" six hours in, and "paused 2 h" during a pause */
export const syncUnfinishedReminder = () => {
  queue = queue
    .then(sync)
    .then(syncPaused)
    .catch(error => {
      console.warn("Failed to sync the unfinished workout notification", error);
    });
  return queue;
};
