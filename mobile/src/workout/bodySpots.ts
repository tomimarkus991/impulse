import { subDays } from "date-fns";
import { CAUSE_LABEL, lastedLine, type Cause } from "./bodyLog";
import { spotKey, ymd } from "./guardrails/history";
import { cap, spotLabel } from "./guardrails/pain";
import type { PainSpot } from "./setTags";

/** A pain row with its body log and workout, as loadBodyRows selects it */
export type BodyRow = {
  // The PainRow unions, so spotKey takes it without casts; the loader casts once
  date: string;
  kind: "muscle" | "joint";
  part: string;
  side: "left" | "right" | null;
  score: number;
  reason: string | null;
  setId: string | null;
  workoutExerciseId: string | null;
  logId: string | null;
  logStatus: string | null;
  logLasted: string | null;
  /** The day the log went, when it's gone */
  logGoneOn: string | null;
  cause: string | null;
  workoutId: string | null;
  workoutTitle: string | null;
};

export type BodySpot = { key: string; label: string; ongoing: boolean; last: string };
export type SpotPoint = { date: string; score: number; ongoing: boolean; off: boolean };
export type SpotLog = {
  date: string;
  score: number;
  line: string;
  sub: string | null;
  logId: string | null;
};

export const WEEKS_8 = 56;

// spotLabel's PainSpot narrows part to the known names; it handles unknown ones itself
const label = (r: BodyRow) => cap(spotLabel(r as PainSpot));

/**
 * Rows the user felt: pain from any source, and feels-off logs. Protect and a skipped
 * exercise's off are reasons to skip, not something felt (spec §1.6).
 */
export const felt = (r: BodyRow) =>
  r.reason == null || r.reason === "pain" || (r.reason === "off" && r.logId != null);

const isOff = (r: BodyRow) => r.reason === "off";
export const isOngoing = (r: BodyRow) => r.logId != null && r.logStatus === "ongoing";

const recent = (rows: BodyRow[], now: Date, { keepOngoing = false } = {}) => {
  const from = ymd(subDays(now, WEEKS_8));
  return rows.filter(r => felt(r) && (r.date >= from || (keepOngoing && isOngoing(r))));
};

/**
 * The Body section: one entry per spot, ongoing spots first, then the latest first. A log still
 * ongoing shows however long ago it started
 */
export const bodySpots = (rows: BodyRow[], now: Date): BodySpot[] => {
  const bySpot = new Map<string, BodySpot>();
  for (const r of recent(rows, now, { keepOngoing: true })) {
    const key = spotKey(r);
    const s = bySpot.get(key) ?? { key, label: label(r), ongoing: false, last: r.date };
    s.ongoing ||= isOngoing(r);
    if (r.date > s.last) s.last = r.date;
    bySpot.set(key, s);
  }
  return [...bySpot.values()].sort(
    (a, b) => Number(b.ongoing) - Number(a.ongoing) || b.last.localeCompare(a.last)
  );
};

/**
 * One point per day the spot was felt, oldest first; pain outranks a feels-off log. A log still
 * ongoing keeps its point however long ago it started
 */
export const spotPoints = (rows: BodyRow[], key: string, now: Date): SpotPoint[] => {
  const byDay = new Map<string, BodyRow[]>();
  for (const r of recent(rows, now, { keepOngoing: true })) {
    if (spotKey(r) !== key) continue;
    byDay.set(r.date, [...(byDay.get(r.date) ?? []), r]);
  }
  return [...byDay.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, day]) => {
      const pain = day.filter(r => !isOff(r));
      if (!pain.length) return { date, score: 0, ongoing: false, off: true };
      // On a tie the ongoing log's row wins, so the bar is outlined
      const top = pain.reduce((t, r) =>
        r.score > t.score || (r.score === t.score && isOngoing(r)) ? r : t
      );
      return { date, score: top.score, ongoing: isOngoing(top), off: false };
    });
};

/** The spot chart's first day: 8 weeks back, or an older ongoing log's point */
export const chartStart = (points: SpotPoint[], now: Date) => {
  const from = ymd(subDays(now, WEEKS_8));
  const first = points[0]?.date;
  return first && first < from ? first : from;
};

const logSub = (r: BodyRow) => {
  if (r.logStatus === "ongoing") return "Still there";
  return lastedLine(r.logLasted, r.date, r.logGoneOn) ?? "Gone";
};

const logLine = (r: BodyRow) => {
  if (r.logId) {
    if (isOff(r)) return "Feels off";
    return r.cause ? (CAUSE_LABEL[r.cause as Cause] ?? r.cause) : "Logged pain";
  }
  if (r.workoutId) return r.workoutTitle ? `${r.workoutTitle} workout` : "Workout";
  // Pain logged on a day before body logs existed
  return "Logged pain";
};

/** The spot page's Logs: one per body log, workout or day, newest first */
export const spotLogs = (rows: BodyRow[], key: string): SpotLog[] => {
  const byLog = new Map<string, SpotLog>();
  for (const r of rows) {
    if (!felt(r) || spotKey(r) !== key) continue;
    // A workout's sets on the spot are one log with the highest score
    const k = r.logId ?? (r.workoutId ? `w:${r.workoutId}` : `day:${r.date}`);
    const had = byLog.get(k);
    if (had) {
      had.score = Math.max(had.score, r.score);
      continue;
    }
    byLog.set(k, {
      date: r.date,
      score: r.score,
      line: logLine(r),
      sub: r.logId ? logSub(r) : null,
      logId: r.logId,
    });
  }
  return [...byLog.values()].sort((a, b) => b.date.localeCompare(a.date));
};

/** "Cracked a joint ×2 · Slept wrong ×1": each body log once; null when none has a cause */
export const causeCounts = (rows: BodyRow[], key: string): string | null => {
  const causeOf = new Map<string, string>();
  for (const r of rows) {
    if (r.logId && r.cause && felt(r) && spotKey(r) === key) causeOf.set(r.logId, r.cause);
  }
  if (!causeOf.size) return null;
  const counts = new Map<string, number>();
  for (const c of causeOf.values()) counts.set(c, (counts.get(c) ?? 0) + 1);
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([c, n]) => `${CAUSE_LABEL[c as Cause] ?? c} ×${n}`)
    .join(" · ");
};
