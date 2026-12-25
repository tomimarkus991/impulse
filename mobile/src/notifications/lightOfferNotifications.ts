import { addDays, format, startOfDay } from "date-fns";
import { and, eq, gte, isNotNull, lt, ne } from "drizzle-orm";
import * as Notifications from "expo-notifications";
import { db } from "../../app/_layout";
import { loadEquipment } from "../db/equipment";
import { loadBusyDays, loadTripDays } from "../db/events";
import { loadExercises } from "../db/exercises";
import { loadPresets } from "../db/presets";
import { eventsTable, templateItemsTable, workoutsTable } from "../db/schema";
import { libraryLoadStep } from "../db/seed/library";
import { loadTemplate } from "../db/templates";
import type { ExerciseKind, SelectExercise } from "../db/types";
import { loadHistory } from "../db/workoutSession";
import { getNotificationSettings } from "../settings/notificationSettings";
import { pickLastEntry } from "../workout/ghostValues";
import { inWorkoutOrder } from "../workout/guardrails/storeHelpers";
import { versionLines, versionStep } from "../workout/lightVersion";
import { travelSuggestions } from "../workout/travelSuggestions";
import type { BandInfo } from "../workout/progress/types";
import { plannedStartRows } from "../workout/startRows";
import { lastWorkSets } from "../workout/vsLast";
import {
  LIGHT_OFFER_DAYS,
  lightOfferContent,
  planLightOffers,
  planTravelOffers,
  travelOfferContent,
} from "./lightOffer";

export const LIGHT_OFFER_TYPE = "light-offer";
/** A trip day's quick-workout suggestion, sent in place of the light version offer */
export const TRAVEL_OFFER_TYPE = "travel-offer";
export const LIGHT_OFFER_CATEGORY = "light-offer";
export const LIGHT_OFFER_CHANNEL_ID = "light-offer";
export const START_LIGHTER = "start-lighter";
export const NOT_TODAY = "not-today";

/** The notification's buttons; "Not today" needs nothing from the app, so it stays closed */
export const setupLightOfferCategory = () =>
  Notifications.setNotificationCategoryAsync(LIGHT_OFFER_CATEGORY, [
    {
      identifier: START_LIGHTER,
      buttonTitle: "Start lighter",
      options: { opensAppToForeground: true },
    },
    { identifier: NOT_TODAY, buttonTitle: "Not today", options: { opensAppToForeground: false } },
  ]);

/**
 * The routine's Lighter lines as its workout would start now: the routine's rows with last
 * time's values (plannedStartRows, as the workout prefills them), then the Lighter version.
 */
const routineLines = async (
  presetId: number,
  exercises: Map<string, SelectExercise>,
  bands: Map<string, BandInfo>
) => {
  const items = inWorkoutOrder(await loadTemplate(presetId));
  const history = await loadHistory([...new Set(items.map(i => i.exerciseId))], "");
  return versionLines(
    items.flatMap(i => {
      const ex = exercises.get(i.exerciseId);
      if (!ex) return [];
      const last = lastWorkSets(pickLastEntry(history.get(i.exerciseId) ?? [], presetId));
      const { rows } = plannedStartRows(
        {
          kind: ex.kind as ExerciseKind,
          perSide: ex.perSide,
          plannedSets: i.sets,
          targetMin: i.targetMin,
          targetMax: i.targetMax,
          targetLoadKg: i.loadKg,
          targetSetLoadsKg: i.setLoadsKg,
          targetBands: i.bands,
          timed: i.timed,
        },
        last,
        bands
      );
      return [
        {
          name: ex.name,
          section: i.section,
          rows,
          loadStepKg: versionStep(ex.loadStepKg, libraryLoadStep(ex.id)),
          external: ex.loadStyle === "external",
        },
      ];
    }),
    "lighter"
  );
};

