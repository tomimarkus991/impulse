import { addDays, addMinutes, format, isBefore, set, startOfDay } from "date-fns";
import type { SelectEvent, SelectPreset } from "../db/types";
import type { DigestTime } from "./digest";
import { resolveEventPreset } from "../workout/planWorkout";
import type { TravelSuggestion } from "../workout/travelSuggestions";

/**
 * "Push day still waiting · try it lighter?": on a day with a planned workout that hasn't been
 * started, one notification a while after the user usually starts, offering the Lighter version.
 * On a trip day it suggests a quick bodyweight workout instead, planned workout or not.
 */

/** Without enough history, the offer itself comes at 19:00 */
export const FALLBACK_OFFER = { hour: 19, minute: 0 };
/** Starts on the weekday it takes to use that weekday's own median */
const MIN_WEEKDAY = 3;
/** Workouts it takes to use the median of all of them */
const MIN_OVERALL = 5;
/** How long after the usual start (and after the event's own start) the offer comes at the earliest */
export const OFFER_DELAY_MIN = 120;
/** The latest an offer comes, so it stays on its day */
const LATEST = { hour: 23, minute: 30 };
/** Days ahead to schedule; the app reschedules each time it opens (iOS keeps 64 at most) */
export const LIGHT_OFFER_DAYS = 7;

const minuteOfDay = (d: Date) => d.getHours() * 60 + d.getMinutes();

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
};

/**
 * When the user usually starts on `weekday` (0 = Sunday): the median start of past workouts on
 * that weekday when there are at least 3, else of all of them when there are at least 5, else
 * null (not enough history).
 */
export const usualStartTime = (starts: Date[], weekday: number) => {
  const same = starts.filter(d => d.getDay() === weekday);
  const pool = same.length >= MIN_WEEKDAY ? same : starts.length >= MIN_OVERALL ? starts : null;
  if (!pool) return null;
  const m = median(pool.map(minuteOfDay));
  return { hour: Math.floor(m / 60), minute: m % 60 };
};

/**
 * When a day's offer comes: the user's `fixed` time when set, else the usual start on its weekday
 * + 2 h (19:00 without history); not before `earliest`, and at 23:30 at the latest
 */
const offerTime = (day: Date, starts: Date[], earliest?: Date, fixed?: DigestTime | null) => {
  const usual = fixed ? null : usualStartTime(starts, day.getDay());
  const byHabit = fixed
    ? set(day, { hours: fixed.hour, minutes: fixed.minute })
    : usual
      ? addMinutes(set(day, { hours: usual.hour, minutes: usual.minute }), OFFER_DELAY_MIN)
      : set(day, { hours: FALLBACK_OFFER.hour, minutes: FALLBACK_OFFER.minute });
  const at = earliest && isBefore(byHabit, earliest) ? earliest : byHabit;
  const latest = set(day, { hours: LATEST.hour, minutes: LATEST.minute });
  return isBefore(latest, at) ? latest : at;
};

export type LightOfferPlan = {
  event: SelectEvent;
  preset: SelectPreset;
  date: Date;
  /** The day is on a trip: a quick workout is suggested instead of the Lighter version */
  trip: boolean;
};

/**
 * One offer per planned day in the next week: the day's first event with a routine and no
 * workout yet (`usedEventIds`: events with any workout, started, done or skipped), at the usual
 * start on that weekday + 2 h (19:00 without history), or at the user's `fixed` time when set, and
 * never before the event's own start + 2 h, so it can't call a later workout "still waiting". Times
 * already gone are left out.
 * Days in `trips` (yyyy-MM-dd) are marked, for a quick-workout suggestion instead. Days in
 * `busy` (yyyy-MM-dd) get no lighter offer: `planTravelOffers` suggests a quick workout there.
 */
