import type { LoadStyle } from "../db/types";

/**
 * Total load of a segment when it is logged. Band assistance is not subtracted.
 * Bodyweight style: bodyweight + added load (null when bodyweight is unknown).
 * External style: the held load.
 */
export const totalKg = (
  loadStyle: LoadStyle,
  bodyweightKg: number | null,
  loadKg: number | null
): number | null => {
  if (loadStyle === "external") return loadKg;
  if (bodyweightKg == null) return null;
  return bodyweightKg + (loadKg ?? 0);
};

/** New totals for a session's segments after its bodyweight is edited. */
export const recomputeTotals = (
  segments: { id: string; loadKg: number | null; loadStyle: LoadStyle }[],
  bodyweightKg: number | null
) =>
  segments
    .filter(s => s.loadStyle === "bodyweight")
    .map(s => ({ id: s.id, totalKg: totalKg("bodyweight", bodyweightKg, s.loadKg) }));