const reschedule = async () => {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter(
        r => r.content.data?.type === LIGHT_OFFER_TYPE || r.content.data?.type === TRAVEL_OFFER_TYPE
      )
      .map(r => Notifications.cancelScheduledNotificationAsync(r.identifier))
  );
  const settings = getNotificationSettings();
  if (!settings.lightOffer) return;
  if (!(await Notifications.getPermissionsAsync()).granted) return;

  const now = new Date();
  const from = startOfDay(now);
  const [events, used, finished, presets, trips, busy, withItems, logged] = await Promise.all([
    db
      .select()
      .from(eventsTable)
      .where(
        and(
          gte(eventsTable.start, from.toISOString()),
          lt(eventsTable.start, addDays(from, LIGHT_OFFER_DAYS).toISOString())
        )
      ),
    // Any workout on the event: started, done, or skipped with a reason
    db
      .select({ eventId: workoutsTable.eventId })
      .from(workoutsTable)
      .where(isNotNull(workoutsTable.eventId)),
    // Only workouts logged live have real start times
    db
      .select({ startedAt: workoutsTable.startedAt })
      .from(workoutsTable)
      .where(and(eq(workoutsTable.status, "finished"), eq(workoutsTable.source, "app"))),
    loadPresets(),
    loadTripDays(),
    loadBusyDays(),
    db.selectDistinct({ presetId: templateItemsTable.presetId }).from(templateItemsTable),
    // Any workout logged on a day of the coming week, planned or not
    db
      .select({ startedAt: workoutsTable.startedAt })
      .from(workoutsTable)
      .where(
        and(
          ne(workoutsTable.status, "cancelled"),
          gte(workoutsTable.startedAt, from.toISOString()),
          lt(workoutsTable.startedAt, addDays(from, LIGHT_OFFER_DAYS).toISOString())
        )
      ),
  ]);
  const starts = finished.map(w => new Date(w.startedAt));
  // A routine with no exercises (Rest) has nothing to offer lighter, nor a day to fill on a trip
  const hasExercises = new Set(withItems.map(r => r.presetId));
  const plans = planLightOffers(
    events,
    presets.filter(p => hasExercises.has(p.id)),
    new Set(used.map(u => u.eventId as number)),
    starts,
    now,
    trips,
    busy,
    settings.lightOfferTime
  );
  const travelDays = planTravelOffers(
    trips,
    plans,
    new Set(logged.map(w => format(new Date(w.startedAt), "yyyy-MM-dd"))),
    starts,
    now,
    busy,
    settings.lightOfferTime
  );
  if (!plans.length && !travelDays.length) return;

  const [exercises, equipment] = await Promise.all([loadExercises(), loadEquipment()]);
  const byId = new Map(exercises.map(e => [e.id, e]));
  const bands = new Map(
    equipment.map(b => [
      b.id,
      { id: b.id, name: b.name, assistKg: b.assistKg, strength: b.strength },
    ])
  );
  const lines = new Map<number, string[]>();
  for (const plan of plans) {
    // A trip day gets the travel suggestion below instead
    if (plan.trip) continue;
    if (!lines.has(plan.preset.id))
      lines.set(plan.preset.id, await routineLines(plan.preset.id, byId, bands));
    const content = lightOfferContent(
      plan.event.title || plan.preset.title,
      lines.get(plan.preset.id)!
    );
    await Notifications.scheduleNotificationAsync({
      content: {
        ...content,
        categoryIdentifier: LIGHT_OFFER_CATEGORY,
        data: { type: LIGHT_OFFER_TYPE, eventId: plan.event.id, presetId: plan.preset.id },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: plan.date,
        channelId: LIGHT_OFFER_CHANNEL_ID,
      },
    });
  }

  if (!travelDays.length) return;
  const travel = travelSuggestions(
    presets,
    await db
      .select({
        presetId: templateItemsTable.presetId,
        exerciseId: templateItemsTable.exerciseId,
      })
      .from(templateItemsTable),
    exercises
  );
  const preset = travel[0]?.kind === "preset" ? travel[0] : null;
  for (const { day, date, busy: isBusy } of travelDays)
    await Notifications.scheduleNotificationAsync({
      content: {
        ...travelOfferContent(travel, isBusy),
        data: { type: TRAVEL_OFFER_TYPE, day, ...(preset && { presetId: preset.id }) },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date,
        channelId: LIGHT_OFFER_CHANNEL_ID,
      },
    });
};

// Chain calls so overlapping reschedules never interleave cancel/schedule passes
let queue = Promise.resolve();
/** Again whenever the app opens or a planned day's workout is started, skipped or deleted */
export const rescheduleLightOffers = () => {
  queue = queue
    .then(reschedule)
    .catch(e => console.warn("Failed to reschedule light version offers", e));
  return queue;
};