export const planLightOffers = (
  events: SelectEvent[],
  presets: SelectPreset[],
  usedEventIds: Set<number>,
  starts: Date[],
  now: Date,
  trips: Set<string> = new Set(),
  busy: Set<string> = new Set(),
  fixed: DigestTime | null = null
): LightOfferPlan[] => {
  const from = startOfDay(now);
  const to = addDays(from, LIGHT_OFFER_DAYS);
  const byDay = new Map<string, LightOfferPlan>();
  for (const event of [...events].sort((a, b) => a.start.localeCompare(b.start))) {
    const start = new Date(event.start);
    if (isBefore(start, from) || !isBefore(start, to) || usedEventIds.has(event.id)) continue;
    const key = format(start, "yyyy-MM-dd");
    if (byDay.has(key) || busy.has(key)) continue;
    const preset = resolveEventPreset(event, presets);
    if (!preset) continue;
    const date = offerTime(startOfDay(start), starts, addMinutes(start, OFFER_DELAY_MIN), fixed);
    if (!isBefore(now, date)) continue;
    byDay.set(key, { event, preset, date, trip: trips.has(key) });
  }
  return [...byDay.values()];
};

/**
 * One quick-workout suggestion on each trip or busy day (yyyy-MM-dd in `trips`, `busy`) in the
 * next week with no workout logged yet (`loggedDays`), planned or not. A busy day that isn't also
 * a trip is marked `busy`, for its own title. A day with a lighter offer planned takes that
 * offer's time; any other day the offer's own time without an event (the user's `fixed` time, else
 * usual start + 2 h, else 19:00). Times already gone are left out.
 */
export const planTravelOffers = (
  trips: Set<string>,
  offers: LightOfferPlan[],
  loggedDays: Set<string>,
  starts: Date[],
  now: Date,
  busy: Set<string> = new Set(),
  fixed: DigestTime | null = null
): { day: string; date: Date; busy?: true }[] => {
  const offerAt = new Map(offers.map(o => [format(new Date(o.event.start), "yyyy-MM-dd"), o.date]));
  const out: { day: string; date: Date; busy?: true }[] = [];
  for (let i = 0; i < LIGHT_OFFER_DAYS; i++) {
    const day = addDays(startOfDay(now), i);
    const key = format(day, "yyyy-MM-dd");
    const trip = trips.has(key);
    if ((!trip && !busy.has(key)) || loggedDays.has(key)) continue;
    const date = offerAt.get(key) ?? offerTime(day, starts, undefined, fixed);
    if (isBefore(now, date)) out.push({ day: key, date, ...(!trip && { busy: true as const }) });
  }
  return out;
};

/** The notification's text: the workout's name, and the Lighter version one exercise a line */
/** The offer's buttons (lightOfferNotifications sets them up) */
export const START_LIGHTER = "start-lighter";
export const NOT_TODAY = "not-today";

export type LightOfferTap =
  | { kind: "none" }
  | { kind: "routine"; presetId: number }
  | { kind: "lighter"; eventId: number; presetId: number };

/**
 * What a tap on the offer does. "Start lighter" starts the workout on Lighter; a tap on the
 * notification itself only opens the routine's page, as it may be a look at the shade rather
 * than a choice to train now, and a started workout runs its clock. "Not today" does nothing.
 */
export const lightOfferTap = (
  action: string,
  data: Record<string, unknown> | undefined
): LightOfferTap => {
  if (action === NOT_TODAY || typeof data?.presetId !== "number") return { kind: "none" };
  if (action !== START_LIGHTER) return { kind: "routine", presetId: data.presetId };
  return typeof data.eventId === "number"
    ? { kind: "lighter", eventId: data.eventId, presetId: data.presetId }
    : { kind: "none" };
};

export const lightOfferContent = (title: string, lines: string[]) => ({
  title: `${title.trim() || "Workout"} still waiting · try it lighter?`,
  body: lines.length ? lines.join("\n") : "A lighter version beats skipping it.",
});

/**
 * A trip or busy day's notification: the first bodyweight preset, else a few bodyweight exercises
 */
export const travelOfferContent = (suggestions: TravelSuggestion[], busy = false) => {
  const title = busy ? "Busy day" : "Travel day";
  const [first] = suggestions;
  if (first?.kind === "preset") return { title, body: `Short on time? Try ${first.title}` };
  if (first)
    return {
      title,
      body: `Try a quick bodyweight set: ${suggestions.map(s => s.title).join(", ")}`,
    };
  return { title, body: "Short on time? A quick bodyweight set still counts." };
};
