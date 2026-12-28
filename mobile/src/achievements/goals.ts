import type { SelectExercise, SelectGoal } from "../db/types";
import { setValues } from "../workout/progress/assist";
import type { BandInfo, ProgressSet } from "../workout/progress/types";
import type { SegmentDraft } from "../workout/types";
import { type Level, levelFromStored } from "./levels";
import { glyphOf } from "./mark";
import type { Badge, GoalMetric, GoalSpec, Mark } from "./types";
import { dayKey } from "./weeks";

type Measured = Pick<SelectExercise, "kind" | "loadStyle">;

/**
 * Spec 2.4: the metrics that fit an exercise. Reps and Hold mean "no band, no kg", so they only fit
 * bodyweight moves, as does No band (bands assist bodyweight moves).
 */
export const goalMetricsFor = ({ kind, loadStyle }: Measured): GoalMetric[] => {
  const bodyweight = loadStyle === "bodyweight";
  if (kind === "reps") return bodyweight ? ["load", "reps", "no_band"] : ["load"];
  if (kind === "time") return bodyweight ? ["hold", "no_band"] : [];
  return [];
};

/** A goal row read with its exercise. */
export const goalSpec = (
  goal: Pick<SelectGoal, "metric" | "value" | "minReps">,
  exercise: Measured
): GoalSpec => ({
  metric: goal.metric as GoalMetric,
  value: goal.value,
  minReps: goal.minReps,
  time: exercise.kind === "time",
  external: exercise.loadStyle === "external",
});

/** The sheet's inputs as a goal: No band's number goes in minReps; reps and seconds are whole. */
export const goalFromInput = (
  exercise: Measured,
  metric: GoalMetric,
  number: number,
  reps: number
): GoalSpec =>
  goalSpec(
    {
      metric,
      value: metric === "no_band" ? 0 : metric === "load" ? number : Math.round(number),
      minReps:
        metric === "load"
          ? Math.max(1, Math.round(reps))
          : metric === "no_band"
            ? Math.round(number)
            : null,
    },
    exercise
  );

/** The sheet's first number: one step above the best, on the step grid. */
export const goalStart = (best: number | null, step: number) =>
  Math.round((Math.floor((best ?? 0) / step + 1e-9) * step + step) * 100) / 100;

/** The number the goal needs: kg, reps or seconds; no_band's reps live in minReps. */
export const goalTarget = (g: GoalSpec) => (g.metric === "no_band" ? (g.minReps ?? 1) : g.value);

const most = (xs: (number | null)[]) => {
  const n = xs.filter((x): x is number => x != null);
  return n.length ? Math.max(...n) : null;
};

/** The best `pick` of the full segments; a per-side set counts its weaker side. */
const weakerSide = (segs: SegmentDraft[], pick: (s: SegmentDraft) => number | null) => {
  const full = segs.filter(s => s.kind === "full");
  if (!full.some(s => s.side !== "both")) return most(full.map(pick));
  const left = most(full.filter(s => s.side !== "right").map(pick));
  const right = most(full.filter(s => s.side !== "left").map(pick));
  return left == null || right == null ? null : Math.min(left, right);
};

/** One set's reading of the goal's metric (null: the set has none). */
export const goalValue = (
  g: GoalSpec,
  segments: SegmentDraft[],
  bands: Map<string, BandInfo>
): number | null => {
  switch (g.metric) {
    case "load": {
      const reps = Math.max(1, g.minReps ?? 1);
      return weakerSide(segments, s =>
        (s.loadKg ?? 0) > 0 && (s.reps ?? 0) >= reps ? s.loadKg : null
      );
    }
    case "reps":
      return setValues(segments, bands).reps;
    case "hold":
      return setValues(segments, bands).seconds;
    case "no_band":
      return weakerSide(segments, s => {
        if (s.bands.length) return null;
        const n = g.time ? s.seconds : s.reps;
        return (n ?? 0) >= 1 ? n : null;
      });
  }
};

export const goalMet = (g: GoalSpec, value: number | null) =>
  value != null && value >= goalTarget(g);

/**
 * Spec 3.5: only sets confirmed after the goal was made count. Logged results have no real time
 * (saved at noon), so they count by day.
 */
export const countsForGoal = (
  s: Pick<ProgressSet, "source" | "startedAt" | "completedAt">,
  createdAt: string
) => {
  const made = Date.parse(createdAt);
  const at = s.completedAt ?? s.startedAt;
  return s.source === "log"
    ? dayKey(new Date(at)) >= dayKey(new Date(made))
    : Date.parse(at) > made;
};

/**
 * The best set from before the goal was made, when it beats every set since. The badge doesn't count it
 * (countsForGoal), so its page says why it shows 0 while the Goals card shows that best as now.
 */
