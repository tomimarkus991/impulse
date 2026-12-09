import * as Notifications from "expo-notifications";
import { useEffect, useRef } from "react";
import { loadOngoing } from "../db/bodyLog";
import { getNotificationSettings } from "../settings/notificationSettings";
import { buildBodyLogReminders } from "./bodyLogReminders";

export const BODY_LOG_TYPE = "body-log-reminder";
export const BODY_LOG_CATEGORY = "body-log";
export const BODY_LOG_CHANNEL_ID = "body-log";

/** The notification's buttons; "Still there" needs nothing from the app, so it stays closed */
export const setupBodyLogCategory = () =>
  Notifications.setNotificationCategoryAsync(BODY_LOG_CATEGORY, [
    { identifier: "gone", buttonTitle: "It's gone", options: { opensAppToForeground: true } },
    { identifier: "still", buttonTitle: "Still there", options: { opensAppToForeground: false } },
  ]);

const reschedule = async () => {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter(r => r.content.data?.type === BODY_LOG_TYPE)
      .map(r => Notifications.cancelScheduledNotificationAsync(r.identifier))
  );
  const settings = getNotificationSettings();
  if (!settings.enabled) return;
  if (!(await Notifications.getPermissionsAsync()).granted) return;
  // At the digest hour (10:00 unless the user moved it), so the app's notifications come together
  for (const r of buildBodyLogReminders(await loadOngoing(), new Date(), settings)) {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: r.title,
        body: r.body,
        categoryIdentifier: BODY_LOG_CATEGORY,
        data: { type: BODY_LOG_TYPE, logId: r.logId },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: r.date,
        channelId: BODY_LOG_CHANNEL_ID,
      },
    });
  }
};

// Chain calls so overlapping reschedules never interleave cancel/schedule passes
let queue = Promise.resolve();
export const rescheduleBodyLogReminders = () => {
  queue = queue
    .then(reschedule)
    .catch(e => console.warn("Failed to reschedule body log reminders", e));
  return queue;
};

/**
 * Handles a tap on a body log reminder, also when it launched the app: "It's gone" closes the
 * log, a plain tap opens today's sheet, "Still there" needs nothing.
 */
export const BodyLogNotificationOpener = ({
  onGone,
  onOpenDay,
}: {
  onGone: (logId: string) => void;
  onOpenDay: () => void;
}) => {
  // The latest callbacks, so the listener isn't re-added on every render
  const handlers = useRef({ onGone, onOpenDay });
  handlers.current = { onGone, onOpenDay };
  useEffect(() => {
    const open = (response: Notifications.NotificationResponse | null) => {
      const data = response?.notification.request.content.data;
      if (data?.type !== BODY_LOG_TYPE) return;
      // Handled once: a later launch must not open it again
      Notifications.clearLastNotificationResponse();
      const action = response!.actionIdentifier;
      if (action === "gone" || action === "still") {
        if (action === "gone" && typeof data.logId === "string")
          handlers.current.onGone(data.logId);
        // An action button leaves the notification in the shade on Android
        Notifications.dismissNotificationAsync(response!.notification.request.identifier).catch(
          () => {}
        );
        return;
      }
      handlers.current.onOpenDay();
    };
    open(Notifications.getLastNotificationResponse());
    const subscription = Notifications.addNotificationResponseReceivedListener(open);
    return () => subscription.remove();
  }, []);
  return null;
};
