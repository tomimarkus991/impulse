import type { ExerciseKind } from "../db/types";
import { format, parseISO } from "date-fns";
import { MAX_TARGET, timeRange } from "./formatTarget";
import { defaultDraft } from "./setBlocks";
import type { SetDraft } from "./types";

/**
 * "You raised this to 20 reps in Push": each routine keeps its own target per exercise, so a change
 * in one never reaches the others. When another routine changed the same exercise's target more
 * recently, this routine's card and its workout card offer to use it too.
 */

/** The same exercise (and section) in another routine. */
export type OtherTarget = {
  presetId: number;
  presetTitle: string;
  targetMin: number | null;
  targetMax: number | null;
  targetChangedAt: string | null;
};

export type TargetHint = {
  presetTitle: string;
  targetMin: number | null;
  targetMax: number | null;
  /** The other routine's targetChangedAt; "Keep" stores it as this item's targetHintSeenAt */
  changedAt: string;
  direction: "up" | "down";
};

type Own = {
  targetMin: number | null;
  targetMax: number | null;
  targetChangedAt: string | null;
  targetHintSeenAt: string | null;
};

/** Only reps and holds compare; a run's km and a duration's minutes are planned per routine. */
const COMPARED: ExerciseKind[] = ["reps", "time"];

const top = (t: { targetMin: number | null; targetMax: number | null }) =>
  t.targetMax === MAX_TARGET ? Infinity : (t.targetMax ?? t.targetMin ?? 0);
const bottom = (t: { targetMin: number | null; targetMax: number | null }) =>
  t.targetMin ?? t.targetMax ?? 0;

/**
 * The latest change of this exercise's target in another routine, when it is newer than this
 * routine's own change and than the one "Keep" dismissed, and differs from this target. Null
 * otherwise. ISO stamps compare as text.
 */
export const targetHint = (
  kind: ExerciseKind,
  own: Own,
  others: OtherTarget[]
): TargetHint | null => {
  if (!COMPARED.includes(kind)) return null;
  const since = [own.targetChangedAt, own.targetHintSeenAt].reduce<string>(
    (a, b) => (b && b > a ? b : a),
    ""
  );
  const latest = others
    .filter(o => o.targetChangedAt && o.targetChangedAt > since)
    .filter(o => o.targetMin != null || o.targetMax != null)
    .sort((a, b) => (a.targetChangedAt! < b.targetChangedAt! ? 1 : -1))[0];
  if (!latest) return null;
  if (latest.targetMin === own.targetMin && latest.targetMax === own.targetMax) return null;
  const up = top(latest) !== top(own) ? top(latest) > top(own) : bottom(latest) > bottom(own);
  return {
    presetTitle: latest.presetTitle,
    targetMin: latest.targetMin,
    targetMax: latest.targetMax,
    changedAt: latest.targetChangedAt!,
    direction: up ? "up" : "down",
  };
};

/**
 * The planned rows with the new target on them: each full segment's reps (or a hold's seconds)
 * becomes the bottom of the range, everything else in the set stays. An empty row gets the plain
 * target set. A max target ("as many as you can") has no number, so rows stay as they are.
 */
export const retargetRows = (
  rows: (SetDraft | null)[],
  kind: ExerciseKind,
  perSide: boolean,
  targetMin: number | null,
  targetMax: number | null
): SetDraft[] => {
  const value = targetMin ?? (targetMax === MAX_TARGET ? null : targetMax);
  return rows.map(row => {
    if (!row) return defaultDraft(kind, perSide, targetMin, targetMax);
    if (value == null) return row;
    return {
      ...row,
      segments: row.segments.map(s =>
        s.kind !== "full" ? s : kind === "time" ? { ...s, seconds: value } : { ...s, reps: value }
      ),
    };
  });
};

/** The number on the buttons: "20", "12–15", "8–max", "45 s". */
export const shortTarget = (kind: ExerciseKind, min: number | null, max: number | null) => {
  if (kind === "time") return timeRange(min, max);
  if (max === MAX_TARGET) return min == null || min === max ? "max" : `${min}–max`;
  return min != null && max != null && min !== max ? `${min}–${max}` : `${min ?? max}`;
};

/** "20 reps", "12–15 reps", "45 s". */
export const targetLabel = (kind: ExerciseKind, min: number | null, max: number | null) =>
  kind === "time" ? timeRange(min, max) : `${shortTarget(kind, min, max)} reps`;

/** "You raised this to 20 reps in Push on Dec 8." (local day of the change) */
export const targetHintText = (kind: ExerciseKind, hint: TargetHint) =>
  `You ${hint.direction === "up" ? "raised" : "lowered"} this to ${targetLabel(
    kind,
    hint.targetMin,
    hint.targetMax
  )} in ${hint.presetTitle} on ${format(parseISO(hint.changedAt), "MMM d")}.`;

/** The routine editor's shorter line: "↑ 20 reps in Push since Dec 8". */
export const targetHintLine = (kind: ExerciseKind, hint: TargetHint) =>
  `${hint.direction === "up" ? "↑" : "↓"} ${targetLabel(kind, hint.targetMin, hint.targetMax)} in ${
    hint.presetTitle
  } since ${format(parseISO(hint.changedAt), "MMM d")}`;
