import { parsePauses } from "./sectionTimes";

/** A pause this long or longer cools the body down: the welcome-back sheet and the split badge */
export const LONG_PAUSE_MS = 60 * 60_000;

export type PauseSpan = { start: string; end: string; ms: number };

type Paused = { pauses?: string | null; pausedMs: number };

const spans = (w: Paused): PauseSpan[] =>
  parsePauses(w.pauses).map(([start, end]) => ({
    start,
    end,
    ms: Math.max(0, Date.parse(end) - Date.parse(start)),
  }));

/**
 * The workout's pauses for the finish page. A workout from before each pause was recorded has
 * only `pausedMs`: its count is null and its list empty.
 */
export const pauseSummary = (w: Paused) => {
  const pauses = spans(w);
  return {
    count: pauses.length || (w.pausedMs > 0 ? null : 0),
    totalMs: w.pausedMs,
    pauses,
  };
};

export const longPauses = (w: Paused) => spans(w).filter(p => p.ms >= LONG_PAUSE_MS);

/** Some pause of an hour or more: started in the morning, finished in the evening */
export const isSplitSession = (w: Paused) => longPauses(w).length > 0;

/** "45 min", "1 h", "4 h 12 min" */
export const formatPause = (ms: number) => {
  const total = Math.max(1, Math.round(ms / 60_000));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
};

/**
 * The finish page's bar: trained and paused stretches in order from the start to the finish,
 * each with its length. Empty without recorded pauses.
 */
export const timeline = (w: Paused & { startedAt: string; finishedAt: string | null }) => {
  const pauses = spans(w);
  if (!pauses.length || !w.finishedAt) return [];
  const out: { kind: "trained" | "paused"; ms: number }[] = [];
  let at = Date.parse(w.startedAt);
  for (const p of pauses) {
    const start = Date.parse(p.start);
    if (start > at) out.push({ kind: "trained", ms: start - at });
    out.push({ kind: "paused", ms: p.ms });
    at = Math.max(at, Date.parse(p.end));
  }
  const end = Date.parse(w.finishedAt);
  if (end > at) out.push({ kind: "trained", ms: end - at });
  return out;
};
