import type { LoadStyle } from "../../db/types";
import type { SegmentDraft } from "../types";
import { bandAssist } from "./assist";
import type { BandInfo, ProgressSet } from "./types";

/**
 * The strength score: an estimated one-rep max in kg, (kg moved) × (1 + reps / 30) (Epley). Kg
 * moved is bodyweight + added kg − band help for a bodyweight exercise, the held kg for a weighted
 * one. One number that goes up with more reps, more kg or less band, so a heavier set with fewer
 * reps no longer reads as a drop.
 */
const segmentScore = (
  s: SegmentDraft,
  loadStyle: LoadStyle,
  bodyweightKg: number | null,
  bands: Map<string, BandInfo>
): number | null => {
  if (s.kind !== "full" || (s.reps ?? 0) < 1) return null;
  // A band without a kg rating counts as hundredths in bandAssist: too small to matter here
  const assist = bandAssist(s.bands, bands) ?? 0;
  const help = assist >= 1 ? assist : 0;
  const moved =
    loadStyle === "external"
      ? (s.loadKg ?? 0)
      : bodyweightKg == null
        ? null
        : bodyweightKg + (s.loadKg ?? 0) - help;
  if (moved == null || moved <= 0) return null;
  return moved * (1 + s.reps! / 30);
};

const best = (xs: (number | null)[]) => {
  const n = xs.filter((x): x is number => x != null);
  return n.length ? Math.max(...n) : null;
};

/** A set's score: its best segment's; a per-side set counts its weaker side. */
export const setScore = (
  set: Pick<ProgressSet, "segments" | "bodyweightKg">,
  loadStyle: LoadStyle,
  bands: Map<string, BandInfo>
): number | null => {
  const bw = set.bodyweightKg ?? null;
  const score = (segs: SegmentDraft[]) => best(segs.map(s => segmentScore(s, loadStyle, bw, bands)));
  const full = set.segments.filter(s => s.kind === "full");
  if (!full.some(s => s.side !== "both")) return score(full);
  const left = score(full.filter(s => s.side !== "right"));
  const right = score(full.filter(s => s.side !== "left"));
  return left == null || right == null ? null : Math.min(left, right);
};

/**
 * Each set with the bodyweight it was done at: its workout's, else the last one weighed before it.
 * Sets before the first weigh-in stay without one. `sets` must be oldest first.
 */
export const fillBodyweight = (sets: ProgressSet[]): ProgressSet[] => {
  let last: number | null = null;
  return sets.map(s => {
    if (s.bodyweightKg != null) last = s.bodyweightKg;
    return s.bodyweightKg != null || last == null ? s : { ...s, bodyweightKg: last };
  });
};
