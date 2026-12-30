import type { Section } from "../db/types";
import { SECTIONS } from "./labels";

/** A gap between sets longer than this without a pause (the phone left on a bench) counts as this */
export const GAP_CAP_MS = 20 * 60_000;

/** A pause's start and end, as stored in workout.pauses */
export type Pause = [string, string];

export type TimedSet = { section: string; completedAt: string; skipped: boolean };

export type SectionTimes = {
  /** Milliseconds per section; a section without logged sets is left out */
  sections: Partial<Record<Section, number>>;
  /** From the last logged set to the finish */
  afterMs: number;
  totalMs: number;
  /** A gap was cut down to GAP_CAP_MS */
  capped: boolean;
};

export const parsePauses = (json: string | null | undefined): Pause[] => {
  try {
    const v = JSON.parse(json ?? "[]");
    return Array.isArray(v) ? v.filter(p => Array.isArray(p) && p.length === 2) : [];
  } catch {
    return [];
  }
};

const overlap = (from: number, to: number, pauses: [number, number][]) =>
  pauses.reduce((sum, [s, e]) => sum + Math.max(0, Math.min(to, e) - Math.max(from, s)), 0);

/**
 * Time per section of a finished workout. The gap before each logged set goes to that set's
 * section (its rest plus doing it), so start to the first set goes to the first set's section.
 * Skipped sets take no time and sets logged after the finish are left out. Paused time comes out
 * of the gap it fell in; paused time without a recorded pause (workouts older than `pauses`)
 * comes out of the longest gaps. Then each gap over `cap` counts as `cap`. Null when there is no
 * finish or no logged set before it.
 */
export const sectionTimes = (
  workout: {
    startedAt: string;
    finishedAt: string | null;
    pausedMs: number;
    pauses?: string | null;
  },
  sets: TimedSet[],
  cap = GAP_CAP_MS
): SectionTimes | null => {
  if (!workout.finishedAt) return null;
  const start = Date.parse(workout.startedAt);
  const end = Date.parse(workout.finishedAt);
  const marks = sets
    .filter(s => !s.skipped && (SECTIONS as string[]).includes(s.section))
    .map(s => ({ section: s.section as Section, at: Date.parse(s.completedAt) }))
    .filter(s => s.at <= end)
    .sort((a, b) => a.at - b.at);
  if (!marks.length) return null;

  const pauses = parsePauses(workout.pauses).map(
    ([s, e]) => [Date.parse(s), Date.parse(e)] as [number, number]
  );
  const bounds = [start, ...marks.map(m => m.at), end];
  const gaps = bounds.slice(1).map((to, i) => {
    const from = Math.max(bounds[i], start);
    return Math.max(0, to - from - overlap(from, to, pauses));
  });

  // Paused time no recorded pause accounts for: take it from the longest gaps
  let unknown = workout.pausedMs - pauses.reduce((sum, [s, e]) => sum + Math.max(0, e - s), 0);
  for (const i of gaps.map((_, i) => i).sort((a, b) => gaps[b] - gaps[a])) {
    if (unknown <= 0) break;
    const take = Math.min(gaps[i], unknown);
    gaps[i] -= take;
    unknown -= take;
  }

  const capped = gaps.some(g => g > cap);
  const counted = gaps.map(g => Math.min(g, cap));
  const sections: SectionTimes["sections"] = {};
  marks.forEach((m, i) => (sections[m.section] = (sections[m.section] ?? 0) + counted[i]));
  const afterMs = counted[counted.length - 1];
  return { sections, afterMs, totalMs: counted.reduce((a, b) => a + b, 0), capped };
};

export type UsualTimes = { sections: Partial<Record<Section, number>>; totalMs: number | null };

/**
 * The average per section over `past` workouts (newest first, the last `n`), for a section
 * only when at least `min` of them had it; the total likewise.
 */
export const usualTimes = (past: SectionTimes[], n = 5, min = 2): UsualTimes => {
  const recent = past.slice(0, n);
  const avg = (xs: number[]) =>
    xs.length >= min ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
  const sections: UsualTimes["sections"] = {};
  for (const s of SECTIONS) {
    const v = avg(recent.flatMap(t => (t.sections[s] != null ? [t.sections[s]!] : [])));
    if (v != null) sections[s] = v;
  }
  return { sections, totalMs: avg(recent.map(t => t.totalMs)) };
};

/** Whole minutes, at least 1 once there is any time */
export const minutes = (ms: number) => (ms <= 0 ? 0 : Math.max(1, Math.round(ms / 60_000)));

/**
 * Whole minutes for each part that add up to the whole's `minutes`: each part's minutes rounded
 * down, then the minutes left over go to the parts with the biggest remainders. A part with any
 * time shows at least 1, taken from the biggest part. Rounding each part alone can add up to more
 * than the total (26 + 68 + 54 + 1 = 149 under a 2 h 28 min total).
 */
export const splitMinutes = (parts: number[]) => {
  const total = minutes(parts.reduce((a, b) => a + Math.max(0, b), 0));
  const exact = parts.map(p => Math.max(0, p) / 60_000);
  const out = exact.map(Math.floor);
  let left = total - out.reduce((a, b) => a + b, 0);
  const byRemainder = exact.map((_, i) => i).sort((a, b) => (exact[b] % 1) - (exact[a] % 1));
  for (const i of byRemainder) {
    if (left <= 0) break;
    out[i]++;
    left--;
  }
  parts.forEach((p, i) => {
    if (p <= 0 || out[i] > 0) return;
    out[i] = 1;
    const biggest = out.reduce((best, m, j) => (m > out[best] ? j : best), 0);
    if (out[biggest] > 1) out[biggest]--;
  });
  return out;
};

/** "45 min", "1 h 10 min", "2 h" */
export const formatDuration = (ms: number) => {
  const m = minutes(ms);
  const h = Math.floor(m / 60);
  if (!h) return `${m} min`;
  return m % 60 ? `${h} h ${m % 60} min` : `${h} h`;
};

/** How today's time compares with the usual: "up" or "down" when off by 3 min and 15% or more */
export const versusUsual = (ms: number, usual: number): "up" | "down" | null => {
  const diff = ms - usual;
  if (Math.abs(diff) < Math.max(3 * 60_000, usual * 0.15)) return null;
  return diff > 0 ? "up" : "down";
};
