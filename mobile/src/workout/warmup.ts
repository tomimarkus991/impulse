import type { BandUse, LoadStyle } from "../db/types";
import { BAR_KG } from "./plates";
import type { SegmentDraft, SetDraft } from "./types";

/**
 * Warm-up sets for an exercise's first working set, from docs/superpowers/research/
 * 2026-12-07-warmup-sets.md ("Rules for the app"). Every exercise with kg gets them, isolation
 * too (the user's call over the research's "none after other work").
 */

const UPPER = new Set([
  "vertical_pull",
  "horizontal_pull",
  "vertical_push",
  "horizontal_push",
  "straight_arm",
  "arms",
  "wrist_forearm",
]);

/** Rest after a warm-up set: shorter between them, longer before the first working set */
export const WARMUP_REST_SEC = 60;
export const LAST_WARMUP_REST_SEC = 120;

const round = (kg: number) => Math.round(kg / 2.5) * 2.5;

/** [share of the load, reps] by working reps (Rule 1, with ≥ 13 reps as one light set) */
const ramp = (reps: number): [number, number][] =>
  reps <= 5
    ? [
        [0.4, 5],
        [0.6, 3],
        [0.8, 2],
      ]
    : reps <= 8
      ? [
          [0.5, 5],
          [0.8, 3],
        ]
      : reps <= 12
        ? [[0.75, 4]]
        : [[0.5, 6]];

export type WarmupBand = { id: string; assistKg: number | null; assistKgMax: number | null };

export type WarmupInput = {
  exerciseId: string;
  pattern: string | null;
  loadStyle: LoadStyle;
  /** Today's first working set, as planned */
  first: SetDraft | null;
  /** Exercises with a logged working set earlier in this workout */
  earlier: { exerciseId: string; pattern: string | null }[];
  bodyweightKg: number | null;
  /** The user's bands (not archived) */
  bands: WarmupBand[];
  /** A barbell exercise (usesBar): its kg includes the bar, so no set goes lighter than it */
  onBar?: boolean;
};

const warmupOf = (first: SetDraft, reps: number, loadKg: number | null, bands: BandUse[] = []) => ({
  warmup: true,
  segments: first.segments.map((s): SegmentDraft => ({
    ...s,
    reps: Math.min(reps, s.reps ?? reps),
    loadKg,
    bands,
  })),
});

/** Rule 2: fewer sets when this muscle group, or the upper body, already worked today */
const shorten = (steps: [number, number][], input: WarmupInput) => {
  const patterns = input.earlier.map(e => e.pattern);
  if (patterns.includes(input.pattern)) return steps.slice(-1);
  const upper = input.pattern != null && UPPER.has(input.pattern);
  if (upper && steps.length === 3 && patterns.some(p => p != null && UPPER.has(p)))
    return steps.slice(1);
  return steps;
};

/** Rule 4: plain pull-ups ramp up through bands taking about 40 % and 20 % of bodyweight */
const bandSteps = (input: WarmupInput, reps: number): [number, number][] | null => {
  const rated = input.bands.filter(b => b.assistKg != null);
  if (!rated.length) return null;
  return reps <= 5
    ? [
        [0.4, 5],
        [0.2, 3],
      ]
    : reps <= 8
      ? [[0.2, 3]]
      : null;
};

const closestBand = (bands: WarmupBand[], kg: number) => {
  const mid = (b: WarmupBand) =>
    b.assistKgMax != null ? (b.assistKg! + b.assistKgMax) / 2 : b.assistKg!;
  return bands
    .filter(b => b.assistKg != null)
    .reduce((best, b) => (Math.abs(mid(b) - kg) < Math.abs(mid(best) - kg) ? b : best));
};

const midOf = (b: WarmupBand) =>
  b.assistKgMax != null ? (b.assistKg! + b.assistKgMax) / 2 : b.assistKg!;

/**
 * A working set that already has a band (an elevated pistol squat with a light band): the same
 * move with more band help. The work is about bodyweight minus the band's help, ramped like Rule 3:
 * each step picks the band whose help leaves that share of the work, but only bands helping more
 * than today's. Two steps on the same band become one set of 4. With no bodyweight, the next
 * stronger band once. Rule 4's reasoning carried to any banded move: unverified.
 */
