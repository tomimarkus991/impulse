import { parseISO } from "date-fns";
import { eq } from "drizzle-orm";
import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import { useEffect, useRef } from "react";
import { db } from "../../../app/_layout";
import { loadPresets } from "../../db/presets";
import { eventsTable, workoutsTable } from "../../db/schema";
import { startWorkout } from "../../db/workoutSession";
import { useEvent } from "../../hooks/EventContext";
import { lightOfferTap } from "../../notifications/lightOffer";
import { LIGHT_OFFER_TYPE, TRAVEL_OFFER_TYPE } from "../../notifications/lightOfferNotifications";
import { resolveEventPreset } from "../../workout/planWorkout";
import { ensureNoActiveWorkout } from "./useStartWorkout";

/**
 * Opens the event's workout with the Lighter version on: its workout when it has one already,
 * else a new one started on it (after asking about another active workout).
 */
const startLighter = async (eventId: number, presetId: number, onChanged: () => void) => {
  const [existing] = await db
    .select({ id: workoutsTable.id, status: workoutsTable.status })
    .from(workoutsTable)
    .where(eq(workoutsTable.eventId, eventId))
    .limit(1);
  if (existing) {
    // A done or skipped day just opens; only an active workout can still go lighter
    router.push(
      existing.status === "active"
        ? `/workout/${existing.id}?version=lighter`
        : `/workout/${existing.id}`
    );
    return;
  }
  // The event or its routine may be gone since the notification was set
  const [event] = await db.select().from(eventsTable).where(eq(eventsTable.id, eventId));
  if (!event) return;
  const presets = await loadPresets();
  const preset = presets.find(p => p.id === presetId) ?? resolveEventPreset(event, presets);
  if (!preset) return;
  if (!(await ensureNoActiveWorkout(onChanged))) return;
  const id = startWorkout({ eventId, presetId: preset.id });
  onChanged();
  router.push(`/workout/${id}?version=lighter`);
};

/**
 * Handles a tap on a light version offer, also when it launched the app: "Start lighter" opens
 * the workout on Lighter, the notification itself the routine's page, "Not today" only clears it
 * (lightOfferTap).
 */
export const LightOfferNotificationOpener = () => {
  const { reloadWorkoutStatus } = useEvent();
  // The latest callback, so the listener isn't re-added on every render
  const reload = useRef(reloadWorkoutStatus);
  reload.current = reloadWorkoutStatus;
  useEffect(() => {
    const open = (response: Notifications.NotificationResponse | null) => {
      const data = response?.notification.request.content.data;
      if (data?.type !== LIGHT_OFFER_TYPE) return;
      // Handled once: a later launch must not open it again
      Notifications.clearLastNotificationResponse();
      // An action button leaves the notification in the shade on Android
      Notifications.dismissNotificationAsync(response!.notification.request.identifier).catch(
        () => {}
      );
      const tap = lightOfferTap(response!.actionIdentifier, data);
      if (tap.kind === "routine") router.push(`/presets/${tap.presetId}`);
      if (tap.kind !== "lighter") return;
      startLighter(tap.eventId, tap.presetId, () => reload.current()).catch(e =>
        console.warn("Failed to open the light version", e)
      );
    };
    open(Notifications.getLastNotificationResponse());
    const subscription = Notifications.addNotificationResponseReceivedListener(open);
    return () => subscription.remove();
  }, []);
  return null;
};

/**
 * Handles a tap on a trip day's quick-workout suggestion, also when it launched the app: it opens
 * the suggested preset, or else the calendar on that day.
 */
export const TravelOfferNotificationOpener = ({
  onOpenDay,
}: {
  onOpenDay: (day: Date) => void;
}) => {
  // The latest callback, so the listener isn't re-added on every render
  const openDay = useRef(onOpenDay);
  openDay.current = onOpenDay;
  useEffect(() => {
    const open = (response: Notifications.NotificationResponse | null) => {
      const data = response?.notification.request.content.data;
      if (data?.type !== TRAVEL_OFFER_TYPE) return;
      // Handled once: a later launch must not open it again
      Notifications.clearLastNotificationResponse();
      if (typeof data.presetId === "number") router.push(`/presets/${data.presetId}`);
      else if (typeof data.day === "string") openDay.current(parseISO(data.day));
    };
    open(Notifications.getLastNotificationResponse());
    const subscription = Notifications.addNotificationResponseReceivedListener(open);
    return () => subscription.remove();
  }, []);
  return null;
};
