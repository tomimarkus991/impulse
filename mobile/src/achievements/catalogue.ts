import { exerciseInfo } from "../db/exerciseInfo";
import type { SelectExercise } from "../db/types";
import { laddersFor, progressionsOf } from "../workout/progressions";
import { type Level, levelOf } from "./levels";
import { glyphOf, numberLine } from "./mark";
import type { Badge, BadgeSource } from "./types";

/** Library exercise ids the tracks use (mobile/src/db/seed/exercises.json). */
export const LIB = {
  pullUp: "9b41d6e8-b97a-4ce0-8553-d35f21b20e7e",
  dip: "4fe5cf00-ac7e-4f09-9257-981be6ab5567",
  pushUp: "b251c0be-5b58-488e-855c-dd8c68fd417c",
  lSit: "022795d2-fb0a-454a-a753-c2df59291317",
  handstand: "ec2f7509-3cc7-47eb-a85f-9d4b29152543",
  pistol: "d6d4e589-9336-41b7-824f-019bc6b389e3",
};

type Track = {
  id: string;
  exerciseId: string;
  metric: "load" | "reps" | "hold";
  /** The card's second line */
  sub: string;
  steps: [number, Level][];
  name: (v: number) => string;
  rule: (v: number) => string;
};

/** Spec 3.2. */
export const TRACKS: Track[] = [
  {
    id: "pull-up-kg",
    exerciseId: LIB.pullUp,
    metric: "load",
    sub: "Weighted pull-up",
    steps: [
      [5, "intermediate"],
      [10, "intermediate"],
      [20, "advanced"],
      [30, "expert"],
      [40, "elite"],
      [50, "elite"],
    ],
    name: v => `Pull-up +${v} kg`,
    rule: v => `A pull-up with +${v} kg, at least 1 rep`,
  },
  {
    id: "dip-kg",
    exerciseId: LIB.dip,
    metric: "load",
    sub: "Weighted dip",
    steps: [
      [5, "intermediate"],
      [10, "intermediate"],
      [20, "intermediate"],
      [30, "advanced"],
      [40, "expert"],
      [50, "elite"],
    ],
    name: v => `Dip +${v} kg`,
    rule: v => `A dip with +${v} kg, at least 1 rep`,
  },
  {
    id: "pull-up-reps",
    exerciseId: LIB.pullUp,
    metric: "reps",
    sub: "Pull-ups",
    steps: [
      [5, "intermediate"],
      [10, "intermediate"],
      [15, "advanced"],
      [20, "expert"],
      [25, "elite"],
    ],
    name: v => `${v} pull-ups`,
    rule: v => `${v} pull-ups in one set, no band or weight`,
  },
  {
    id: "push-up-reps",
    exerciseId: LIB.pushUp,
    metric: "reps",
    sub: "Push-ups",
    steps: [
      [10, "intermediate"],
      [25, "intermediate"],
      [40, "advanced"],
      [50, "advanced"],
    ],
    name: v => `${v} push-ups`,
    rule: v => `${v} push-ups in one set, no band or weight`,
  },
  {
    id: "dip-reps",
    exerciseId: LIB.dip,
    metric: "reps",
    sub: "Dips",
    steps: [
      [10, "intermediate"],
      [20, "advanced"],
      [30, "expert"],
    ],
    name: v => `${v} dips`,
    rule: v => `${v} dips in one set, no band or weight`,
  },
  {
    id: "l-sit-hold",
    exerciseId: LIB.lSit,
    metric: "hold",
    sub: "L-sit",
    steps: [
      [10, "advanced"],
      [20, "advanced"],
      [30, "expert"],
      [60, "elite"],
    ],
    name: v => `L-sit ${v} s`,
    rule: v => `Hold an L-sit for ${v} s, no band or weight`,
  },
  {
    id: "handstand-hold",
    exerciseId: LIB.handstand,
    metric: "hold",
    sub: "Handstand",
    steps: [
      [10, "advanced"],
      [30, "expert"],
      [60, "elite"],
    ],
    name: v => `Handstand ${v} s`,
    rule: v => `Hold a freestanding handstand for ${v} s`,
  },
  {
    id: "pistol-reps",
    exerciseId: LIB.pistol,
    metric: "reps",
    sub: "Pistol squats a side",
    steps: [
      [1, "advanced"],
      [5, "advanced"],
      [10, "expert"],
    ],
    name: v => `Pistol squat ×${v}`,
    rule: v => `${v} pistol squats on each side in one set`,
  },
];

const WORKOUTS: [number, Level][] = [
  [10, "beginner"],
  [25, "beginner"],
  [50, "intermediate"],
  [100, "advanced"],
  [250, "expert"],
  [500, "elite"],
];
const NO_GAP: [number, Level][] = [
  [4, "beginner"],
  [8, "intermediate"],
  [12, "advanced"],
  [26, "expert"],
  [52, "elite"],
];
export const RPE_STREAK = 20;

