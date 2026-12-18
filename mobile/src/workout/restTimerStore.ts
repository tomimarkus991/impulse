import * as Notifications from "expo-notifications";
import { Storage } from "expo-sqlite/kv-store";
import { Platform } from "react-native";
import {
  cancelRestSound,
  hasNativeRestSound,
  scheduleRestSound,
} from "../../modules/workout-notification";
import { extendEndsAt, LastRest, restedSec, restStart } from "./restTimer";

export const REST_TIMER_KEY = "workout.restTimer";
/** The rest that last finished or was skipped, until the next set takes it (see takeLastRest) */
export const LAST_REST_KEY = "workout.lastRest";
export const REST_NOTIFICATION_TYPE = "rest";
// Android fixes a channel's sound and audio stream when it's created, so each change needs a new
// channel. Earlier ones played the sound themselves ("rest" the default one, "rest-countdown",
// "rest-alarm" and "rest-media" the beeps on various volumes), but phones skipped it; now the
// native alarm plays the beeps and the channel is silent
export const REST_CHANNEL_ID = "rest-quiet";
export const OLD_REST_CHANNEL_IDS = ["rest", "rest-countdown", "rest-alarm", "rest-media"];
export const REST_SOUND = "rest_countdown.wav";
// The sound's three beeps land on 2, 1 and 0 seconds left, so it starts 2 s early
const SOUND_LEAD_MS = 2000;

/** Android plays the beeps natively at the exact second; elsewhere the notification carries them. */
const syncRestSound = (endsAt: string | null) => {
  if (endsAt) scheduleRestSound(Date.parse(endsAt) - SOUND_LEAD_MS);
  else cancelRestSound();
};

export type StoredRestTimer = {
  /** Missing on timers started before it was kept */
  startedAt?: string;
  endsAt: string;
  notificationId: string | null;
  workoutExerciseId: string;
  body?: string;
  /** Full length in seconds (with any +30 s), for the bubble's countdown ring */
  totalSec?: number;
};

const listeners = new Set<() => void>();
export const subscribeRestTimer = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
const emit = () => listeners.forEach(l => l());

export const getStoredRestTimer = (): StoredRestTimer | null => {
  try {
    const raw = Storage.getItemSync(REST_TIMER_KEY);
    return raw ? (JSON.parse(raw) as StoredRestTimer) : null;
  } catch {
    return null;
  }
};

/**
 * Cancels the pending rest notification (if any) and forgets the timer, and any rest kept for the
 * next set: a cleared timer (undo, pause, end) isn't a rest.
 */
export const clearRestTimer = async () => {
  const timer = getStoredRestTimer();
  Storage.removeItemSync(REST_TIMER_KEY);
  Storage.removeItemSync(LAST_REST_KEY);
  emit();
  syncRestSound(null);
  if (timer?.notificationId) {
    await Notifications.cancelScheduledNotificationAsync(timer.notificationId).catch(() => {});
  }
};

/**
 * Skip, or the countdown reached 0: clears the timer like clearRestTimer, but keeps how long it
 * ran for the next set of its exercise (see takeLastRest).
 */
export const endRestTimer = () => {
  const timer = getStoredRestTimer();
  // Its synchronous part runs first, forgetting any older rest
  const cleared = clearRestTimer();
  const sec = timer ? restedSec(timer, new Date()) : null;
  if (timer && sec != null) {
    const rest: LastRest = {
      workoutExerciseId: timer.workoutExerciseId,
      sec,
      startedAt: timer.startedAt,
    };
    Storage.setItemSync(LAST_REST_KEY, JSON.stringify(rest));
  }
  return cleared;
};

/**
 * The rest before the set being confirmed, forgotten once read. A timer still counting down has
 * none: the set was done during it, so how long the rest was is unknown.
 */
