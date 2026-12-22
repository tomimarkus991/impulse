import type { LoadStyle } from "../../db/types";
import type { SegmentDraft } from "../types";
import { bandAssist } from "./assist";
import type { BandInfo, ProgressExercise, ProgressSet } from "./types";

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
 * A set's estimated one-rep max as the user loads it: the total for a weighted exercise, the added
 * kg for a bodyweight one (the score minus that set's bodyweight; below zero means band help). So
 * Pull-up +20 kg × 5 at 78 kg reads +36, not 114, and a bodyweight change barely moves it.
 */
export const setOneRm = (
  set: Pick<ProgressSet, "segments" | "bodyweightKg">,
  loadStyle: LoadStyle,
  bands: Map<string, BandInfo>
): number | null => {
  const score = setScore(set, loadStyle, bands);
  if (score == null) return null;
  return loadStyle === "external" ? score : score - set.bodyweightKg!;
};

/**
 * Each rep exercise's best setOneRm ever, for the record cards. `sets` need their bodyweight
 * filled in (fillBodyweight). Exercises without an estimate have no entry.
 */
export const bestOneRms = (
  sets: ProgressSet[],
  exercises: Map<string, ProgressExercise>,
  bands: Map<string, BandInfo>
): Map<string, number> => {
  const out = new Map<string, number>();
  for (const s of sets) {
    const ex = exercises.get(s.exerciseId);
    // With settings a notch or a height carries the progress, which no kg estimate holds
    if (!ex || ex.kind !== "reps" || ex.settings?.length) continue;
    const v = setOneRm(s, ex.loadStyle, bands);
    if (v == null) continue;
    const prev = out.get(s.exerciseId);
    if (prev == null || v > prev) out.set(s.exerciseId, v);
  }
  return out;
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
