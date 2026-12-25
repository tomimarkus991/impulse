import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import { useEffect } from "react";
import { NEXT_WORKOUT_TYPE } from "../../notifications/nextWorkoutNudge";

/** Handles a tap on the "Pull is behind" nudge, also when it launched the app: opens the card. */
export const NextNudgeOpener = () => {
  useEffect(() => {
    const open = (response: Notifications.NotificationResponse | null) => {
      if (response?.notification.request.content.data?.type !== NEXT_WORKOUT_TYPE) return;
      // Handled once: a later launch must not open it again
      Notifications.clearLastNotificationResponse();
      router.navigate({ pathname: "/progress", params: { focus: "next" } });
    };
    open(Notifications.getLastNotificationResponse());
    const subscription = Notifications.addNotificationResponseReceivedListener(open);
    return () => subscription.remove();
  }, []);
  return null;
};
