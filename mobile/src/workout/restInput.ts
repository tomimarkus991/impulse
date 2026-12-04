/** Rest for a newly added work exercise: three minutes. Warm-ups and runs get none. */
export const DEFAULT_REST_SEC = 180;

/** Splits stored rest seconds into minutes and seconds field texts; null → both empty. */
export const splitRest = (restSec: number | null): { min: string; sec: string } => {
  if (restSec === null) return { min: "", sec: "" };
  const total = Math.max(0, Math.round(restSec));
  return { min: String(Math.floor(total / 60)), sec: String(total % 60) };
};

const parseWhole = (text: string) => {
  const n = Number(text.trim());
  return text.trim() === "" || !Number.isFinite(n) ? null : Math.max(0, Math.floor(n));
};

/** Joins minutes and seconds field texts into rest seconds; both empty → null, seconds 0–59. */
export const joinRest = (min: string, sec: string): number | null => {
  const m = parseWhole(min);
  const s = parseWhole(sec);
  if (m === null && s === null) return null;
  return (m ?? 0) * 60 + Math.min(59, s ?? 0);
};

/** Cleans the fields after editing without filling the other one: "5" + "" stays "5" + "". */
export const tidyRest = (min: string, sec: string): { min: string; sec: string } => {
  const m = parseWhole(min);
  const s = parseWhole(sec);
  return { min: m === null ? "" : String(m), sec: s === null ? "" : String(Math.min(59, s)) };
};
