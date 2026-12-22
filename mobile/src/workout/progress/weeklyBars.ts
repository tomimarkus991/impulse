import { startOfWeek } from "date-fns";
import type { Metric } from "./chart";

export type WeekBar = { weekStart: string; value: number };

/**
 * One bar per Monday week that has a session, oldest first: the week's best value for the
 * metric. Volume points are each session's set count, so a week adds them up instead. A week
 * without a session gets no bar, so a gap reads as time off rather than as a zero.
 */
export const weeklyBest = (points: { at: string; value: number }[], metric: Metric): WeekBar[] => {
  const weeks = new Map<string, number>();
  for (const p of points) {
    const key = startOfWeek(new Date(p.at), { weekStartsOn: 1 }).toISOString();
    const had = weeks.get(key);
    // Band values are the negative help, so the highest is still the best
    const next =
      had == null ? p.value : metric === "volume" ? had + p.value : Math.max(had, p.value);
    weeks.set(key, next);
  }
  return [...weeks.entries()]
    .map(([weekStart, value]) => ({ weekStart, value }))
    .sort((a, b) => a.weekStart.localeCompare(b.weekStart));
};

export type ChangeTone = "up" | "same" | "down";

/** Green for better, grey for the same and orange (not red) for down, as a dip is normal */
export const CHANGE_COLOR: Record<ChangeTone, string> = {
  up: "#30D158",
  same: "#a1a1a6",
  down: "#FF9F0A",
};

/**
 * A session's change against the one before: "+2", "±0", "−2.5 kg". Rounded to one decimal
 * first, so float noise from added-up kg reads as the same. Null with nothing to compare against.
 */
export const changeOf = (
  delta: number | null,
  unit: string,
  /** Show the opposite sign (a lower-is-harder number), keeping the tone */
  flip = false
): { text: string; tone: ChangeTone } | null => {
  if (delta == null) return null;
  const d = Math.round(delta * 10) / 10;
  if (d === 0) return { text: "±0", tone: "same" };
  const shown = flip ? -d : d;
  const text = shown > 0 ? `+${shown}${unit}` : `−${Math.abs(shown)}${unit}`;
  return { text, tone: d > 0 ? "up" : "down" };
};
