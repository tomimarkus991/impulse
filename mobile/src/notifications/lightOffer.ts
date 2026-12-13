import { addDays, addMinutes, format, isBefore, set, startOfDay } from "date-fns";
import type { SelectEvent, SelectPreset } from "../db/types";
import { resolveEventPreset } from "../workout/planWorkout";
import type { TravelSuggestion } from "../workout/travelSuggestions";

/**
 * "Push day still waiting · try it lighter?": on a day with a planned workout that hasn't been
 * started, one notification a while after the user usually starts, offering the Lighter version.
 * On a trip day it suggests a quick bodyweight workout instead.
 */

/** Without enough history, the offer itself comes at 14:00 */
export const FALLBACK_OFFER = { hour: 14, minute: 0 };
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
 * start on that weekday + 2 h (14:00 without history), and never before the event's own start
 * + 2 h, so it can't call a later workout "still waiting". Times already gone are left out.
 * Days in `trips` (yyyy-MM-dd) are marked, for a quick-workout suggestion instead.
 */
export const planLightOffers = (
  events: SelectEvent[],
  presets: SelectPreset[],
  usedEventIds: Set<number>,
  starts: Date[],
  now: Date,
  trips: Set<string> = new Set()
): LightOfferPlan[] => {
  const from = startOfDay(now);
  const to = addDays(from, LIGHT_OFFER_DAYS);
  const byDay = new Map<string, LightOfferPlan>();
  for (const event of [...events].sort((a, b) => a.start.localeCompare(b.start))) {
    const start = new Date(event.start);
    if (isBefore(start, from) || !isBefore(start, to) || usedEventIds.has(event.id)) continue;
    const key = format(start, "yyyy-MM-dd");
    if (byDay.has(key)) continue;
    const preset = resolveEventPreset(event, presets);
    if (!preset) continue;
    const day = startOfDay(start);
    const usual = usualStartTime(starts, day.getDay());
    const byHabit = usual
      ? addMinutes(set(day, { hours: usual.hour, minutes: usual.minute }), OFFER_DELAY_MIN)
      : set(day, { hours: FALLBACK_OFFER.hour, minutes: FALLBACK_OFFER.minute });
    const afterEvent = addMinutes(start, OFFER_DELAY_MIN);
    const at = isBefore(byHabit, afterEvent) ? afterEvent : byHabit;
    const latest = set(day, { hours: LATEST.hour, minutes: LATEST.minute });
    const date = isBefore(latest, at) ? latest : at;
    if (!isBefore(now, date)) continue;
    byDay.set(key, { event, preset, date, trip: trips.has(key) });
  }
  return [...byDay.values()];
};

/** The notification's text: the workout's name, and the Lighter version one exercise a line */
export const lightOfferContent = (title: string, lines: string[]) => ({
  title: `${title.trim() || "Workout"} still waiting · try it lighter?`,
  body: lines.length ? lines.join("\n") : "A lighter version beats skipping it.",
});

/** A trip day's notification: the first bodyweight preset, else a few bodyweight exercises */
export const travelOfferContent = (suggestions: TravelSuggestion[]) => {
  const title = "Travel day";
  const [first] = suggestions;
  if (first?.kind === "preset") return { title, body: `Short on time? Try ${first.title}` };
  if (first)
    return {
      title,
      body: `Try a quick bodyweight set: ${suggestions.map(s => s.title).join(", ")}`,
    };
  return { title, body: "Short on time? A quick bodyweight set still counts." };
};
