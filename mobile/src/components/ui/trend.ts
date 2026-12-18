import type { Trend } from "../../workout/vsLast";

export const GREEN = "#30D158";

/** A number against last time: green better, orange a reps-for-kg trade, red worse */
export const TREND_COLOR: Record<Trend, string> = {
  better: GREEN,
  traded: "#FF9F0A",
  worse: "#FF453A",
};
export const trendStyle = (t: Trend | null | undefined) => (t ? { color: TREND_COLOR[t] } : undefined);
