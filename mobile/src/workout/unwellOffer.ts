import { addDays, differenceInCalendarDays, format } from "date-fns";
import type { SelectBodyLog } from "../db/types";
import type { Severity } from "./bodyLog";
import { fromYmd, ymd } from "./guardrails/history";
import type { LightVersion } from "./lightVersion";

export type UnwellLog = Pick<SelectBodyLog, "id" | "date" | "status" | "goneOn" | "severity">;

/** The light version offer's words and which version it suggests (first and outlined) */
export type UnwellOffer = { title: string; sub: string; offered: LightVersion[] };
/** What the offer card shows; without words it keeps its readiness title */
export type LightOffer = { title?: string; sub?: string; offered: LightVersion[] };

/** A log or a Sick day this recent offers a lighter workout */
export const UNWELL_RECENT_DAYS = 2;

const BACK = "Back to full when you feel normal.";

/** "today", "yesterday", "2 days ago", else "on 3 Dec" */
const onDay = (date: string, today: Date) => {
  const days = differenceInCalendarDays(today, fromYmd(date));
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days === 2) return "2 days ago";
  return `on ${format(fromYmd(date), "d MMM")}`;
};

/** How it felt, still felt ("You've felt a bit off since …") and over ("You felt a bit off …") */
const FELT: Record<Severity | "none", { still: string; over: string }> = {
  a_bit_off: { still: "You've felt a bit off", over: "You felt a bit off" },
  coming_down: { still: "You've felt something coming on", over: "You felt something coming on" },
  sick: { still: "You've been sick", over: "You were sick" },
  none: { still: "You've felt unwell", over: "You felt unwell" },
};

const severityOf = (log: UnwellLog): Severity | "none" =>
  log.severity === "a_bit_off" || log.severity === "coming_down" || log.severity === "sick"
    ? log.severity
    : "none";

/** Minimum first while it is still there or it was Sick; Lighter first otherwise */
const order = (minimum: boolean): LightVersion[] =>
  minimum ? ["minimum", "lighter"] : ["lighter", "minimum"];

/**
 * The offer for an Unwell log, whether or not it is due: "You felt a bit off yesterday. Go
 * easier?" over "Mostly gone, so Lighter fits. Back to full when you feel normal."
 */
export const unwellLines = (log: UnwellLog, today: Date): UnwellOffer => {
  const severity = severityOf(log);
  const ongoing = log.status === "ongoing";
  const felt = FELT[severity];
  const days = differenceInCalendarDays(today, fromYmd(log.date));
  const title = !ongoing
    ? `${felt.over} ${onDay(log.date, today)}`
    : days <= 0
      ? `${felt.still} today`
      : `${felt.still} since ${days === 1 ? "yesterday" : format(fromYmd(log.date), "d MMM")}`;
  const why = ongoing
    ? "Still feeling it, so Minimum fits."
    : severity === "sick"
      ? "Mostly gone, but you were sick, so Minimum fits."
      : "Mostly gone, so Lighter fits.";
  return {
    title: `${title}. Go easier?`,
    sub: `${why} ${BACK}`,
    offered: order(ongoing || severity === "sick"),
  };
};

const sickDayLines = (date: string, today: Date): UnwellOffer => ({
  title: `You were sick ${onDay(date, today)}. Go easier?`,
  sub: `A sick day, so Minimum fits. ${BACK}`,
  offered: order(true),
});

/**
 * Whether a log still asks for an easier workout: while it is still there, when it started in
 * the last 2 days, or as the ramp back, on the first workout after it went. `workoutDays` are the
 * days of the other workouts trained (not this one).
 */
const isDue = (log: UnwellLog, today: string, workoutDays: string[]) => {
  if (log.status === "ongoing") return true;
  const recent = ymd(addDays(fromYmd(today), -UNWELL_RECENT_DAYS));
  if (log.date >= recent) return true;
  // A log saved as gone went on the day it was logged for
  const went = log.goneOn ?? log.date;
  return !workoutDays.some(d => d >= went);
};

/**
 * The offer at the start of a workout, or null: an Unwell log still due (the ongoing one first,
 * else the newest), else a calendar day marked Sick in the last 2 days.
 */
export const unwellOffer = ({
  logs,
  sickDays,
  workoutDays,
  today,
}: {
  logs: UnwellLog[];
  /** Days with a Sick outcome on the calendar */
  sickDays: string[];
  workoutDays: string[];
  today: Date;
}): UnwellOffer | null => {
  const day = ymd(today);
  const due = logs
    .filter(l => l.date <= day && isDue(l, day, workoutDays))
    .sort(
      (a, b) =>
        Number(b.status === "ongoing") - Number(a.status === "ongoing") ||
        b.date.localeCompare(a.date)
    );
  if (due.length) return unwellLines(due[0], today);
  const recent = ymd(addDays(today, -UNWELL_RECENT_DAYS));
  const sick = sickDays
    .filter(d => d >= recent && d < day)
    .sort()
    .pop();
  return sick ? sickDayLines(sick, today) : null;
};

/**
 * One offer for both Unwell and a Wrecked or Tired readiness answer, so it shows once: Unwell's
 * words, Minimum first when either asks for it, and every version either offers.
 */
export const mergeOffers = (
  unwell: UnwellOffer | null,
  readiness: LightVersion[] | null
): LightOffer | null => {
  if (!unwell) return readiness?.length ? { offered: readiness } : null;
  if (!readiness?.length) return unwell;
  const minimum = unwell.offered[0] === "minimum" || readiness[0] === "minimum";
  const offered = order(minimum);
  // Unwell alone said Lighter; the rough answer today is why it's Minimum now
  const sub =
    offered[0] === unwell.offered[0]
      ? unwell.sub
      : `A rough day today too, so Minimum fits. ${BACK}`;
  return { title: unwell.title, sub, offered };
};

/**
 * The days an Unwell log covers on the calendar: from its start until it went (today while it is
 * still there), or only its start day when it was saved as gone.
 */
export const unwellSpan = (log: UnwellLog, today: Date) => {
  const to = log.status === "ongoing" ? ymd(today) : (log.goneOn ?? log.date);
  return { from: log.date, to: to < log.date ? log.date : to };
};

/** The yyyy-MM-dd days in [from, to] that the logs cover (unwellSpan) */
export const unwellDays = (logs: UnwellLog[], from: string, to: string, today: Date) => {
  const days = new Set<string>();
  for (const log of logs) {
    const span = unwellSpan(log, today);
    const first = span.from < from ? from : span.from;
    const last = span.to > to ? to : span.to;
    for (let d = fromYmd(first); ymd(d) <= last; d = addDays(d, 1)) days.add(ymd(d));
  }
  return days;
};

/** Whether `day` falls in any of the spans */
export const inSpans = (spans: { from: string; to: string }[], day: string) =>
  spans.some(s => s.from <= day && day <= s.to);
