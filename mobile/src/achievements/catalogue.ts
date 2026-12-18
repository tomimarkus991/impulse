import { exerciseInfo } from "../db/exerciseInfo";
import type { SelectExercise } from "../db/types";
import { progressionsOf } from "../workout/progressions";
import { artIdOf } from "./art";
import type { Tier } from "./tiers";
import { tierOfLevel } from "./tiers";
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
  /** Own art first, then the exercise's */
  art: string[];
  steps: [number, Tier][];
  name: (v: number) => string;
  rule: (v: number) => string;
};

/** Spec 3.2. */
export const TRACKS: Track[] = [
  {
    id: "pull-up-kg",
    exerciseId: LIB.pullUp,
    metric: "load",
    art: ["pull-up-weighted", "pull-up"],
    steps: [
      [5, "chalk"],
      [10, "grip"],
      [20, "iron"],
      [30, "foil"],
      [40, "gold"],
      [50, "prism"],
    ],
    name: v => `Pull-up +${v} kg`,
    rule: v => `A pull-up with +${v} kg, at least 1 rep`,
  },
  {
    id: "dip-kg",
    exerciseId: LIB.dip,
    metric: "load",
    art: ["dip-weighted", "dip"],
    steps: [
      [5, "chalk"],
      [10, "grip"],
      [20, "iron"],
      [30, "foil"],
      [40, "gold"],
      [50, "prism"],
    ],
    name: v => `Dip +${v} kg`,
    rule: v => `A dip with +${v} kg, at least 1 rep`,
  },
  {
    id: "pull-up-reps",
    exerciseId: LIB.pullUp,
    metric: "reps",
    art: ["pull-up"],
    steps: [
      [5, "chalk"],
      [10, "grip"],
      [15, "iron"],
      [20, "steel"],
      [25, "gold"],
    ],
    name: v => `${v} pull-ups`,
    rule: v => `${v} pull-ups in one set, no band or weight`,
  },
  {
    id: "push-up-reps",
    exerciseId: LIB.pushUp,
    metric: "reps",
    art: ["push-up"],
    steps: [
      [10, "chalk"],
      [25, "grip"],
      [40, "iron"],
      [50, "steel"],
    ],
    name: v => `${v} push-ups`,
    rule: v => `${v} push-ups in one set, no band or weight`,
  },
  {
    id: "dip-reps",
    exerciseId: LIB.dip,
    metric: "reps",
    art: ["dip"],
    steps: [
      [10, "chalk"],
      [20, "iron"],
      [30, "steel"],
    ],
    name: v => `${v} dips`,
    rule: v => `${v} dips in one set, no band or weight`,
  },
  {
    id: "l-sit-hold",
    exerciseId: LIB.lSit,
    metric: "hold",
    art: ["l-sit"],
    steps: [
      [10, "grip"],
      [20, "iron"],
      [30, "steel"],
      [60, "gold"],
    ],
    name: v => `L-sit ${v} s`,
    rule: v => `Hold an L-sit for ${v} s, no band or weight`,
  },
  {
    id: "handstand-hold",
    exerciseId: LIB.handstand,
    metric: "hold",
    art: ["freestanding-handstand"],
    steps: [
      [10, "iron"],
      [30, "steel"],
      [60, "gold"],
    ],
    name: v => `Handstand ${v} s`,
    rule: v => `Hold a freestanding handstand for ${v} s`,
  },
  {
    id: "pistol-reps",
    exerciseId: LIB.pistol,
    metric: "reps",
    art: ["pistol-squat"],
    steps: [
      [1, "iron"],
      [5, "steel"],
      [10, "gold"],
    ],
    name: v => `Pistol squat ×${v}`,
    rule: v => `${v} pistol squats on each side in one set`,
  },
];

const WORKOUTS: [number, Tier][] = [
  [10, "chalk"],
  [25, "grip"],
  [50, "iron"],
  [100, "steel"],
  [250, "gold"],
  [500, "prism"],
];
const NO_GAP: [number, Tier][] = [
  [4, "grip"],
  [8, "iron"],
  [12, "steel"],
  [26, "foil"],
  [52, "gold"],
];
export const RPE_STREAK = 20;

/** Every exercise some exercise's ladder leads to (library fallback included), not archived. */
const skillBadges = (exercises: SelectExercise[]): Badge[] => {
  const goalIds = new Set(exercises.flatMap(e => progressionsOf(e).map(p => p.of)));
  return exercises
    .filter(e => goalIds.has(e.id) && !e.archived)
    .map(e => ({
      id: `skill-${e.id}`,
      kind: "skill" as const,
      name: e.name,
      rule: `Do a working set of ${e.name}`,
      tier: tierOfLevel(exerciseInfo(e).level),
      art: [artIdOf(e.name)],
      source: { type: "skill", exerciseId: e.id } as BadgeSource,
    }));
};

const trackBadges = (exercises: SelectExercise[]): Badge[] => {
  const present = new Set(exercises.filter(e => !e.archived).map(e => e.id));
  return TRACKS.filter(t => present.has(t.exerciseId)).flatMap(t =>
    t.steps.map(([value, tier]) => ({
      id: `${t.id}-${value}`,
      kind: "strength" as const,
      name: t.name(value),
      rule: t.rule(value),
      tier,
      art: t.art,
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
  ...WORKOUTS.map(([value, tier]): Badge => ({
    id: `workouts-${value}`,
    kind: "consistency",
    name: `${value} workouts`,
    rule: `Finish ${value} workouts`,
    tier,
    art: ["workouts"],
    group: "workouts",
    source: { type: "workouts", value },
  })),
  ...NO_GAP.map(([value, tier]): Badge => ({
    id: `no-gap-${value}`,
    kind: "consistency",
    name: `${value}-week streak`,
    rule: `${value} weeks in a row without missing a planned training day`,
    tier,
    art: ["no-gap-weeks"],
    group: "no-gap",
    quiet: true,
    source: { type: "no_gap", value },
  })),
  {
    id: "balanced-month",
    kind: "smart",
    name: "Balanced month",
    rule: "4 weeks in a row with push and pull sets within 20% of each other",
    tier: "holo",
    art: ["balanced-month"],
    quiet: true,
    source: { type: "balanced" },
  },
  {
    id: "honest-effort",
    kind: "smart",
    name: "Honest effort",
    rule: `Rate how hard it was on ${RPE_STREAK} workouts in a row`,
    tier: "iron",
    art: ["honest-effort"],
    source: { type: "rpe", value: RPE_STREAK },
  },
  {
    id: "deload-taken",
    kind: "smart",
    name: "Deload taken",
    rule: "Finish a lighter week of training with no sick or injured days",
    tier: "iron",
    art: ["deload-taken"],
    quiet: true,
    source: { type: "deload" },
  },
  {
    id: "came-back-steady",
    kind: "smart",
    name: "Came back steady",
    rule: "Ease in after a break and stay free of sickness, injury and bad pain for 14 days",
    tier: "holo",
    art: ["came-back-steady"],
    quiet: true,
    source: { type: "steady" },
  },
];