export const takeLastRest = (now = new Date()): LastRest | null => {
  const timer = getStoredRestTimer();
  // Reached 0 without the watcher ending it yet (the app was closed): it ran all the same
  if (timer && Date.parse(timer.endsAt) <= now.getTime()) endRestTimer();
  else if (timer) {
    Storage.removeItemSync(LAST_REST_KEY);
    return null;
  }
  try {
    const raw = Storage.getItemSync(LAST_REST_KEY);
    Storage.removeItemSync(LAST_REST_KEY);
    return raw ? (JSON.parse(raw) as LastRest) : null;
  } catch {
    return null;
  }
};

const schedule = async (endsAt: string, body: string) => {
  try {
    const { granted } = await Notifications.getPermissionsAsync();
    if (!granted) return null;
    return await Notifications.scheduleNotificationAsync({
      content: {
        title: "Rest over",
        body,
        // On Android the native alarm plays the beeps (the channel is silent)
        sound: hasNativeRestSound ? false : REST_SOUND,
        data: { type: REST_NOTIFICATION_TYPE },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        // Never in the past: a rest under 2 s still shows right away
        date: new Date(Math.max(Date.parse(endsAt) - SOUND_LEAD_MS, Date.now() + 500)),
        ...(Platform.OS === "android" ? { channelId: REST_CHANNEL_ID } : {}),
      },
    });
  } catch (error) {
    console.warn("Failed to schedule rest notification", error);
    return null;
  }
};

const peekLastRest = (): LastRest | null => {
  try {
    const raw = Storage.getItemSync(LAST_REST_KEY);
    return raw ? (JSON.parse(raw) as LastRest) : null;
  } catch {
    return null;
  }
};

/**
 * Starts (or restarts) the rest countdown; `body` names what comes next. With `goOn` (the Rest
 * button) a rest running or ended since the last set goes on, so the set gets the whole rest.
 */
export const startRestTimer = async (
  seconds: number,
  workoutExerciseId: string,
  body: string,
  goOn = false
) => {
  const now = new Date();
  const startedAt = goOn ? restStart(getStoredRestTimer(), peekLastRest(), now) : now.toISOString();
  await clearRestTimer();
  const endsAt = new Date(now.getTime() + seconds * 1000).toISOString();
  Storage.setItemSync(
    REST_TIMER_KEY,
    JSON.stringify({
      startedAt,
      endsAt,
      notificationId: null,
      workoutExerciseId,
      body,
      totalSec: seconds,
    })
  );
  emit();
  syncRestSound(endsAt);
  const notificationId = await schedule(endsAt, body);
  const current = getStoredRestTimer();
  // Skipped while scheduling: don't resurrect it
  if (current?.endsAt === endsAt) {
    Storage.setItemSync(REST_TIMER_KEY, JSON.stringify({ ...current, notificationId }));
  } else if (notificationId) {
    await Notifications.cancelScheduledNotificationAsync(notificationId).catch(() => {});
  }
};

/** Adds `seconds` to the running rest; a negative number shortens it. */
export const extendRestTimer = async (seconds: number) => {
  const current = getStoredRestTimer();
  if (!current) return;
  const endsAt = extendEndsAt(current.endsAt, new Date(), seconds);
  if (current.notificationId) {
    await Notifications.cancelScheduledNotificationAsync(current.notificationId).catch(() => {});
  }
  const totalSec = current.totalSec != null ? Math.max(1, current.totalSec + seconds) : undefined;
  Storage.setItemSync(
    REST_TIMER_KEY,
    JSON.stringify({ ...current, endsAt, notificationId: null, totalSec })
  );
  emit();
  syncRestSound(endsAt);
  const notificationId = await schedule(endsAt, current.body ?? "");
  const latest = getStoredRestTimer();
  if (latest?.endsAt === endsAt) {
    Storage.setItemSync(REST_TIMER_KEY, JSON.stringify({ ...latest, notificationId }));
  } else if (notificationId) {
    // Extended again or skipped while scheduling: this notification is stale
    await Notifications.cancelScheduledNotificationAsync(notificationId).catch(() => {});
  }
};
