import { and, gte, lt } from "drizzle-orm";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { db } from "../../app/_layout";
import { eventsTable } from "../db/schema";
import { getNotificationSettings } from "../settings/notificationSettings";
import {
  OLD_REST_CHANNEL_IDS,
  REST_CHANNEL_ID,
  REST_NOTIFICATION_TYPE,
} from "../workout/restTimerStore";
import { UNFINISHED_CHANNEL_ID } from "../workout/unfinishedReminder";
import { BODY_LOG_CHANNEL_ID, setupBodyLogCategory } from "./bodyLogNotifications";
import { LIGHT_OFFER_CHANNEL_ID, setupLightOfferCategory } from "./lightOfferNotifications";
import { MEASURE_CHANNEL_ID } from "./measureReminder";
import { buildDigests, getDigestWindow } from "./digest";

const ANDROID_CHANNEL_ID = "daily-digest";
const DIGEST_DATA_TYPE = "daily-digest";

/**
 * At launch: the notification handler, Android's channels and the reminders' buttons. It never asks
 * for permission (the first-launch Allow button and Settings do, with askNotifications); it returns
 * whether notifications are allowed.
 */
export const setupNotifications = async () => {
  Notifications.setNotificationHandler({
    // In the app the rest bar beeps instead, so rest notifications stay hidden and silent
    handleNotification: async notification => {
      const isRest = notification.request.content.data?.type === REST_NOTIFICATION_TYPE;
      return {
        shouldShowBanner: !isRest,
        shouldShowList: !isRest,
        shouldPlaySound: !isRest,
        shouldSetBadge: false,
      };
    },
  });

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
      name: "Daily summary",
      importance: Notifications.AndroidImportance.DEFAULT,
    });
    // Sound and stream can't change after creation, so older rest channels are replaced
    for (const id of OLD_REST_CHANNEL_IDS) {
      await Notifications.deleteNotificationChannelAsync(id).catch(() => {});
    }
    await Notifications.setNotificationChannelAsync(REST_CHANNEL_ID, {
      name: "Rest timer",
      importance: Notifications.AndroidImportance.HIGH,
      // Silent: the native rest alarm plays the beeps on the media volume at the exact second
      sound: null,
      vibrationPattern: [0, 400, 200, 400],
    });
    await Notifications.setNotificationChannelAsync(UNFINISHED_CHANNEL_ID, {
      name: "Unfinished workout",
      importance: Notifications.AndroidImportance.DEFAULT,
    });
    await Notifications.setNotificationChannelAsync(BODY_LOG_CHANNEL_ID, {
      name: "Pain check-ins",
      importance: Notifications.AndroidImportance.DEFAULT,
    });
    await Notifications.setNotificationChannelAsync(LIGHT_OFFER_CHANNEL_ID, {
      name: "Light version offers",
      importance: Notifications.AndroidImportance.DEFAULT,
    });
    await Notifications.setNotificationChannelAsync(MEASURE_CHANNEL_ID, {
      name: "Reminders",
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  // A failed category only loses the reminder's buttons
  await setupBodyLogCategory().catch(e => console.warn("Failed to set body log buttons", e));
  await setupLightOfferCategory().catch(e => console.warn("Failed to set light offer buttons", e));

  return (await Notifications.getPermissionsAsync()).granted;
};

/**
 * Brings up the system's permission prompt when it still can (Android shows it only once asked):
 * the first-launch Allow button and the Settings switches. True when notifications are allowed.
 */
export const askNotifications = async () => {
  const permissions = await Notifications.getPermissionsAsync();
  if (permissions.granted || !permissions.canAskAgain) return permissions.granted;
  return (await Notifications.requestPermissionsAsync()).granted;
};

const cancelDigests = async () => {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();

  await Promise.all(
    scheduled
      .filter(request => request.content.data?.type === DIGEST_DATA_TYPE)
      .map(request => Notifications.cancelScheduledNotificationAsync(request.identifier))
  );
};

const reschedule = async () => {
  await cancelDigests();

  const settings = getNotificationSettings();
  if (!settings.enabled) return;

  const { granted } = await Notifications.getPermissionsAsync();
  if (!granted) return;

  const now = new Date();
  const { from, to } = getDigestWindow(now);

  // Multi-day events that began before today still cover it
  const events = await db
    .select()
    .from(eventsTable)
    .where(and(gte(eventsTable.end, from.toISOString()), lt(eventsTable.start, to.toISOString())));

  for (const digest of buildDigests(events, now, settings)) {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: "Today",
        body: digest.body,
        data: { type: DIGEST_DATA_TYPE },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: digest.date,
        channelId: ANDROID_CHANNEL_ID,
      },
    });
  }
};

/** Shows a notification in a few seconds so the user can check how it looks and that it arrives. */
export const sendTestNotification = () =>
  Notifications.scheduleNotificationAsync({
    content: { title: "Today", body: "Push, Pull" },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: 3,
      channelId: ANDROID_CHANNEL_ID,
    },
  });

// Chain calls so overlapping reschedules never interleave cancel/schedule passes
let queue = Promise.resolve();

export const rescheduleDailyDigest = () => {
  queue = queue.then(reschedule).catch(error => {
    console.warn("Failed to reschedule daily digest", error);
  });

  return queue;
};