const bandedSets = (input: WarmupInput, first: SetDraft, reps: number): SetDraft[] => {
  const rated = input.bands.filter(b => b.assistKg != null);
  const byId = new Map(rated.map(b => [b.id, b]));
  const used = first.segments[0].bands;
  // A band without a rating: its help is unknown, so no step can be picked
  if (used.some(u => !byId.has(u.equipmentId))) return [];
  const help = used.reduce((kg, u) => kg + midOf(byId.get(u.equipmentId)!) * u.wraps, 0);
  const stronger = rated.filter(b => midOf(b) > help);
  if (!stronger.length) return [];
  const one = (b: WarmupBand, r: number) =>
    warmupOf(first, r, null, [{ equipmentId: b.id, wraps: 1 }]);
  const bw = input.bodyweightKg;
  if (bw == null || bw <= help)
    return [
      one(
        stronger.reduce((a, b) => (midOf(b) < midOf(a) ? b : a)),
        5
      ),
    ];
  const work = bw - help;
  const picked = shorten(ramp(reps), input).map(([p, r]) => ({
    band: closestBand(stronger, bw - p * work),
    reps: Math.min(r, 6, reps),
  }));
  const merged: { band: WarmupBand; reps: number }[] = [];
  for (const step of picked) {
    const last = merged.at(-1);
    if (last?.band.id === step.band.id) last.reps = Math.min(4, reps);
    else merged.push({ ...step });
  }
  return merged.map(m => one(m.band, m.reps));
};

export const warmupSets = (input: WarmupInput): SetDraft[] => {
  const { first } = input;
  const seg = first?.segments[0];
  if (!first || !seg || seg.reps == null || seg.seconds != null) return [];
  if (input.earlier.some(e => e.exerciseId === input.exerciseId)) return [];
  const reps = Math.max(...first.segments.map(s => s.reps ?? 0));
  const w = seg.loadKg ?? 0;
  const bw = input.bodyweightKg;

  if (input.loadStyle === "external") {
    if (w <= 0) return [];
    const sets: SetDraft[] = [];
    for (const [p, r] of shorten(ramp(reps), input)) {
      // A barbell can't go under the empty bar: 40 % of a 40 kg press is the 20 kg bar, not 15 kg
      const kg = input.onBar ? Math.max(BAR_KG, round(p * w)) : round(p * w);
      if (kg <= 0 || kg >= w) continue;
      // Two steps on the empty bar: one set, the first with more reps, as the bar is light anyway
      if (input.onBar && kg === BAR_KG && sets.at(-1)?.segments[0].loadKg === kg) continue;
      // Two steps landing on the same kg: keep the later one, with fewer reps
      if (sets.at(-1)?.segments[0].loadKg === kg) sets.pop();
      sets.push(warmupOf(first, Math.min(r, 6, reps), kg));
    }
    return sets;
  }

  if (seg.bands.length) return bandedSets(input, first, reps);

  if (w > 0) {
    if (bw == null) {
      const sets = [warmupOf(first, 5, null)];
      if (reps <= 5) sets.push(warmupOf(first, 3, round(0.5 * w)));
      return sets;
    }
    // Rule 3: ramp the whole load (bodyweight + added); steps at or below bodyweight become one
    const load = bw + w;
    const sets: SetDraft[] = [];
    let bodyweightReps: number | null = null;
    for (const [p, r] of shorten(ramp(reps), input)) {
      const added = round(p * load - bw);
      if (added <= 0) bodyweightReps = Math.min(r, 6, reps);
      else if (added < w) sets.push(warmupOf(first, Math.min(r, 6, reps), added));
    }
    if (bodyweightReps != null) sets.unshift(warmupOf(first, bodyweightReps, null));
    return sets;
  }

  if (input.pattern !== "vertical_pull" || bw == null) return [];
  const steps = bandSteps(input, reps);
  if (!steps) return [];
  const picked = steps.map(([p, r]) => ({ band: closestBand(input.bands, p * bw), reps: r }));
  if (picked.length === 2 && picked[0].band.id === picked[1].band.id)
    return [warmupOf(first, 4, null, [{ equipmentId: picked[0].band.id, wraps: 1 }])];
  return picked.map(({ band, reps: r }) =>
    warmupOf(first, r, null, [{ equipmentId: band.id, wraps: 1 }])
  );
};

/** An exercise as the ladder warm-up needs it */
export type StepExercise = {
  id: string;
  kind: string;
  pattern: string | null;
  warmupExerciseId: string | null;
  perSide: boolean;
};

/**
 * The easier steps an exercise can warm up on: every step below it on its ladders, easiest first,
 * of the same kind (reps or holds). `ladders` is laddersFor's result.
 */
export const warmupSteps = <T extends StepExercise>(
  exercise: T,
  ladders: { steps: T[]; index: number }[]
): T[] => {
  const seen = new Set<string>();
  return ladders
    .flatMap(l => l.steps.slice(0, Math.max(0, l.index)))
    .filter(s => s.kind === exercise.kind && !seen.has(s.id) && !!seen.add(s.id));
};