/** Spec 2.1: one badge per exercise on a ladder, on its first ladder, easiest first per ladder. */
const skillBadges = (exercises: SelectExercise[]): Badge[] => {
  const live = exercises.filter(e => !e.archived);
  const goalIds = new Set(live.flatMap(e => progressionsOf(e).map(p => p.of)));
  const seen = new Set<string>();
  const out: Badge[] = [];
  for (const goal of live.filter(e => goalIds.has(e.id))) {
    const ladder = laddersFor(goal, live).find(l => l.goal.id === goal.id);
    if (!ladder) continue;
    ladder.steps.forEach((e, i) => {
      if (seen.has(e.id) || laddersFor(e, live)[0]?.goal.id !== goal.id) return;
      seen.add(e.id);
      out.push({
        id: `skill-${e.id}`,
        kind: "skill",
        name: e.name,
        rule: `Do a working set of ${e.name}`,
        level: levelOf(exerciseInfo(e).level),
        mark: {
          glyph: glyphOf(e.pattern),
          main: e.name,
          sub:
            i + 1 < ladder.steps.length
              ? `Step ${i + 1} of ${ladder.steps.length} · ${goal.name}`
              : `${ladder.steps.length}-step ladder`,
        },
        group: `ladder-${goal.id}`,
        ladder: { goalId: goal.id, goalName: goal.name, step: i + 1, of: ladder.steps.length },
        source: { type: "skill", exerciseId: e.id },
      });
    });
  }
  return out;
};

const trackBadges = (exercises: SelectExercise[]): Badge[] => {
  const byId = new Map(exercises.filter(e => !e.archived).map(e => [e.id, e]));
  return TRACKS.filter(t => byId.has(t.exerciseId)).flatMap(t =>
    t.steps.map(([value, level]) => ({
      id: `${t.id}-${value}`,
      kind: "strength" as const,
      name: t.name(value),
      rule: t.rule(value),
      level,
      mark: {
        glyph: glyphOf(byId.get(t.exerciseId)!.pattern),
        main: numberLine(t.metric, value),
        sub: t.sub,
      },
      group: t.id,
      source: {
        type: "track",
        trackId: t.id,
        exerciseId: t.exerciseId,
        metric: t.metric,
        value,
      } as BadgeSource,
    }))
  );
};

/** Spec 3: the built-in badges, skills built from the exercises. */
export const buildCatalogue = (exercises: SelectExercise[]): Badge[] => [
  ...skillBadges(exercises),
  ...trackBadges(exercises),
  ...WORKOUTS.map(([value, level]): Badge => ({
    id: `workouts-${value}`,
    kind: "consistency",
    name: `${value} workouts`,
    rule: `Finish ${value} workouts`,
    level,
    mark: { glyph: "workouts", main: `${value}`, sub: "workouts" },
    group: "workouts",
    source: { type: "workouts", value },
  })),
  ...NO_GAP.map(([value, level]): Badge => ({
    id: `no-gap-${value}`,
    kind: "consistency",
    name: `${value} weeks on plan`,
    // weeks.ts noGapWeeks: sick, injured, trip and busy days pass; weeks with nothing planned are skipped
    rule: `Every planned session done, ${value} weeks in a row. Sick and away days don't break it`,
    level,
    mark: { glyph: "streaks", main: `${value}`, sub: "weeks on plan" },
    group: "no-gap",
    quiet: true,
    source: { type: "no_gap", value },
  })),
  {
    id: "balanced-month",
    kind: "smart",
    name: "Balanced month",
    rule: "4 weeks in a row with push and pull sets within 20% of each other",
    level: "intermediate",
    mark: { glyph: "smart", main: "Balanced month", sub: "Smart training" },
    quiet: true,
    source: { type: "balanced" },
  },
  {
    id: "honest-effort",
    kind: "smart",
    name: "Honest effort",
    rule: `Rate how hard it was on ${RPE_STREAK} workouts in a row`,
    level: "beginner",
    mark: { glyph: "smart", main: "Honest effort", sub: "Smart training" },
    source: { type: "rpe", value: RPE_STREAK },
  },
  {
    id: "deload-taken",
    kind: "smart",
    name: "Lighter week taken",
    rule: "Finish a lighter week of training with no sick or injured days",
    level: "beginner",
    mark: { glyph: "smart", main: "Lighter week", sub: "Smart training" },
    quiet: true,
    source: { type: "deload" },
  },
  {
    id: "came-back-steady",
    kind: "smart",
    name: "Came back steady",
    rule: "Ease in after a break and stay free of sickness, injury and bad pain for 14 days",
    level: "intermediate",
    mark: { glyph: "smart", main: "Came back steady", sub: "Smart training" },
    quiet: true,
    source: { type: "steady" },
  },
];
