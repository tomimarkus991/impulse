/**
 * "Add warm-up" in an exercise's ⋯ menu: warm-up sets the user adjusts by hand, as the exercise
 * itself (fewer reps, less kg, more band help, in any mix) or as an easier step of its ladder. The
 * sets are saved as the exercise's warm-up plan, like ＋ on the warm-up box.
 */
import type { BandUse } from "../db/types";
import { defaultSegments } from "./planWorkout";
import type { SegmentDraft, SetDraft } from "./types";
import { onStep, warmupSets, type WarmupInput } from "./warmup";

/** Done as the exercise itself, or as an easier step of its ladder */
export type WarmupMode = "same" | "step";

export const WARMUP_MODE_LABELS: Record<WarmupMode, string> = {
  same: "This exercise",
  step: "Easier step",
};

export type AddWarmupContext = {
  input: WarmupInput;
  kind: "reps" | "time";
  perSide: boolean;
  /** The routine's lowest target, used when there is no working set to start from */
  targetMin: number | null;
};

const roundSeconds = (s: number) => Math.max(5, Math.round(s / 5) * 5);

const timed = (c: AddWarmupContext) => c.kind === "time";

/** Today's working amount: the first set's reps or seconds, else the target, else 8 reps / 30 s */
const workingAmount = (c: AddWarmupContext) => {
  const seg = c.input.first?.segments[0];
  const own = timed(c) ? seg?.seconds : seg?.reps;
  return own ?? c.targetMin ?? (timed(c) ? 30 : 8);
};

/** One warm-up set shaped like the working set (its sides and load), doing `amount` */
const like = (c: AddWarmupContext, amount: number, over: Partial<SegmentDraft> = {}): SetDraft => ({
  warmup: true,
  segments: (c.input.first?.segments ?? defaultSegments(c.perSide)).map(s => ({
    ...s,
    reps: timed(c) ? null : amount,
    seconds: timed(c) ? amount : null,
    ...over,
  })),
});

/**
 * The sets the sheet opens with; the user can change them before adding. The exercise itself: the
 * warm-up rules' sets (a kg ramp, more band help), else half the reps at the working load. An
 * easier step: 8 then 5 reps, or holds of about 60 % and 40 %.
 */
export const warmupDefaults = (
  mode: WarmupMode,
  c: AddWarmupContext,
  step?: { id: string; perSide: boolean }
): SetDraft[] => {
  const amount = workingAmount(c);
  if (mode === "step") {
    if (!step) return [];
    const amounts = timed(c) ? [0.6, 0.4].map(p => roundSeconds(p * amount)) : [8, 5];
    return amounts.map(n => onStep(like(c, n, { loadKg: null, bands: [] }), step));
  }
  const rules = warmupSets(c.input);
  if (rules.length) return rules;
  return [like(c, timed(c) ? roundSeconds(amount / 2) : Math.max(1, Math.ceil(amount / 2)))];
};

const eachSegment = (set: SetDraft, change: (s: SegmentDraft) => SegmentDraft): SetDraft => ({
  ...set,
  segments: set.segments.map(change),
});

/** − or + on a set's reps (by 1, at least 1) or seconds (by 5, at least 5), on every side */
export const bumpAmount = (set: SetDraft, dir: 1 | -1): SetDraft =>
  eachSegment(set, s =>
    s.seconds != null
      ? { ...s, seconds: Math.max(5, s.seconds + 5 * dir) }
      : { ...s, reps: Math.max(1, (s.reps ?? 0) + dir) }
  );

/** The set's load (kg and bands) as picked in the load panel, on every side */
export const withLoad = (
  set: SetDraft,
  load: { loadKg: number | null; bands: BandUse[] }
): SetDraft => eachSegment(set, s => ({ ...s, loadKg: load.loadKg, bands: load.bands }));
