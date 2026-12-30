import type { ExerciseKind } from "../db/types";
import { reached } from "./progression";
import type { SegmentDraft } from "./types";

/**
 * Reps in reserve (spec 33): after a work set, "How many more could you have done?". The answer is
 * the chip's index, 0–3, where 3 means "3 or more"; a hold uses the same index, and its seconds
 * come from the time held, so one 5 s step isn't asked of a 5 s front lever.
 */
export const RESERVE_VALUES = [0, 1, 2, 3] as const;

/** Red to green, as the effort colours run (rpe.ts): nothing left is red */
export const RESERVE_COLORS = ["#FF453A", "#FF9F0A", "#C9C93A", "#30D158"] as const;

/**
 * Work sets of reps and holds ask. Warm-ups, the Warm-up section, durations, runs and timed rows
 * (drills the guided timer plays, such as a mobility routine's stretches) never do
 */
export const asksReserve = (
  set: { warmup: boolean; skipped: boolean },
  kind: ExerciseKind,
  section: string,
  timed = false
) =>
  !timed &&
  !set.warmup &&
  !set.skipped &&
  section !== "warmup" &&
  (kind === "reps" || kind === "time");

/** A hold's step: a sixth of the time held, whole seconds, at least 1 */
export const holdStep = (heldSeconds: number) => Math.max(1, Math.round(heldSeconds / 6));

/** The time a hold set held: its weaker side for a per-side set, as the Plan reads it */
export const heldSeconds = (segments: SegmentDraft[]) => reached({ segments }, "time");

export const reserveQuestion = (kind: ExerciseKind) =>
  kind === "time" ? "How much longer could you have held?" : "How many more could you have done?";

/** One chip's text: "2", "3+", or for a hold "10 s", "15s+" */
export const reserveChip = (kind: ExerciseKind, held: number, value: number) => {
  if (kind !== "time") return value === 3 ? `${value}+` : `${value}`;
  const sec = value * holdStep(held);
  return value === 3 ? `${sec}s+` : `${sec} s`;
};

/** On a logged set: "2 left", "10 s left" */
export const reserveLabel = (kind: ExerciseKind, held: number, value: number) =>
  `${reserveChip(kind, held, value)} left`;

/**
 * The finish page's effort from the answers: 10 minus each, averaged and rounded, so 3+ counts as 7.
 * Capped at 8 unless some set had nothing left: "1 left" on every set is a hard session, not a 9,
 * and a guessed 9 would count toward "Running on empty" (guardrails/empty.ts). Null when no set
 * was answered.
 */
export const rpeFromReserve = (values: (number | null | undefined)[]) => {
  const answered = values.filter((v): v is number => v != null);
  if (!answered.length) return null;
  const average = Math.round(answered.reduce((sum, v) => sum + (10 - v), 0) / answered.length);
  return answered.includes(0) ? average : Math.min(average, 8);
};

/**
 * The effort hint's "about 2": the answers' average, rounded, with "3+" when it rounds to the top
 * chip. Null when no set was answered.
 */
export const averageReserveText = (values: (number | null | undefined)[]) => {
  const answered = values.filter((v): v is number => v != null);
  if (!answered.length) return null;
  const average = Math.round(answered.reduce((sum, v) => sum + v, 0) / answered.length);
  return average >= 3 ? "3+" : String(average);
};
