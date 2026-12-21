import { differenceInCalendarDays, format } from "date-fns";
import { allWarnings } from "./index";
import { fromYmd, ymd } from "./history";
import { capLapses, type Fix, type GuardrailInput, type Rule } from "./types";

/** A calendar day planned with a routine and not started yet: its date and what the routine has */
export type PlanDay = { date: string; exerciseIds: string[]; patterns: string[] };

/**
 * The first planned day a fix would land on, as yyyy-MM-dd: a skip waits for a workout with one of
 * its exercises and a cap for one with its pattern within 7 days of `since`, when it was queued
 * (isLive), the rest take the next workout. Days without exercises (rest) don't count. Null when nothing planned fits, and for a
 * deload, which is a week rather than a workout.
 */
export const fixDay = (fix: Fix, days: PlanDay[], now: Date, since: Date = now): string | null => {
  if (fix.kind === "deload") return null;
  const today = ymd(now);
  const day = days
    .filter(d => d.date >= today && d.exerciseIds.length)
    .sort((a, b) => a.date.localeCompare(b.date))
    .find(d => {
      if (fix.kind === "skip") return d.exerciseIds.some(id => fix.exerciseIds.includes(id));
      if (fix.kind === "cap")
        return d.patterns.includes(fix.pattern) && fromYmd(d.date).getTime() < capLapses(since);
      return true;
    });
  return day?.date ?? null;
};

/** "today", "tomorrow", "Tuesday" within the coming week, else "22 Dec" */
export const dayName = (date: string, now: Date) => {
  const days = differenceInCalendarDays(fromYmd(date), now);
  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  return format(fromYmd(date), days < 7 ? "EEEE" : "d MMM");
};

/** "today", "tomorrow", "on Tuesday", "on 22 Dec" */
export const onDay = (name: string) =>
  name === "today" || name === "tomorrow" ? name : `on ${name}`;

/** Rules that ask again at the start of a workout they touch (startCards) */
const ASKS_AT_START = new Set<Rule>(["volume", "pain", "rampUp", "deload", "empty"]);

/**
 * Whether the warning asks at the start of the workout planned on `date`: it must be a rule with a
 * start card and still fire then (a pain score of 6 counts for 7 days)
 */
export const asksOn = (rule: Rule, key: string, input: GuardrailInput, date: string) =>
  ASKS_AT_START.has(rule) && allWarnings({ ...input, now: fromYmd(date) }).some(w => w.key === key);

/** "Tuesday's workout", "today's workout", "the workout on 22 Dec" */
const workoutOn = (name: string) =>
  /\d/.test(name) ? `the workout on ${name}` : `${name}'s workout`;

/**
 * The line under the warning page's buttons saying the choice can wait for the workout (spec 1.3):
 * named when a planned day is known, and honest when the warning clears before that day. Null when
 * no start card would ask (dropped out has none).
 */
export const laterLine = (
  rule: Rule,
  day: { name: string; asks: boolean } | null
): string | null => {
  if (!ASKS_AT_START.has(rule)) return null;
  if (day)
    return day.asks
      ? `Or leave it and decide when you start ${workoutOn(day.name)}.`
      : `Or leave it. It clears before ${workoutOn(day.name)}, so that one won't ask.`;
  if (rule === "pain")
    return "Or leave it and decide when you start a workout with these exercises.";
  if (rule === "volume")
    return "Or leave it and decide when you start a workout with this pattern.";
  return "Or leave it and decide when you start your next workout.";
};
