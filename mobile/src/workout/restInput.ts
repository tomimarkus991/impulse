/** Splits stored rest seconds into minutes and seconds field texts; null → both empty. */
export const splitRest = (
  restSec: number | null,
): { min: string; sec: string } => {
  if (restSec === null) return { min: "", sec: "" };
  const total = Math.max(0, Math.round(restSec));
  return { min: String(Math.floor(total / 60)), sec: String(total % 60) };
};

const parseWhole = (text: string) => {
  const n = Number(text.trim());
  return text.trim() === "" || !Number.isFinite(n)
    ? null
    : Math.max(0, Math.floor(n));
};

/** Joins minutes and seconds field texts into rest seconds; both empty → null, seconds 0–59. */
export const joinRest = (min: string, sec: string): number | null => {
  const m = parseWhole(min);
  const s = parseWhole(sec);
  if (m === null && s === null) return null;
  return (m ?? 0) * 60 + Math.min(59, s ?? 0);
};
