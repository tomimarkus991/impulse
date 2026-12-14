import type { Side, SiteKey } from "./sites";

const HOUR = 3_600_000;
export const PUMP_HOURS = 24;
/** Two readings further apart than this get "check the tape spot" (a guess, unverified) */
export const READINGS_APART_CM = 1.0;

const round1 = (n: number) => Math.round(n * 10) / 10;

/** Whether the latest finished workout is recent enough to swell muscles (spec §3.3 step 2) */
export const pumpStatus = (lastFinishedAt: string | null, now: Date) => {
  if (!lastFinishedAt) return { pumped: false, hours: null };
  const hours = (now.getTime() - Date.parse(lastFinishedAt)) / HOUR;
  return { pumped: hours < PUMP_HOURS, hours };
};

/** The value a measurement row stands for: its reading, or the mean of its two */
export const measuredCm = (r: { cm: number; cm2: number | null }) =>
  r.cm2 == null ? r.cm : round1((r.cm + r.cm2) / 2);

export const readingsApart = (cm: number, cm2: number | null) => {
  if (cm2 == null) return null;
  const gap = round1(Math.abs(cm - cm2));
  return gap > READINGS_APART_CM ? gap : null;
};

export type SiteEntry = {
  at: string; site: SiteKey; side: Side; cm: number; cm2: number | null; pumped: boolean;
};

/** The latest non-pumped value and its change since the one before (null if fewer than two) */
export const changeSinceLast = (entries: SiteEntry[], site: SiteKey, side: Side) => {
  const list = entries
    .filter(e => e.site === site && e.side === side && !e.pumped)
    .sort((a, b) => a.at.localeCompare(b.at));
  if (list.length < 2) return null;
  const [prev, last] = list.slice(-2);
  return { value: measuredCm(last), change: round1(measuredCm(last) - measuredCm(prev)), since: prev.at };
};
