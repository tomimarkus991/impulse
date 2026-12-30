import type { ExerciseKind, LoadStyle } from "../db/types";
import { formatSetParts } from "./formatSet";
import { formatSeconds } from "./formatTarget";
import type { SetDraft } from "./types";

/** How far a logged set fell short of its row's target; each is 0 where it didn't. */
export type Miss = { reps: number; kg: number; seconds: number };

const sum = (s: SetDraft, key: "reps" | "seconds") =>
  s.segments.reduce((n, seg) => n + (seg[key] ?? 0), 0);
/**
 * The target with each segment's reps (a hold's seconds) capped at the goal's top: reaching the
 * top reaches the target. A reps exercise done on the timer keeps its seconds.
 */
const capped = (target: SetDraft, kind: ExerciseKind, top: number | null): SetDraft => {
  if (top == null || (kind !== "reps" && kind !== "time")) return target;
  const key = kind === "time" ? "seconds" : "reps";
  return {
    ...target,
    segments: target.segments.map(seg => ((seg[key] ?? 0) > top ? { ...seg, [key]: top } : seg)),
  };
};
// Like compareSet: the first segment's kg is the set's load, and heavier is better
const loadOf = (s: SetDraft) => s.segments[0]?.loadKg ?? 0;
const short = (target: number, done: number) =>
  Math.max(0, Math.round((target - done) * 100) / 100);

/**
 * A logged set against what its row showed before ✓ (the planned ghost): fewer reps (both sides
 * added up), less kg, or for a timed set fewer seconds. Bands aren't compared. `top` is the goal's
 * top (goalTop): reaching it reaches the target, so a row planned past it counts as the top.
 * `bottom` is that goal's bottom: a count from it up is inside the goal, never a miss (goal 8–12,
 * last time 12, today 10 with reps left is fine); the kg still counts. Null when nothing fell
 * short, and for runs and rides.
 */
export const missedTarget = (
  target: SetDraft,
  done: SetDraft,
  kind: ExerciseKind,
  top: number | null = null,
  bottom: number | null = null
): Miss | null => {
  if (kind === "distance") return null;
  const aim = capped(target, kind, top);
  const inGoal = (key: "reps" | "seconds") =>
    bottom != null && kind === (key === "reps" ? "reps" : "time") && sum(done, key) >= bottom;
  const miss = {
    reps: kind === "reps" && !inGoal("reps") ? short(sum(aim, "reps"), sum(done, "reps")) : 0,
    kg: short(loadOf(aim), loadOf(done)),
    // A timed set, or a reps exercise done on the timer
    seconds: inGoal("seconds") ? 0 : short(sum(aim, "seconds"), sum(done, "seconds")),
  };
  return miss.reps || miss.kg || miss.seconds ? miss : null;
};

/**
 * "Target was 12 × 6 kg · −2 kg", "… · −3 reps", "… · −3 min", "… · missed both"; null when
 * nothing was missed. `top` and `bottom` as in missedTarget.
 */
export const missedTargetText = (
  target: SetDraft,
  done: SetDraft,
  kind: ExerciseKind,
  loadStyle: LoadStyle,
  bandNames: Map<string, string>,
  top: number | null = null,
  bottom: number | null = null
) => {
  const miss = missedTarget(target, done, kind, top, bottom);
  if (!miss) return null;
  const { what, load } = formatSetParts(
    capped(target, kind, top).segments,
    kind,
    loadStyle,
    bandNames
  );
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
