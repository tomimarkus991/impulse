/**
 * "Add warm-up" in an exercise's ⋯ menu: warm-up sets the user picks by hand, as the same exercise
 * made easier (fewer reps, less weight, a band) or as an easier step of its ladder. The sets are
 * saved as the exercise's warm-up plan, like ＋ on the warm-up box.
 */
import { defaultSegments } from "./planWorkout";
import type { SegmentDraft, SetDraft } from "./types";
import { onStep, warmupSets, type WarmupInput } from "./warmup";

export type WarmupWay = "reps" | "weight" | "band" | "step";

export const WARMUP_WAY_LABELS: Record<WarmupWay, string> = {
  reps: "Fewer reps",
  weight: "Less weight",
  band: "A band",
  step: "Easier step",
};

export type AddWarmupContext = {
  input: WarmupInput;
  kind: "reps" | "time";
  perSide: boolean;
  /** The routine's lowest target, used when there is no working set to start from */
  targetMin: number | null;
};

const round = (kg: number) => Math.round(kg / 2.5) * 2.5;
const roundSeconds = (s: number) => Math.max(5, Math.round(s / 5) * 5);
const loadOf = (c: AddWarmupContext) => c.input.first?.segments[0]?.loadKg ?? 0;

/**
 * The ways that fit: fewer reps always; less weight when the working set has kg; a band for a
 * bodyweight exercise with no kg when the user has bands; an easier step when there is one.
 */
export const warmupWays = (c: AddWarmupContext, hasSteps: boolean): WarmupWay[] => {
  const kg = loadOf(c) > 0;
  return [
    "reps" as const,
    ...(kg ? (["weight"] as const) : []),
    ...(!kg && c.input.loadStyle === "bodyweight" && c.input.bands.length
      ? (["band"] as const)
      : []),
    ...(hasSteps ? (["step"] as const) : []),
  ];
};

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

/** The sets a way starts with; the user can change them before adding */
export const warmupDefaults = (
  way: WarmupWay,
  c: AddWarmupContext,
  step?: { id: string; perSide: boolean }
): SetDraft[] => {
  const amount = workingAmount(c);
  const half = timed(c) ? roundSeconds(amount / 2) : Math.max(1, Math.ceil(amount / 2));
  switch (way) {
    case "reps":
      return [like(c, half)];
    case "weight": {
      const rules = warmupSets(c.input);
      if (rules.length) return rules;
      const kg = round(loadOf(c) / 2);
      return [like(c, timed(c) ? amount : Math.min(amount, 5), { loadKg: kg > 0 ? kg : null })];
    }
    case "band": {
      // Pull-ups have a band ramp in the warm-up rules; anything else gets the most helpful band
      const rules = warmupSets(c.input).filter(s => s.segments[0].bands.length);
      if (rules.length) return rules;
      const help = (b: WarmupInput["bands"][0]) => b.assistKgMax ?? b.assistKg ?? -1;
      const best = c.input.bands.reduce((a, b) => (help(b) > help(a) ? b : a));
      return [like(c, amount, { loadKg: null, bands: [{ equipmentId: best.id, wraps: 1 }] })];
    }
    case "step": {
      if (!step) return [];
      const amounts = timed(c) ? [0.6, 0.4].map(p => roundSeconds(p * amount)) : [8, 5];
      return amounts.map(n => onStep(like(c, n, { loadKg: null, bands: [] }), step));
    }
  }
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

/** − or + 2.5 kg on a set; 0 kg means none */
export const bumpKg = (set: SetDraft, dir: 1 | -1): SetDraft =>
  eachSegment(set, s => {
    const kg = Math.max(0, (s.loadKg ?? 0) + 2.5 * dir);
    return { ...s, loadKg: kg > 0 ? kg : null };
  });

/** The set with this one band on every side */
export const withBand = (set: SetDraft, bandId: string): SetDraft =>
  eachSegment(set, s => ({ ...s, bands: [{ equipmentId: bandId, wraps: 1 }] }));
