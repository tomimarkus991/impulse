import type { ExerciseKind, LoadStyle } from "../db/types";
import { formatSetParts } from "./formatSet";
import { formatSeconds } from "./formatTarget";
import type { SetDraft } from "./types";

/** How far a logged set fell short of its row's target; each is 0 where it didn't. */
export type Miss = { reps: number; kg: number; seconds: number };

const sum = (s: SetDraft, key: "reps" | "seconds") =>
  s.segments.reduce((n, seg) => n + (seg[key] ?? 0), 0);
// Like compareSet: the first segment's kg is the set's load, and heavier is better
const loadOf = (s: SetDraft) => s.segments[0]?.loadKg ?? 0;
const short = (target: number, done: number) =>
  Math.max(0, Math.round((target - done) * 100) / 100);

/**
 * A logged set against what its row showed before ✓ (the planned ghost): fewer reps (both sides
 * added up), less kg, or for a timed set fewer seconds. Bands aren't compared. Null when nothing
 * fell short, and for runs and rides.
 */
export const missedTarget = (target: SetDraft, done: SetDraft, kind: ExerciseKind): Miss | null => {
  if (kind === "distance") return null;
  const miss = {
    reps: kind === "reps" ? short(sum(target, "reps"), sum(done, "reps")) : 0,
    kg: short(loadOf(target), loadOf(done)),
    // A timed set, or a reps exercise done on the timer
    seconds: short(sum(target, "seconds"), sum(done, "seconds")),
  };
  return miss.reps || miss.kg || miss.seconds ? miss : null;
};

/**
 * "Target was 12 × 6 kg · −2 kg", "… · −3 reps", "… · −3 min", "… · missed both"; null when
 * nothing was missed.
 */
export const missedTargetText = (
  target: SetDraft,
  done: SetDraft,
  kind: ExerciseKind,
  loadStyle: LoadStyle,
  bandNames: Map<string, string>
) => {
  const miss = missedTarget(target, done, kind);
  if (!miss) return null;
  const { what, load } = formatSetParts(target.segments, kind, loadStyle, bandNames);
  // A bare count reads as reps: "8 reps", not "8"
  const value = kind === "reps" && /^\d+$/.test(what) && !load ? `${what} reps` : what;
  const shown = load ? `${value} × ${load}` : value;
  const count = miss.reps
    ? `−${miss.reps} ${miss.reps === 1 ? "rep" : "reps"}`
    : miss.seconds
      ? `−${formatSeconds(miss.seconds)}`
      : null;
  const kg = miss.kg ? `−${miss.kg} kg` : null;
  return `Target was ${shown} · ${count && kg ? "missed both" : (count ?? kg)}`;
};