/** The step it warms up on: the one picked in the box, else the easiest with the same pattern */
export const warmupStep = <T extends StepExercise>(exercise: T, steps: T[]): T | null =>
  steps.find(s => s.id === exercise.warmupExerciseId) ??
  steps.find(s => s.pattern === exercise.pattern) ??
  steps.at(-1) ??
  null;

/**
 * Rule 5: a bodyweight exercise with no kg and no band (Wall HSPU, a front lever) warms up on an
 * easier step of its ladder: 8 then 5 easy reps, or holds of about 60 % and 40 % of today's time.
 * Only the last set when the same pattern already worked today.
 */
export const stepWarmupSets = (
  input: WarmupInput,
  step: { id: string; perSide: boolean }
): SetDraft[] => {
  const seg = input.first?.segments[0];
  if (!seg || seg.bands.length || (seg.loadKg ?? 0) > 0) return [];
  if (input.earlier.some(e => e.exerciseId === input.exerciseId)) return [];
  const amounts: number[] =
    seg.seconds != null
      ? [0.6, 0.4].map(p => Math.max(5, Math.round((p * seg.seconds!) / 5) * 5))
      : seg.reps != null
        ? [8, 5]
        : [];
  const same = input.earlier.some(e => e.pattern === input.pattern);
  return (same ? amounts.slice(-1) : amounts).map(n =>
    onStep(
      {
        warmup: true,
        segments: [
          {
            kind: "full",
            side: "both",
            reps: seg.seconds != null ? null : n,
            seconds: seg.seconds != null ? n : null,
            loadKg: null,
            bands: [],
          },
        ],
      },
      step
    )
  );
};

/**
 * A warm-up set done as a step, in that step's sides: left and right for a one-leg step, else both
 * at once. The sides come from the step, not from the exercise it warms up (a one-leg Elevated
 * pistol squat warms up on two-leg Bodyweight squats).
 */
export const onStep = (set: SetDraft, step: { id: string; perSide: boolean }): SetDraft => ({
  ...set,
  asExerciseId: step.id,
  segments: (step.perSide ? (["left", "right"] as const) : (["both"] as const)).map(side => ({
    ...set.segments[0],
    side,
  })),
});

/** The stored warm-up plan: null untouched, [] dismissed, else the sets ＋ planned. */
export const parseWarmupPlan = (text: string | null): SetDraft[] | null => {
  if (text == null) return null;
  try {
    const list: unknown = JSON.parse(text);
    return Array.isArray(list)
      ? list.filter((v): v is SetDraft => !!v && Array.isArray((v as SetDraft).segments))
      : null;
  } catch {
    return null;
  }
};

/**
 * The warm-up plan after one set still to do (`index` in the box's sets) is changed, or removed
 * with null. `done` warm-ups are logged: they keep their place at the front.
 */
export const editWarmupPlan = (
  plan: SetDraft[] | null,
  done: number,
  left: SetDraft[],
  index: number,
  draft: SetDraft | null
): SetDraft[] => {
  const head = Array.from({ length: done }, (_, i) => plan?.[i] ?? left[0]);
  const rest = left.flatMap((s, i) =>
    i !== index ? [s] : draft ? [{ ...draft, warmup: true }] : []
  );
  return [...head, ...rest];
};

export type WarmupBox = {
  kind: "planned";
  /** The sets still to do, and how many there were */
  sets: SetDraft[];
  total: number;
} & {
  /** The easier ladder step the sets are done as (Pike push-up before Wall HSPU), and the others to pick from */
  step?: { exercise: StepChoice; choices: StepChoice[] };
};

/** A ladder step as the warm-up box shows it */
export type StepChoice = {
  id: string;
  name: string;
  kind: string;
  loadStyle: string;
  level: string | null;
};

/**
 * What the warm-up box shows on an exercise: the sets not logged yet, from the saved plan or, with
 * none saved, from the suggestion, so they are ready to ✓ without a ＋ first. Skip saves an empty
 * plan and hides it. Nothing once a working set is logged, or when there is nothing to suggest.
 */
export const warmupBox = (
  plan: SetDraft[] | null,
  loggedSets: { warmup: boolean }[],
  suggest: () => SetDraft[]
): WarmupBox | null => {
  if (loggedSets.some(s => !s.warmup)) return null;
  // The suggestion only changes with working sets, so its count holds while warm-ups are logged
  const sets = plan ?? suggest();
  const left = sets.slice(loggedSets.filter(s => s.warmup).length);
  return left.length ? { kind: "planned", sets: left, total: sets.length } : null;
};