export const uncountedBest = (
  g: GoalSpec,
  createdAt: string,
  sets: ProgressSet[],
  bands: Map<string, BandInfo>
) => {
  const all = bestFor(g, sets, bands);
  const counted = bestFor(g, sets.filter(s => countsForGoal(s, createdAt)), bands);
  return all != null && (counted == null || all > counted) ? all : null;
};

/** The best reading over `sets` (the exercise's), null when none has one. */
export const bestFor = (g: GoalSpec, sets: ProgressSet[], bands: Map<string, BandInfo>) =>
  most(sets.map(s => goalValue(g, s.segments, bands)));

/** Spec 2.5: the level from how far the goal is above the best when it's made; never Elite. */
export const goalLevel = (g: GoalSpec, best: number | null): Level => {
  if (g.metric === "no_band") return "advanced";
  if (best == null || best <= 0) return "expert";
  const gap = (goalTarget(g) - best) / best;
  const eps = 1e-9;
  if (gap <= 0.1 + eps) return "beginner";
  if (gap <= 0.25 + eps) return "intermediate";
  if (gap <= 0.5 + eps) return "advanced";
  return "expert";
};

const kg = (g: GoalSpec, n: number) => (g.external ? `${n}` : `+${n}`);

/** The locked card's text: "+20 / +30 kg", "8 / 12", "20 / 30 s". */
export const goalLabel = (g: GoalSpec, best: number | null) => {
  const b = best ?? 0;
  const t = goalTarget(g);
  switch (g.metric) {
    case "load":
      return `${kg(g, b)} / ${kg(g, t)} kg`;
    case "reps":
      return `${b} / ${t}`;
    case "hold":
      return `${b} / ${t} s`;
    case "no_band":
      return `${b} / ${t}${g.time ? " s" : ""}`;
  }
};

export const goalName = (g: GoalSpec, exercise: string) => {
  const t = goalTarget(g);
  switch (g.metric) {
    case "load": {
      const reps = g.minReps ?? 1;
      return `${exercise} ${kg(g, t)} kg${reps > 1 ? ` × ${reps}` : ""}`;
    }
    case "reps":
      return `${exercise} × ${t}`;
    case "hold":
      return `${exercise} ${t} s`;
    case "no_band":
      return g.time ? `${exercise} ${t} s, no band` : `${exercise} × ${t}, no band`;
  }
};

/** A goal card's lines: the target big, the exercise under it (as `goalName` words it). */
const goalMark = (g: GoalSpec, e: SelectExercise): Mark => {
  const t = goalTarget(g);
  const glyph = glyphOf(e.pattern);
  switch (g.metric) {
    case "load": {
      const reps = g.minReps ?? 1;
      return { glyph, main: `${kg(g, t)} kg`, sub: reps > 1 ? `${e.name} × ${reps}` : e.name };
    }
    case "reps":
      return { glyph, main: `${t}`, sub: e.name };
    case "hold":
      return { glyph, main: `${t} s`, sub: e.name };
    case "no_band":
      return { glyph, main: g.time ? `${t} s` : `${t}`, sub: `${e.name}, no band` };
  }
};

export const goalRule = (g: GoalSpec, exercise: string) => {
  const t = goalTarget(g);
  switch (g.metric) {
    case "load": {
      const reps = g.minReps ?? 1;
      return `${exercise} with ${kg(g, t)} kg for at least ${reps} rep${reps === 1 ? "" : "s"}`;
    }
    case "reps":
      return `${t} reps of ${exercise} in one set, no band or weight`;
    case "hold":
      return `Hold ${exercise} for ${t} s, no band or weight`;
    case "no_band":
      return g.time
        ? `Hold ${exercise} for ${t} s without a band`
        : `${t} reps of ${exercise} in one set without a band`;
  }
};

/** Spec 2.5: one strength badge per goal whose exercise still exists. */
export const goalBadges = (goals: SelectGoal[], exercises: SelectExercise[]): Badge[] => {
  const byId = new Map(exercises.map(e => [e.id, e]));
  return goals.flatMap(goal => {
    const e = byId.get(goal.exerciseId);
    if (!e) return [];
    const g = goalSpec(goal, e);
    return [
      {
        id: `goal-${goal.id}`,
        kind: "strength",
        name: goalName(g, e.name),
        rule: goalRule(g, e.name),
        level: levelFromStored(goal.tier),
        mark: goalMark(g, e),
        source: {
          type: "goal",
          goalId: goal.id,
          exerciseId: e.id,
          createdAt: goal.createdAt,
          ...g,
        },
      } satisfies Badge,
    ];
  });
};
