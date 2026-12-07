# Achievements v1 Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers-extended-cc:subagent-driven-development (if subagents available) or superpowers-extended-cc:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Badges computed from workout history (skill unlocks, strength tracks, consistency, smart training) with plain per-tier cards, a Progress tab entry card, a badge grid, a badge detail page and an "Unlocked" section on the finish page.

**Architecture:** A pure `evaluate` turns history (Progress's working sets, finished workouts, planned calendar days, sick/injured outcomes) plus a catalogue built from the exercises into one state per badge. Nothing is stored. One loader (`loadAchievements`) gathers the inputs, a focus hook runs it for the screens, and the finish page calls it once. Cards are plain views: a coloured frame per tier, the cut-out art on a dark gradient, greyscale when locked.

**Tech Stack:** Expo 58 / React Native 0.88, expo-router, drizzle (expo-sqlite), date-fns, jest-expo, NativeWind classes.

**Spec:** `docs/superpowers/specs/2026-12-06-achievements-design.md`

---

## Scope

In this plan (the spec's "first phase", minus two parts):
- Catalogue: 25 ladder skills (+ custom ladders), 8 strength tracks, workout counts, no-gap weeks, Balanced month, Honest effort.
- `evaluate`: unlock date, earnedBy, progress and label per badge; "new" for a finished workout.
- Art registry with the 4 committed cut-outs and an icon fallback.
- `BadgeCard` (thumb / grid / large), plain frame per tier, greyscale + 40% opacity when locked.
- Progress tab card, `app/achievements/index.tsx`, `app/achievements/[id].tsx`, finish page "Unlocked" section.

Left for later plans, and why:
- **Goals** (spec 2.4, 3.5, 5): need the `goal` table, a migration and backup/sync v4. The main checkout has an uncommitted `0049_warmup_step.sql`, so a migration here would collide on its number. Goals get their own plan after the warm-up work lands.
- **Set pop** (spec 2.5): edits `src/components/workout/ExerciseCard.tsx`, which has uncommitted warm-up changes in the main checkout. Round 2.
- **Shiny** (spec 3.6) and **all Skia effects / tilt / reduced motion** (spec 1): round 2. v1 cards are static.

Also later: the finish card's context line ("3 reps · after 8 months at +20 kg", spec 2.5) and the "‹ Progress" back label (v1 uses the app's `ScreenHeader` back button).

Deviations from the spec, on purpose:
- **Locked skill label** is the name of the highest ladder step done ("Tuck lever"), not "tuck · 18 s" (spec 2.2).
- **Fallback icons** use the app's own `Icon` set (`src/components/ui/Icon.tsx`); the app has no Ionicons. skill → `step`, strength → `barbell`, consistency → `flame`, smart → `scale`.
- **A track's art** tries its own art id first, then its exercise's (`pull-up-weighted` → `pull-up`), so the weighted tracks show the pull-up/dip art until their own exists.
- **Long injuries:** a planned training day inside a sick/injured outcome's span (`startedAt` → `finishedAt`, as the overview heatmap reads it, `src/workout/progress/overview.ts:19`) counts as excused, not only the day the outcome sits on.

## File map

| File | Responsibility |
|---|---|
| `mobile/src/achievements/tiers.ts` | Tier order, names, frame colours, level → tier |
| `mobile/src/achievements/types.ts` | `Badge`, `BadgeSource`, `BadgeState`, input row types |
| `mobile/src/achievements/catalogue.ts` | Library ids, tracks, counts, streaks, smart badges; ladder skills from exercises |
| `mobile/src/achievements/weeks.ts` | Pure week helpers: planned days, no-gap weeks, balanced weeks |
| `mobile/src/achievements/evaluate.ts` | Pure: badges + history → `BadgeState[]` |
| `mobile/src/achievements/grid.ts` | Pure: visible steps, group order, counts, next closest, "new" |
| `mobile/src/achievements/art.ts` | Art registry, fallback icon, art id from a name |
| `mobile/src/achievements/load.ts` | Loads the inputs from the DB and runs `evaluate` |
| `mobile/src/db/achievements.ts` | Queries: finished workouts, events with their outcome |
| `mobile/src/hooks/useAchievements.ts` | Focus hook around `loadAchievements` |
| `mobile/src/components/badges/BadgeCard.tsx` | The card at sizes thumb, grid, large |
| `mobile/src/components/achievements/ProgressTabCard.tsx` | Progress tab entry card |
| `mobile/src/components/achievements/UnlockedSection.tsx` | Finish page "Unlocked" body |
| `mobile/app/achievements/index.tsx` | Grid page (spec 2.2) |
| `mobile/app/achievements/[id].tsx` | Detail page (spec 2.3) |
| `mobile/app/_layout.tsx` | Register the two screens |
| `mobile/app/(tabs)/progress.tsx` | Place the entry card |
| `mobile/src/components/workout/FinishPage.tsx` | Fill the existing `achievements` section |

Tests: `mobile/src/achievements/__tests__/{catalogue,weeks,evaluate,grid}.test.ts`.

Commands (from `mobile/`): tests `npx jest src/achievements`, all tests `npx jest`, types `npx tsc --noEmit`.

Commits: one per task, conventional format with a capitalised subject of 3+ words and `Changelog: Feature` as the last body line (the user's `commit` skill). Never stage files outside the task.

---

### Task 0: Worktree setup

The worktree is `/Users/tomimarkus.alber/.t3/worktrees/impulse/t3-achievements` on branch `t3/achievements`, made from `main` at `e116f41` (which has the 4 cut-outs in `mobile/assets/badges/`). Never work in the main checkout: it holds the user's uncommitted warm-up and icon work.

- [ ] **Step 1: Install dependencies**

Run: `cd /Users/tomimarkus.alber/.t3/worktrees/impulse/t3-achievements/mobile && npm ci`
Expected: finishes without errors.

- [ ] **Step 2: Baseline**

Run: `npx tsc --noEmit && npx jest 2>&1 | tail -5`
Expected: tsc silent; jest "Tests: … passed". Note any failures that exist before your changes and don't fix them.

---

### Task 1: Tiers and types

**Files:**
- Create: `mobile/src/achievements/tiers.ts`
- Create: `mobile/src/achievements/types.ts`

- [ ] **Step 1: Write `tiers.ts`**

```ts
/** The 10 rarity tiers, lowest first (spec 1). Shiny is a variant, not a tier. */
export const TIERS = [
  "chalk", "grip", "iron", "holo", "steel", "foil", "mural", "living_mural", "gold", "prism",
] as const;
export type Tier = (typeof TIERS)[number];

export const TIER_NAME: Record<Tier, string> = {
  chalk: "Chalk", grip: "Grip", iron: "Iron", holo: "Holo", steel: "Steel", foil: "Foil",
  mural: "Mural", living_mural: "Living Mural", gold: "Gold", prism: "Prism",
};

/** The frame colour of each tier's plain card (v1, before the Skia effects). */
export const TIER_COLOR: Record<Tier, string> = {
  chalk: "#8E8E93", grip: "#30D158", iron: "#0A84FF", holo: "#BF5AF2", steel: "#C7CCD6",
  foil: "#64D2FF", mural: "#FF9F0A", living_mural: "#FF6B35", gold: "#FFD60A", prism: "#FF375F",
};

export const tierRank = (tier: Tier) => TIERS.indexOf(tier);

const LEVEL_TIER: Record<string, Tier> = {
  beginner: "grip", intermediate: "iron", advanced: "steel", expert: "mural", elite: "gold",
};

/** A skill's tier from its exercise level (spec 3.1); no level is Grip. */
export const tierOfLevel = (level: string | null | undefined): Tier =>
  (level && LEVEL_TIER[level]) || "grip";
```

- [ ] **Step 2: Write `types.ts`**

```ts
import type { WorkoutSource } from "../workout/source";
import type { Tier } from "./tiers";

export type BadgeKind = "skill" | "strength" | "consistency" | "smart";

/** What a badge measures; evaluate switches on `type`. */
export type BadgeSource =
  | { type: "skill"; exerciseId: string }
  | { type: "track"; trackId: string; exerciseId: string; metric: "load" | "reps" | "hold"; value: number }
  | { type: "workouts"; value: number }
  | { type: "no_gap"; value: number }
  | { type: "balanced" }
  | { type: "rpe"; value: number };

export type Badge = {
  /** URL-safe, stable: "skill-<exerciseId>", "pull-up-kg-20", "workouts-50" */
  id: string;
  kind: BadgeKind;
  name: string;
  /** One line for the detail page: "A pull-up with +20 kg, at least 1 rep" */
  rule: string;
  tier: Tier;
  /** Art ids to try in order; the first one with an image wins */
  art: string[];
  source: BadgeSource;
  /** Steps of one track, count or streak share a group; the grid shows the unlocked ones and the next */
  group?: string;
  /** Week-based (spec 3.3): unlocks when its last week ends, so it's never celebrated */
  quiet?: boolean;
};

export type EarnedBy = { workoutId: string; setId?: string };

export type BadgeState = {
  badge: Badge;
  /** ISO; null while locked */
  unlockedAt: string | null;
  earnedBy: EarnedBy | null;
  /** 0–1; 1 once unlocked */
  progress: number;
  /** The locked card's progress text: "90%", "5 / 12 wk", "tuck"; "" once unlocked */
  label: string;
};

/** A finished workout of any source (evaluate filters by source). */
export type FinishedWorkout = {
  id: string;
  startedAt: string;
  source: WorkoutSource;
  rpe: number | null;
};

/** A calendar event with the status of the workout or outcome on it, if any. */
export type EventRow = {
  start: string;
  presetId: number | null;
  title: string;
  /** finished | active | cancelled | sick | injured | rested | didnt_rest; undefined with no row */
  status: string | null;
};

/** A planned day after resolving its preset: rest days are kept so callers can see them. */
export type PlannedDay = { start: string; rest: boolean; status: string | null };
```

- [ ] **Step 3: Type-check and commit**

Run: `npx tsc --noEmit` — Expected: no output.

```bash
git add mobile/src/achievements/tiers.ts mobile/src/achievements/types.ts
git commit -m "$(printf 'feat: Add badge tiers and types\n\nChangelog: Feature')"
```

---

### Task 2: Catalogue

**Files:**
- Create: `mobile/src/achievements/catalogue.ts`
- Test: `mobile/src/achievements/__tests__/catalogue.test.ts`

Library ids (from `mobile/src/db/seed/exercises.json`): Pull-up `9b41d6e8-b97a-4ce0-8553-d35f21b20e7e`, Dip `4fe5cf00-ac7e-4f09-9257-981be6ab5567`, Push-up `b251c0be-5b58-488e-855c-dd8c68fd417c`, L-sit `022795d2-fb0a-454a-a753-c2df59291317`, Freestanding handstand `ec2f7509-3cc7-47eb-a85f-9d4b29152543`, Pistol squat `d6d4e589-9336-41b7-824f-019bc6b389e3` (per side). The library has 25 ladder goals.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "@jest/globals";
import { buildCatalogue, LIB } from "../catalogue";
import type { SelectExercise } from "../../db/types";

const ex = (p: Partial<SelectExercise> & { id: string; name: string }): SelectExercise =>
  ({ archived: false, progressions: null, level: null, muscles: null, gluteParts: null,
     equipment: null, instructions: null, ...p }) as SelectExercise;

describe("buildCatalogue", () => {
  it("makes a skill badge for every ladder goal, with its tier from level", () => {
    const goal = ex({ id: "g", name: "Tuck Lever", level: "elite" });
    const step = ex({ id: "s", name: "Hang", progressions: JSON.stringify([{ of: "g", step: 1 }]) });
    const skills = buildCatalogue([goal, step]).filter(b => b.kind === "skill");
    expect(skills).toHaveLength(1);
    expect(skills[0]).toMatchObject({ id: "skill-g", name: "Tuck Lever", tier: "gold", art: ["tuck-lever"] });
  });
  it("leaves out an archived goal", () => {
    const goal = ex({ id: "g", name: "Goal", archived: true });
    const step = ex({ id: "s", name: "Step", progressions: JSON.stringify([{ of: "g", step: 1 }]) });
    expect(buildCatalogue([goal, step]).filter(b => b.kind === "skill")).toHaveLength(0);
  });
  it("adds a track only when its exercise is there", () => {
    const pull = ex({ id: LIB.pullUp, name: "Pull-up" });
    const ids = buildCatalogue([pull]).filter(b => b.kind === "strength").map(b => b.id);
    expect(ids).toContain("pull-up-kg-20");
    expect(ids).toContain("pull-up-reps-15");
    expect(ids.some(id => id.startsWith("dip-"))).toBe(false);
  });
  it("gives a track its own art first, then the exercise's", () => {
    const pull = ex({ id: LIB.pullUp, name: "Pull-up" });
    const kg = buildCatalogue([pull]).find(b => b.id === "pull-up-kg-5")!;
    expect(kg.art).toEqual(["pull-up-weighted", "pull-up"]);
    expect(kg.group).toBe("pull-up-kg");
  });
  it("always has counts, streaks and the smart badges, streaks quiet", () => {
    const all = buildCatalogue([]);
    expect(all.filter(b => b.source.type === "workouts").map(b => b.tier))
      .toEqual(["chalk", "grip", "iron", "steel", "gold", "prism"]);
    expect(all.filter(b => b.source.type === "no_gap").every(b => b.quiet)).toBe(true);
    expect(all.find(b => b.id === "balanced-month")).toMatchObject({ tier: "holo", quiet: true });
    expect(all.find(b => b.id === "honest-effort")).toMatchObject({ tier: "iron" });
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `npx jest src/achievements/__tests__/catalogue.test.ts`
Expected: FAIL, "Cannot find module '../catalogue'".

- [ ] **Step 3: Write `catalogue.ts`**

```ts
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
  { id: "pull-up-kg", exerciseId: LIB.pullUp, metric: "load", art: ["pull-up-weighted", "pull-up"],
    steps: [[5, "chalk"], [10, "grip"], [20, "iron"], [30, "foil"], [40, "gold"], [50, "prism"]],
    name: v => `Pull-up +${v} kg`, rule: v => `A pull-up with +${v} kg, at least 1 rep` },
  { id: "dip-kg", exerciseId: LIB.dip, metric: "load", art: ["dip-weighted", "dip"],
    steps: [[5, "chalk"], [10, "grip"], [20, "iron"], [30, "foil"], [40, "gold"], [50, "prism"]],
    name: v => `Dip +${v} kg`, rule: v => `A dip with +${v} kg, at least 1 rep` },
  { id: "pull-up-reps", exerciseId: LIB.pullUp, metric: "reps", art: ["pull-up"],
    steps: [[5, "chalk"], [10, "grip"], [15, "iron"], [20, "steel"], [25, "gold"]],
    name: v => `${v} pull-ups`, rule: v => `${v} pull-ups in one set, no band or weight` },
  { id: "push-up-reps", exerciseId: LIB.pushUp, metric: "reps", art: ["push-up"],
    steps: [[10, "chalk"], [25, "grip"], [40, "iron"], [50, "steel"]],
    name: v => `${v} push-ups`, rule: v => `${v} push-ups in one set, no band or weight` },
  { id: "dip-reps", exerciseId: LIB.dip, metric: "reps", art: ["dip"],
    steps: [[10, "chalk"], [20, "iron"], [30, "steel"]],
    name: v => `${v} dips`, rule: v => `${v} dips in one set, no band or weight` },
  { id: "l-sit-hold", exerciseId: LIB.lSit, metric: "hold", art: ["l-sit"],
    steps: [[10, "grip"], [20, "iron"], [30, "steel"], [60, "gold"]],
    name: v => `L-sit ${v} s`, rule: v => `Hold an L-sit for ${v} s, no band or weight` },
  { id: "handstand-hold", exerciseId: LIB.handstand, metric: "hold", art: ["freestanding-handstand"],
    steps: [[10, "iron"], [30, "steel"], [60, "gold"]],
    name: v => `Handstand ${v} s`, rule: v => `Hold a freestanding handstand for ${v} s` },
  { id: "pistol-reps", exerciseId: LIB.pistol, metric: "reps", art: ["pistol-squat"],
    steps: [[1, "iron"], [5, "steel"], [10, "gold"]],
    name: v => `Pistol squat ×${v}`, rule: v => `${v} pistol squats on each side in one set` },
];

const WORKOUTS: [number, Tier][] = [[10, "chalk"], [25, "grip"], [50, "iron"], [100, "steel"], [250, "gold"], [500, "prism"]];
const NO_GAP: [number, Tier][] = [[4, "grip"], [8, "iron"], [12, "steel"], [26, "foil"], [52, "gold"]];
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
      source: { type: "track", trackId: t.id, exerciseId: t.exerciseId, metric: t.metric, value } as BadgeSource,
    }))
  );
};

/** Spec 3: the built-in badges, skills built from the exercises. */
export const buildCatalogue = (exercises: SelectExercise[]): Badge[] => [
  ...skillBadges(exercises),
  ...trackBadges(exercises),
  ...WORKOUTS.map(([value, tier]): Badge => ({
    id: `workouts-${value}`, kind: "consistency", name: `${value} workouts`,
    rule: `Finish ${value} workouts`, tier, art: ["workouts"], group: "workouts",
    source: { type: "workouts", value },
  })),
  ...NO_GAP.map(([value, tier]): Badge => ({
    id: `no-gap-${value}`, kind: "consistency", name: `${value}-week streak`,
    rule: `${value} weeks in a row without missing a planned training day`, tier,
    art: ["no-gap-weeks"], group: "no-gap", quiet: true, source: { type: "no_gap", value },
  })),
  { id: "balanced-month", kind: "smart", name: "Balanced month",
    rule: "4 weeks in a row with push and pull sets within 20% of each other", tier: "holo",
    art: ["balanced-month"], quiet: true, source: { type: "balanced" } },
  { id: "honest-effort", kind: "smart", name: "Honest effort",
    rule: `Rate how hard it was on ${RPE_STREAK} workouts in a row`, tier: "iron",
    art: ["honest-effort"], source: { type: "rpe", value: RPE_STREAK } },
];
```

This imports `artIdOf` from `./art`: write `art.ts` (Task 3, Step 1) now, before running the test.

- [ ] **Step 4: Run the test**

Run: `npx jest src/achievements/__tests__/catalogue.test.ts`
Expected: PASS (5 tests).

- [ ] **Step 5: Commit** (together with `art.ts` from Task 3, Step 1)

```bash
git add mobile/src/achievements/catalogue.ts mobile/src/achievements/art.ts mobile/src/achievements/__tests__/catalogue.test.ts
git commit -m "$(printf 'feat: Add the badge catalogue\n\nChangelog: Feature')"
```

---

### Task 3: Art registry

**Files:**
- Create: `mobile/src/achievements/art.ts`

React Native needs a literal `require()` per image, so each new image adds one line here.

- [ ] **Step 1: Write `art.ts`**

```ts
import type { ImageSourcePropType } from "react-native";
import type { IconName } from "../components/ui/Icon";
import type { BadgeKind } from "./types";

/** Cut-outs in mobile/assets/badges; add a line when a new image lands (docs/badge-art-prompts.md). */
const ART: Record<string, ImageSourcePropType> = {
  "pull-up": require("../../assets/badges/pull-up.png"),
  "push-up": require("../../assets/badges/push-up.png"),
  dip: require("../../assets/badges/dip.png"),
  "l-sit": require("../../assets/badges/l-sit.png"),
};

/** "Freestanding HSPU" → "freestanding-hspu": the art id of an exercise name. */
export const artIdOf = (name: string) =>
  name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

/** The first art id that has an image, or null (the card shows the kind's icon). */
export const artFor = (ids: string[]): ImageSourcePropType | null => {
  for (const id of ids) if (ART[id]) return ART[id];
  return null;
};

/** Spec 6's fallback, from the app's own icon set. */
export const FALLBACK_ICON: Record<BadgeKind, IconName> = {
  skill: "step",
  strength: "barbell",
  consistency: "flame",
  smart: "scale",
};
```

- [ ] **Step 2: Type-check**

Run: `npx tsc --noEmit` — Expected: no output. (Committed with Task 2.)

---

### Task 4: Week helpers

**Files:**
- Create: `mobile/src/achievements/weeks.ts`
- Test: `mobile/src/achievements/__tests__/weeks.test.ts`

Dates in tests are local noon so the day can't move across a time zone (same as `weeklyVolume.test.ts`).

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "@jest/globals";
import { balancedWeeks, noGapWeeks, plannedDays } from "../weeks";
import type { SelectPreset } from "../../db/types";
import type { ProgressExercise, ProgressSet } from "../../workout/progress/types";

const at = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12).toISOString();
const preset = (id: number, title: string, archived = false) =>
  ({ id, title, archived, color: "#fff", locked: false, pinned: false, position: 0 }) as SelectPreset;
const presets = [preset(1, "Rest"), preset(2, "Pull day"), preset(3, "Old", true)];

describe("plannedDays", () => {
  it("resolves by id, by title for old events, drops unknown presets, marks rest", () => {
    const days = plannedDays(
      [
        { start: at(2026, 1, 5), presetId: 2, title: "x", status: "finished" },
        { start: at(2026, 1, 6), presetId: null, title: "Pull day", status: null },
        { start: at(2026, 1, 7), presetId: null, title: "Old", status: null },
        { start: at(2026, 1, 8), presetId: 1, title: "Rest", status: "didnt_rest" },
      ],
      presets
    );
    expect(days.map(d => [d.rest, d.status])).toEqual([[false, "finished"], [false, null], [true, "didnt_rest"]]);
  });
});

// Mondays: 2026-01-05, 01-12, 01-19, 01-26
const day = (y: number, m: number, d: number, status: string | null, rest = false) => ({ start: at(y, m, d), rest, status });

describe("noGapWeeks", () => {
  const now = new Date(2026, 1, 2, 12); // Mon 2 Feb: every January week has ended
  it("judges each ended week with training days, oldest first", () => {
    const weeks = noGapWeeks(
      [day(2026, 1, 5, "finished"), day(2026, 1, 13, "cancelled"), day(2026, 1, 27, "finished"), day(2026, 2, 2, "finished")],
      [], now
    );
    expect(weeks.map(w => w.ok)).toEqual([true, false, true]); // week of 19 Jan has none; 2 Feb hasn't ended
  });
  it("lets sick or injured excuse a day, also inside a long injury", () => {
    const weeks = noGapWeeks(
      [day(2026, 1, 5, "sick"), day(2026, 1, 13, null), day(2026, 1, 14, "finished")],
      [{ startedAt: at(2026, 1, 12), status: "injured", note: null, finishedAt: at(2026, 1, 13) }],
      now
    );
    expect(weeks.map(w => w.ok)).toEqual([true, true]);
  });
  it("ignores rest days whatever their outcome", () => {
    const weeks = noGapWeeks([day(2026, 1, 5, "finished"), day(2026, 1, 6, "didnt_rest", true)], [], now);
    expect(weeks.map(w => w.ok)).toEqual([true]);
  });
  it("breaks on a training day with no outcome", () => {
    expect(noGapWeeks([day(2026, 1, 5, null)], [], now).map(w => w.ok)).toEqual([false]);
  });
});

describe("balancedWeeks", () => {
  const ex = (id: string, pattern: string) =>
    [id, { id, name: id, pattern, kind: "reps", perSide: false, loadStyle: "bodyweight" } as ProgressExercise] as const;
  const exercises = new Map<string, ProgressExercise>([ex("pull", "vertical_pull"), ex("dip", "vertical_push")]);
  let n = 0;
  const set = (exerciseId: string, y: number, m: number, d: number, source: ProgressSet["source"] = "app"): ProgressSet => ({
    setId: `s${++n}`, workoutId: `w${y}${m}${d}`, exerciseId, startedAt: at(y, m, d), source, segments: [],
  });
  it("is ok when the smaller side is at least 80% of the larger and both ≥ 1", () => {
    const sets = [
      ...Array.from({ length: 5 }, () => set("pull", 2026, 1, 6)), ...Array.from({ length: 4 }, () => set("dip", 2026, 1, 7)),
      ...Array.from({ length: 5 }, () => set("pull", 2026, 1, 13)), ...Array.from({ length: 3 }, () => set("dip", 2026, 1, 14)),
      set("pull", 2026, 1, 27), set("dip", 2026, 1, 27, "log"),
    ];
    const weeks = balancedWeeks(sets, exercises, new Date(2026, 1, 2, 12));
    // 5/4 ok, 5/3 not, 19 Jan empty, 26 Jan: the dip is a log result so push is 0
    expect(weeks.map(w => w.ok)).toEqual([true, false, false, false]);
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `npx jest src/achievements/__tests__/weeks.test.ts` — Expected: FAIL, module not found.

- [ ] **Step 3: Write `weeks.ts`**

```ts
import { addDays, addWeeks, differenceInCalendarDays, format, startOfWeek } from "date-fns";
import type { SelectPreset } from "../db/types";
import type { Outcome } from "../workout/progress/chart";
import type { ProgressExercise, ProgressSet } from "../workout/progress/types";
import { resolveEventPreset } from "../workout/planWorkout";
import { isRestPreset } from "../utils/presets";
import type { EventRow, PlannedDay } from "./types";

const monday = (d: Date) => startOfWeek(d, { weekStartsOn: 1 });
const dayKey = (d: Date) => format(d, "yyyy-MM-dd");

/**
 * Calendar events whose preset resolves (by id, or by title for old events among presets that
 * aren't archived), each marked rest or training. Events with no preset are left out.
 */
export const plannedDays = (events: EventRow[], presets: SelectPreset[]): PlannedDay[] =>
  events.flatMap(e => {
    const preset = resolveEventPreset(e, presets);
    return preset ? [{ start: e.start, rest: isRestPreset(preset), status: e.status }] : [];
  });

/** Days covered by a sick or injured outcome, from its start to its finishedAt. */
const illDays = (illness: Outcome[]) => {
  const days = new Set<string>();
  for (const o of illness) {
    const start = new Date(o.startedAt);
    const n = o.finishedAt ? Math.max(differenceInCalendarDays(new Date(o.finishedAt), start), 0) + 1 : 1;
    for (let i = 0; i < n; i++) days.add(dayKey(addDays(start, i)));
  }
  return days;
};

export type JudgedWeek = { weekStart: Date; weekEnd: Date; ok: boolean };

/**
 * Spec 3.3: ended Monday–Sunday weeks that have planned training days, oldest first. A week is
 * ok when every training day finished, or was sick or injured. Rest days don't count either way.
 */
export const noGapWeeks = (planned: PlannedDay[], illness: Outcome[], now: Date): JudgedWeek[] => {
  const ill = illDays(illness);
  const weeks = new Map<number, boolean>();
  for (const p of planned) {
    if (p.rest) continue;
    const d = new Date(p.start);
    const start = monday(d).getTime();
    if (addWeeks(new Date(start), 1).getTime() > now.getTime()) continue;
    const excused = p.status === "finished" || p.status === "sick" || p.status === "injured" || ill.has(dayKey(d));
    weeks.set(start, (weeks.get(start) ?? true) && excused);
  }
  return [...weeks.entries()]
    .sort(([a], [b]) => a - b)
    .map(([start, ok]) => ({ weekStart: new Date(start), weekEnd: addWeeks(new Date(start), 1), ok }));
};

const PUSH = ["vertical_push", "horizontal_push"];
const PULL = ["vertical_pull", "horizontal_pull"];

/**
 * Spec 3.4: every ended week from the first set's week on (empty weeks included), ok when push
 * and pull working sets are both ≥ 1 and the smaller is ≥ 80% of the larger. Log results don't count.
 */
export const balancedWeeks = (
  sets: ProgressSet[],
  exercises: Map<string, ProgressExercise>,
  now: Date
): JudgedWeek[] => {
  const counts = new Map<number, { push: number; pull: number }>();
  for (const s of sets) {
    if (s.source === "log") continue;
    const pattern = exercises.get(s.exerciseId)?.pattern ?? "";
    const side = PUSH.includes(pattern) ? "push" : PULL.includes(pattern) ? "pull" : null;
    if (!side) continue;
    const key = monday(new Date(s.startedAt)).getTime();
    const c = counts.get(key) ?? { push: 0, pull: 0 };
    c[side]++;
    counts.set(key, c);
  }
  const first = sets.find(s => s.source !== "log");
  if (!first) return [];
  const out: JudgedWeek[] = [];
  for (let w = monday(new Date(first.startedAt)); addWeeks(w, 1).getTime() <= now.getTime(); w = addWeeks(w, 1)) {
    const c = counts.get(w.getTime()) ?? { push: 0, pull: 0 };
    const lo = Math.min(c.push, c.pull);
    const hi = Math.max(c.push, c.pull);
    out.push({ weekStart: w, weekEnd: addWeeks(w, 1), ok: lo >= 1 && lo >= 0.8 * hi });
  }
  return out;
};
```

- [ ] **Step 4: Run the test**

Run: `npx jest src/achievements/__tests__/weeks.test.ts` — Expected: PASS (6 tests).

- [ ] **Step 5: Commit**

```bash
git add mobile/src/achievements/weeks.ts mobile/src/achievements/__tests__/weeks.test.ts
git commit -m "$(printf 'feat: Judge no-gap and balanced weeks\n\nChangelog: Feature')"
```

---

### Task 5: Evaluate

**Files:**
- Create: `mobile/src/achievements/evaluate.ts`
- Test: `mobile/src/achievements/__tests__/evaluate.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "@jest/globals";
import { buildCatalogue, LIB } from "../catalogue";
import { evaluate, type EvaluateInput } from "../evaluate";
import type { SelectExercise } from "../../db/types";
import type { ProgressSet } from "../../workout/progress/types";
import type { SegmentDraft } from "../../workout/types";

const at = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12).toISOString();
const ex = (p: Partial<SelectExercise> & { id: string; name: string }): SelectExercise =>
  ({ archived: false, progressions: null, level: null, pattern: "other", ...p }) as SelectExercise;
const seg = (p: Partial<SegmentDraft>): SegmentDraft =>
  ({ kind: "full", side: "both", reps: null, seconds: null, loadKg: null, bands: [], ...p });
let n = 0;
const set = (exerciseId: string, date: string, segs: Partial<SegmentDraft>[], source: ProgressSet["source"] = "app"): ProgressSet =>
  ({ setId: `s${++n}`, workoutId: `w-${date}`, exerciseId, startedAt: date, source, segments: segs.map(seg) });

const goal = ex({ id: "fl", name: "Front lever", level: "expert" });
const tuck = ex({ id: "tuck", name: "Tuck lever", progressions: JSON.stringify([{ of: "fl", step: 1 }]) });
const adv = ex({ id: "adv", name: "Advanced tuck", progressions: JSON.stringify([{ of: "fl", step: 2 }]) });
const pull = ex({ id: LIB.pullUp, name: "Pull-up", pattern: "vertical_pull" });
const exercises = [goal, tuck, adv, pull];

const run = (p: Partial<EvaluateInput>) => {
  const input: EvaluateInput = {
    badges: buildCatalogue(exercises), sets: [], bands: new Map(), exercises,
    workouts: [], planned: [], illness: [], now: new Date(2027, 0, 1, 12), ...p,
  };
  return new Map(evaluate(input).map(s => [s.badge.id, s]));
};

describe("evaluate", () => {
  it("unlocks a skill on its first working set, with the expert tier", () => {
    const s = run({ sets: [set("fl", at(2026, 3, 1), [{ seconds: 2 }]), set("fl", at(2026, 4, 1), [{ seconds: 5 }])] }).get("skill-fl")!;
    expect(s).toMatchObject({ unlockedAt: at(2026, 3, 1), progress: 1, label: "" });
    expect(s.badge.tier).toBe("mural");
    expect(s.earnedBy?.workoutId).toBe(`w-${at(2026, 3, 1)}`);
  });
  it("shows a locked skill's highest step: step 1 of 2 → 1 / 3", () => {
    const s = run({ sets: [set("tuck", at(2026, 3, 1), [{ seconds: 10 }])] }).get("skill-fl")!;
    expect(s.unlockedAt).toBeNull();
    expect(s.progress).toBeCloseTo(1 / 3);
    expect(s.label).toBe("Tuck lever");
  });
  it("dates each track step from history", () => {
    const states = run({
      sets: [
        set(LIB.pullUp, at(2026, 1, 1), [{ reps: 3, loadKg: 5 }]),
        set(LIB.pullUp, at(2026, 2, 1), [{ reps: 1, loadKg: 12 }]),
        set(LIB.pullUp, at(2026, 3, 1), [{ reps: 0, loadKg: 25 }]),
      ],
    });
    expect(states.get("pull-up-kg-5")!.unlockedAt).toBe(at(2026, 1, 1));
    expect(states.get("pull-up-kg-10")!.unlockedAt).toBe(at(2026, 2, 1));
    expect(states.get("pull-up-kg-20")!).toMatchObject({ unlockedAt: null, progress: 0.6, label: "+12 / +20 kg" });
  });
  it("counts log results for tracks", () => {
    const s = run({ sets: [set(LIB.pullUp, at(2026, 1, 1), [{ reps: 5 }], "log")] }).get("pull-up-reps-5")!;
    expect(s.unlockedAt).toBe(at(2026, 1, 1));
  });
  it("counts app and Notion workouts, not log results", () => {
    const workouts = [
      ...Array.from({ length: 9 }, (_, i) => ({ id: `a${i}`, startedAt: at(2026, 1, i + 1), source: "app" as const, rpe: null })),
      { id: "log", startedAt: at(2026, 1, 20), source: "log" as const, rpe: null },
      { id: "tenth", startedAt: at(2026, 1, 21), source: "notion" as const, rpe: null },
    ];
    expect(run({ workouts }).get("workouts-10")).toMatchObject({ unlockedAt: at(2026, 1, 21), earnedBy: { workoutId: "tenth" } });
    expect(run({ workouts: workouts.slice(0, 9) }).get("workouts-10")).toMatchObject({ progress: 0.9, label: "9 / 10" });
  });
  it("unlocks a 4-week streak when its 4th week ends, earned by that week's last workout", () => {
    // Mondays 5, 12, 19, 26 Jan 2026
    const planned = [5, 12, 19, 26].map(d => ({ start: at(2026, 1, d), rest: false, status: "finished" }));
    const workouts = [5, 12, 19, 26, 28].map(d => ({ id: `w${d}`, startedAt: at(2026, 1, d), source: "app" as const, rpe: null }));
    const s = run({ planned, workouts }).get("no-gap-4")!;
    // The Sunday the 4th week ends, at its last millisecond
    expect(s.unlockedAt).toBe(new Date(new Date(2026, 1, 2).getTime() - 1).toISOString());
    expect(s.earnedBy).toEqual({ workoutId: "w28" });
    expect(run({ planned: planned.slice(0, 3), workouts }).get("no-gap-4")).toMatchObject({ progress: 0.75, label: "3 / 4 wk" });
  });
  it("unlocks Honest effort on the 20th rated app workout in a row", () => {
    const rated = (i: number, rpe: number | null) => ({ id: `r${i}`, startedAt: at(2026, 1, 1 + i), source: "app" as const, rpe });
    const workouts = [rated(0, 7), rated(1, null), ...Array.from({ length: 20 }, (_, i) => rated(i + 2, 6))];
    expect(run({ workouts }).get("honest-effort")).toMatchObject({ unlockedAt: at(2026, 1, 22), earnedBy: { workoutId: "r21" } });
    expect(run({ workouts: workouts.slice(0, 12) }).get("honest-effort")).toMatchObject({ progress: 0.5, label: "10 / 20" });
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `npx jest src/achievements/__tests__/evaluate.test.ts` — Expected: FAIL, module not found.

- [ ] **Step 3: Write `evaluate.ts`**

```ts
import type { SelectExercise } from "../db/types";
import type { ExerciseKind, LoadStyle } from "../db/types";
import { laddersFor } from "../workout/progressions";
import { setValues } from "../workout/progress/assist";
import type { Outcome } from "../workout/progress/chart";
import type { BandInfo, ProgressExercise, ProgressSet, SetValues } from "../workout/progress/types";
import type { Badge, BadgeState, EarnedBy, FinishedWorkout, PlannedDay } from "./types";
import { balancedWeeks, noGapWeeks, type JudgedWeek } from "./weeks";

export type EvaluateInput = {
  badges: Badge[];
  /** Progress's working sets, any source, oldest first */
  sets: ProgressSet[];
  bands: Map<string, BandInfo>;
  exercises: SelectExercise[];
  /** Every finished workout, any source */
  workouts: FinishedWorkout[];
  planned: PlannedDay[];
  /** Sick and injured outcomes */
  illness: Outcome[];
  now: Date;
};

const locked = (badge: Badge, progress: number, label: string): BadgeState => ({
  badge, unlockedAt: null, earnedBy: null, progress: Math.max(0, Math.min(progress, 0.99)), label,
});
const unlocked = (badge: Badge, unlockedAt: string, earnedBy: EarnedBy | null): BadgeState => ({
  badge, unlockedAt, earnedBy, progress: 1, label: "",
});

const METRIC = {
  load: (v: SetValues) => v.kg,
  reps: (v: SetValues) => v.reps,
  hold: (v: SetValues) => v.seconds,
};
const UNIT = { load: (n: number) => `+${n}`, reps: (n: number) => `${n}`, hold: (n: number) => `${n}` };
const SUFFIX = { load: " kg", reps: "", hold: " s" };

/** A run of ok weeks reaching `target`: unlock when its last week ends. */
const weekRun = (badge: Badge, weeks: JudgedWeek[], target: number, workouts: FinishedWorkout[]) => {
  let run = 0;
  for (const w of weeks) {
    run = w.ok ? run + 1 : 0;
    if (run === target) {
      const inWeek = workouts.filter(x => {
        const t = Date.parse(x.startedAt);
        return t >= w.weekStart.getTime() && t < w.weekEnd.getTime();
      });
      const last = inWeek.at(-1);
      // The Sunday the week ends (spec 3.3), its last millisecond
      return unlocked(badge, new Date(w.weekEnd.getTime() - 1).toISOString(), last ? { workoutId: last.id } : null);
    }
  }
  return locked(badge, run / target, `${run} / ${target} wk`);
};

/** Spec 4: one state per badge, in the badges' order. Pure. */
export const evaluate = (input: EvaluateInput): BadgeState[] => {
  const { badges, sets, bands, exercises, workouts, planned, illness, now } = input;
  const byExercise = new Map<string, ProgressSet[]>();
  for (const s of sets) byExercise.set(s.exerciseId, [...(byExercise.get(s.exerciseId) ?? []), s]);
  const values = new Map<string, { s: ProgressSet; v: SetValues }[]>();
  const valuesOf = (exerciseId: string) => {
    if (!values.has(exerciseId))
      values.set(exerciseId, (byExercise.get(exerciseId) ?? []).map(s => ({ s, v: setValues(s.segments, bands) })));
    return values.get(exerciseId)!;
  };
  const counted = workouts
    .filter(w => w.source === "app" || w.source === "notion")
    .sort((a, b) => a.startedAt.localeCompare(b.startedAt));
  const appWorkouts = counted.filter(w => w.source === "app");
  const progressExercises = new Map<string, ProgressExercise>(
    exercises.map(e => [e.id, { id: e.id, name: e.name, pattern: e.pattern, kind: e.kind as ExerciseKind,
      perSide: e.perSide, loadStyle: e.loadStyle as LoadStyle }])
  );
  let noGap: JudgedWeek[] | null = null;
  let balanced: JudgedWeek[] | null = null;

  return badges.map(badge => {
    const src = badge.source;
    switch (src.type) {
      case "skill": {
        const first = byExercise.get(src.exerciseId)?.[0];
        if (first) return unlocked(badge, first.startedAt, { workoutId: first.workoutId, setId: first.setId });
        const goal = exercises.find(e => e.id === src.exerciseId);
        const ladder = goal ? laddersFor(goal, exercises).find(l => l.goal.id === goal.id) : undefined;
        const steps = ladder ? ladder.steps.slice(0, -1) : [];
        let best = -1;
        steps.forEach((e, i) => { if (byExercise.has(e.id)) best = i; });
        return locked(badge, (best + 1) / (steps.length + 1), best >= 0 ? steps[best].name : "Not started");
      }
      case "track": {
        const read = METRIC[src.metric];
        const hit = valuesOf(src.exerciseId).find(x => (read(x.v) ?? -Infinity) >= src.value);
        if (hit) return unlocked(badge, hit.s.startedAt, { workoutId: hit.s.workoutId, setId: hit.s.setId });
        const best = Math.max(0, ...valuesOf(src.exerciseId).map(x => read(x.v) ?? 0));
        const fmt = UNIT[src.metric];
        return locked(badge, best / src.value, `${fmt(best)} / ${fmt(src.value)}${SUFFIX[src.metric]}`);
      }
      case "workouts": {
        const nth = counted[src.value - 1];
        if (nth) return unlocked(badge, nth.startedAt, { workoutId: nth.id });
        return locked(badge, counted.length / src.value, `${counted.length} / ${src.value}`);
      }
      case "no_gap":
        noGap ??= noGapWeeks(planned, illness, now);
        return weekRun(badge, noGap, src.value, counted);
      case "balanced":
        balanced ??= balancedWeeks(sets, progressExercises, now);
        return weekRun(badge, balanced, 4, counted);
      case "rpe": {
        let run = 0;
        for (const w of appWorkouts) {
          run = w.rpe != null ? run + 1 : 0;
          if (run === src.value) return unlocked(badge, w.startedAt, { workoutId: w.id });
        }
        return locked(badge, run / src.value, `${run} / ${src.value}`);
      }
    }
  });
};
```

- [ ] **Step 4: Run the tests**

Run: `npx jest src/achievements` — Expected: PASS (all files).

- [ ] **Step 5: Commit**

```bash
git add mobile/src/achievements/evaluate.ts mobile/src/achievements/__tests__/evaluate.test.ts
git commit -m "$(printf 'feat: Evaluate badges from history\n\nChangelog: Feature')"
```

---

### Task 6: Grid helpers

**Files:**
- Create: `mobile/src/achievements/grid.ts`
- Test: `mobile/src/achievements/__tests__/grid.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "@jest/globals";
import { groupStates, isNew, nextClosest, unlockedCount, visible } from "../grid";
import type { Badge, BadgeState } from "../types";

const badge = (id: string, p: Partial<Badge> = {}): Badge =>
  ({ id, kind: "strength", name: id, rule: "", tier: "grip", art: [], source: { type: "balanced" }, ...p });
const st = (id: string, unlockedAt: string | null, progress: number, p: Partial<Badge> = {}, workoutId = "w"): BadgeState =>
  ({ badge: badge(id, p), unlockedAt, earnedBy: unlockedAt ? { workoutId } : null, progress, label: "" });

describe("grid", () => {
  it("shows a group's unlocked steps and only its next locked step", () => {
    const g = { group: "t" };
    const states = [st("t5", "2026-01-01", 1, g), st("t10", null, 0.8, g), st("t20", null, 0.4, g), st("x", null, 0.1)];
    expect(visible(states).map(s => s.badge.id)).toEqual(["t5", "t10", "x"]);
  });
  it("orders unlocked newest first, then locked by progress", () => {
    const states = [st("a", "2026-01-01", 1), st("b", null, 0.2), st("c", "2026-03-01", 1), st("d", null, 0.9)];
    expect(groupStates(states).map(s => s.badge.id)).toEqual(["c", "a", "d", "b"]);
  });
  it("counts every step, and picks the closest visible locked badge", () => {
    const states = [st("a", "2026-01-01", 1), st("b", null, 0.2), st("c", null, 0.7)];
    expect(unlockedCount(states)).toEqual({ unlocked: 1, total: 3 });
    expect(nextClosest(states)?.badge.id).toBe("c");
  });
  it("is new only when earned by this workout and not quiet", () => {
    expect(isNew(st("a", "2026-01-01", 1, {}, "w1"), "w1")).toBe(true);
    expect(isNew(st("a", "2026-01-01", 1, {}, "w0"), "w1")).toBe(false);
    expect(isNew(st("a", "2026-01-01", 1, { quiet: true }, "w1"), "w1")).toBe(false);
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `npx jest src/achievements/__tests__/grid.test.ts` — Expected: FAIL, module not found.

- [ ] **Step 3: Write `grid.ts`**

```ts
import { tierRank } from "./tiers";
import type { BadgeKind, BadgeState } from "./types";

export const KIND_ORDER: BadgeKind[] = ["skill", "strength", "consistency", "smart"];
export const KIND_TITLE: Record<BadgeKind, string> = {
  skill: "Skill unlocks", strength: "Strength", consistency: "Consistency", smart: "Smart training",
};

/** Spec 2.2: a group's unlocked steps plus its first locked one; ungrouped badges always show. */
export const visible = (states: BadgeState[]) => {
  const shownNext = new Set<string>();
  return states.filter(s => {
    const g = s.badge.group;
    if (!g || s.unlockedAt) return true;
    if (shownNext.has(g)) return false;
    shownNext.add(g);
    return true;
  });
};

/** Unlocked first, newest first; then locked, highest progress first. */
export const groupStates = (states: BadgeState[]) =>
  [...states].sort((a, b) => {
    if (a.unlockedAt && b.unlockedAt) return b.unlockedAt.localeCompare(a.unlockedAt);
    if (a.unlockedAt) return -1;
    if (b.unlockedAt) return 1;
    return b.progress - a.progress;
  });

/** "n of m unlocked" counts every step of every badge. */
export const unlockedCount = (states: BadgeState[]) => ({
  unlocked: states.filter(s => s.unlockedAt).length,
  total: states.length,
});

/** The visible locked badge with the most progress, for the Progress tab card. */
export const nextClosest = (states: BadgeState[]) =>
  groupStates(visible(states).filter(s => !s.unlockedAt))[0] ?? null;

/** The newest unlocks, newest first. */
export const newest = (states: BadgeState[], n: number) =>
  groupStates(states.filter(s => s.unlockedAt)).slice(0, n);

/** Unlocked by `workoutId` (spec 4 "New"); week-based badges never are. */
export const isNew = (s: BadgeState, workoutId: string) =>
  !s.badge.quiet && s.unlockedAt != null && s.earnedBy?.workoutId === workoutId;

/** Highest tier first. */
export const byTier = (states: BadgeState[]) =>
  [...states].sort((a, b) => tierRank(b.badge.tier) - tierRank(a.badge.tier));
```

- [ ] **Step 4: Run the tests**

Run: `npx jest src/achievements` — Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add mobile/src/achievements/grid.ts mobile/src/achievements/__tests__/grid.test.ts
git commit -m "$(printf 'feat: Add badge grid helpers\n\nChangelog: Feature')"
```

---

### Task 7: Loading from the DB

**Files:**
- Create: `mobile/src/db/achievements.ts`
- Create: `mobile/src/achievements/load.ts`
- Create: `mobile/src/hooks/useAchievements.ts`

- [ ] **Step 1: Write `src/db/achievements.ts`**

```ts
import { asc, eq } from "drizzle-orm";
import { db } from "../../app/_layout";
import type { EventRow, FinishedWorkout } from "../achievements/types";
import type { WorkoutSource } from "../workout/source";
import { eventsTable, workoutsTable } from "./schema";

/** Every finished workout, oldest first, any source. */
export const loadFinishedWorkouts = async (): Promise<FinishedWorkout[]> =>
  (
    await db
      .select({ id: workoutsTable.id, startedAt: workoutsTable.startedAt, source: workoutsTable.source, rpe: workoutsTable.rpe })
      .from(workoutsTable)
      .where(eq(workoutsTable.status, "finished"))
      .orderBy(asc(workoutsTable.startedAt))
  ).map(r => ({ ...r, source: r.source as WorkoutSource }));

/** Every calendar event with the status of the workout or outcome on it (null when none). */
export const loadEventRows = async (): Promise<EventRow[]> =>
  db
    .select({ start: eventsTable.start, presetId: eventsTable.presetId, title: eventsTable.title, status: workoutsTable.status })
    .from(eventsTable)
    .leftJoin(workoutsTable, eq(workoutsTable.eventId, eventsTable.id));
```

- [ ] **Step 2: Write `src/achievements/load.ts`**

```ts
import { loadEquipment } from "../db/equipment";
import { loadEventRows, loadFinishedWorkouts } from "../db/achievements";
import { loadExercises } from "../db/exercises";
import { loadPresets } from "../db/presets";
import { loadIllness, loadProgressSets } from "../db/progressHistory";
import { buildCatalogue } from "./catalogue";
import { evaluate } from "./evaluate";
import { plannedDays } from "./weeks";

/** Loads every input and evaluates the badges. Sets and exercises come back for the detail page. */
export const loadAchievements = async (now = new Date()) => {
  const [sets, exercises, equipment, workouts, events, presets, illness] = await Promise.all([
    loadProgressSets(), loadExercises(), loadEquipment(), loadFinishedWorkouts(), loadEventRows(), loadPresets(), loadIllness(),
  ]);
  const bands = new Map(equipment.map(b => [b.id, { id: b.id, name: b.name, assistKg: b.assistKg, strength: b.strength }]));
  const planned = plannedDays(events, presets);
  const states = evaluate({
    badges: buildCatalogue(exercises),
    sets, bands, exercises, workouts,
    planned,
    illness: illness.filter(o => o.status === "sick" || o.status === "injured"),
    now,
  });
  return { states, sets, exercises };
};

export type Achievements = Awaited<ReturnType<typeof loadAchievements>>;
```

- [ ] **Step 3: Write `src/hooks/useAchievements.ts`** (same pattern as `useProgress.ts`)

```ts
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { type Achievements, loadAchievements } from "../achievements/load";

/** Evaluates the badges whenever the screen gains focus. */
export const useAchievements = () => {
  const [data, setData] = useState<Achievements | null>(null);
  useFocusEffect(
    useCallback(() => {
      let live = true;
      loadAchievements()
        .then(d => live && setData(d))
        .catch(e => console.warn("Achievements failed to load", e));
      return () => {
        live = false;
      };
    }, [])
  );
  return data;
};
```

- [ ] **Step 4: Type-check and commit**

Run: `npx tsc --noEmit` — Expected: no output. If `Outcome`'s `status` type rejects the `illness.filter` comparison, check `src/workout/progress/chart.ts` for the `Outcome` type and adjust the filter only.

```bash
git add mobile/src/db/achievements.ts mobile/src/achievements/load.ts mobile/src/hooks/useAchievements.ts
git commit -m "$(printf 'feat: Load achievements from history\n\nChangelog: Feature')"
```

---

### Task 8: BadgeCard

**Files:**
- Create: `mobile/src/components/badges/BadgeCard.tsx`

Card ratio is 1024 : 1434 (spec 6). Locked: greyscale (RN 0.88's `filter` style, Android) at 40% opacity.

- [ ] **Step 1: Write the component**

```tsx
import { LinearGradient } from "expo-linear-gradient";
import React from "react";
import { Image, View } from "react-native";
import { artFor, FALLBACK_ICON } from "../../achievements/art";
import { TIER_COLOR } from "../../achievements/tiers";
import type { BadgeState } from "../../achievements/types";
import { P } from "../P";
import { Icon } from "../ui/Icon";

export type BadgeSize = "thumb" | "grid" | "large";
const RATIO = 1434 / 1024;
const BORDER: Record<BadgeSize, number> = { thumb: 2, grid: 2, large: 3 };

/** A badge card: tier frame, art on a dark gradient, the name on large cards. Static (v1). */
export const BadgeCard = ({ state, size, width }: { state: BadgeState; size: BadgeSize; width: number }) => {
  const { badge, unlockedAt } = state;
  const art = artFor(badge.art);
  const color = TIER_COLOR[badge.tier];
  const height = Math.round(width * RATIO);
  const lockedStyle = unlockedAt ? null : { opacity: 0.4, filter: [{ grayscale: 1 }] as const };
  return (
    <View
      style={[{ width, height, borderRadius: size === "thumb" ? 8 : 14, borderWidth: BORDER[size], borderColor: color, overflow: "hidden" }, lockedStyle]}
      accessibilityLabel={`${badge.name}${unlockedAt ? "" : ", locked"}`}
    >
      <LinearGradient colors={["#2c2c2b", "#121212"]} style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        {art ? (
          <Image source={art} style={{ width: width * 0.92, height: width * 0.92 }} resizeMode="contain" />
        ) : (
          <Icon name={FALLBACK_ICON[badge.kind]} size={width * 0.4} color="#FFFFFF" />
        )}
        {size === "large" && (
          <View className="absolute bottom-0 left-0 right-0 px-3 py-2" style={{ backgroundColor: "rgba(0,0,0,0.55)" }}>
            <P className="text-[17px] text-center" fontFamily="Rubik-SemiBold" numberOfLines={1}>
              {badge.name}
            </P>
          </View>
        )}
      </LinearGradient>
    </View>
  );
};
```

- [ ] **Step 2: Type-check and commit**

Run: `npx tsc --noEmit` — Expected: no output. If the `filter` style is rejected by the RN types, cast `lockedStyle` to `object` and keep the opacity.

```bash
git add mobile/src/components/badges/BadgeCard.tsx
git commit -m "$(printf 'feat: Add the badge card\n\nChangelog: Feature')"
```

---

### Task 9: Achievements page and detail page

**Files:**
- Create: `mobile/app/achievements/index.tsx`
- Create: `mobile/app/achievements/[id].tsx`
- Modify: `mobile/app/_layout.tsx:190-191` (add two `Stack.Screen`s after `progress/latest`)

- [ ] **Step 1: Register the screens** in `app/_layout.tsx`, after the `progress/latest` line:

```tsx
                  <Stack.Screen name="achievements/index" options={{ headerShown: false }} />
                  <Stack.Screen name="achievements/[id]" options={{ headerShown: false }} />
```

- [ ] **Step 2: Write `app/achievements/index.tsx`**

```tsx
import { format } from "date-fns";
import { router } from "expo-router";
import React from "react";
import { Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { groupStates, KIND_ORDER, KIND_TITLE, unlockedCount, visible } from "../../src/achievements/grid";
import { P } from "../../src/components/P";
import { BadgeCard } from "../../src/components/badges/BadgeCard";
import { ScreenHeader } from "../../src/components/ui/ScreenHeader";
import { useAchievements } from "../../src/hooks/useAchievements";

export default function AchievementsScreen() {
  const data = useAchievements();
  const { width } = useWindowDimensions();
  const cardWidth = Math.floor((width - 32 - 16) / 3);
  if (!data) return <SafeAreaView className="flex-1 bg-background" />;
  const { unlocked, total } = unlockedCount(data.states);

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <ScreenHeader title="Achievements" />
      <ScrollView contentContainerClassName="px-4 pb-10">
        <P className="text-[15px] text-[#a1a1a6] text-center mb-4">{`${unlocked} of ${total} unlocked`}</P>
        {KIND_ORDER.map(kind => {
          const all = data.states.filter(s => s.badge.kind === kind);
          if (!all.length) return null;
          const c = unlockedCount(all);
          return (
            <View key={kind} className="mb-6">
              <View className="flex-row justify-between mb-2.5">
                <P className="text-[13px] text-[#8e8e93] uppercase" style={{ letterSpacing: 0.8 }}>{KIND_TITLE[kind]}</P>
                <P className="text-[13px] text-[#8e8e93]">{`${c.unlocked} / ${c.total}`}</P>
              </View>
              <View className="flex-row flex-wrap gap-2">
                {groupStates(visible(all)).map(s => (
                  <Pressable
                    key={s.badge.id}
                    accessibilityRole="button"
                    onPress={() => router.push({ pathname: "/achievements/[id]", params: { id: s.badge.id } })}
                    style={{ width: cardWidth }}
                  >
                    <BadgeCard state={s} size="grid" width={cardWidth} />
                    <P className="text-[13px] mt-1.5" fontFamily="Rubik-Medium" numberOfLines={1}>{s.badge.name}</P>
                    <P className="text-[12px] text-[#8e8e93]" numberOfLines={1}>
                      {s.unlockedAt ? format(new Date(s.unlockedAt), "d MMM yyyy") : s.label}
                    </P>
                  </Pressable>
                ))}
              </View>
            </View>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}
```

- [ ] **Step 3: Write `app/achievements/[id].tsx`**

```tsx
import { format } from "date-fns";
import { router, useLocalSearchParams } from "expo-router";
import React from "react";
import { Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { KIND_TITLE } from "../../src/achievements/grid";
import { TIER_NAME } from "../../src/achievements/tiers";
import { P } from "../../src/components/P";
import { BadgeCard } from "../../src/components/badges/BadgeCard";
import { ScreenHeader } from "../../src/components/ui/ScreenHeader";
import { useAchievements } from "../../src/hooks/useAchievements";
import { laddersFor } from "../../src/workout/progressions";

const day = (iso: string) => format(new Date(iso), "d MMM yyyy");

const StepRow = ({ name, date }: { name: string; date: string | null }) => (
  <View className="flex-row items-center justify-between py-2.5 border-b border-[#2c2c2b]">
    <P className="text-[15px]">{`${date ? "✓" : "○"}  ${name}`}</P>
    <P className="text-[13px] text-[#8e8e93]">{date ? day(date) : "not yet"}</P>
  </View>
);

export default function BadgeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const data = useAchievements();
  const state = data?.states.find(s => s.badge.id === id);
  if (!data || !state) return <SafeAreaView className="flex-1 bg-background" />;
  const { badge } = state;
  const src = badge.source;
  const exerciseId = src.type === "skill" || src.type === "track" ? src.exerciseId : null;
  const exercise = exerciseId ? data.exercises.find(e => e.id === exerciseId) : null;
  const firstSet = (exId: string) => data.sets.find(s => s.exerciseId === exId)?.startedAt ?? null;

  let steps: { name: string; date: string | null }[] = [];
  if (src.type === "skill" && exercise) {
    const ladder = laddersFor(exercise, data.exercises).find(l => l.goal.id === exercise.id);
    steps = (ladder?.steps ?? []).map(e => ({ name: e.name, date: firstSet(e.id) }));
  } else if (badge.group) {
    steps = data.states.filter(s => s.badge.group === badge.group).map(s => ({ name: s.badge.name, date: s.unlockedAt }));
  }

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <ScreenHeader title={badge.name} />
      <ScrollView contentContainerClassName="px-4 pb-10 items-stretch">
        <View className="items-center my-4">
          <BadgeCard state={state} size="large" width={240} />
        </View>
        <P className="text-[13px] text-[#8e8e93] text-center uppercase" style={{ letterSpacing: 0.8 }}>
          {`${KIND_TITLE[badge.kind]} · ${TIER_NAME[badge.tier]}`}
        </P>
        <P className="text-[16px] text-center mt-2">{badge.rule}</P>
        {state.unlockedAt ? (
          <P className="text-[15px] text-center mt-3" style={{ color: "#FFD60A" }}>{`Unlocked ${day(state.unlockedAt)}`}</P>
        ) : (
          <View className="mt-4">
            <View className="h-2 rounded-full bg-[#2c2c2b] overflow-hidden">
              <View style={{ width: `${Math.round(state.progress * 100)}%`, backgroundColor: "#FFD60A" }} className="h-2" />
            </View>
            <P className="text-[13px] text-[#8e8e93] text-center mt-2">{state.label}</P>
          </View>
        )}
        {steps.length > 0 && <View className="mt-6">{steps.map(s => <StepRow key={s.name} {...s} />)}</View>}
        {exercise && (
          <Pressable
            accessibilityRole="button"
            className="mt-6 py-3"
            onPress={() => router.push({ pathname: "/progress/[exerciseId]", params: { exerciseId: exercise.id } })}
          >
            <P className="text-[15px] text-center" style={{ color: "#0A84FF" }}>{`Open ${exercise.name} progress ›`}</P>
          </Pressable>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
```

- [ ] **Step 4: Type-check and commit**

Run: `npx tsc --noEmit` — Expected: no output.

```bash
git add mobile/app/achievements mobile/app/_layout.tsx
git commit -m "$(printf 'feat: Add achievements and badge pages\n\nChangelog: Feature')"
```

---

### Task 10: Progress tab card

**Files:**
- Create: `mobile/src/components/achievements/ProgressTabCard.tsx`
- Modify: `mobile/app/(tabs)/progress.tsx` (between `<RecordCards … />` and `<LatestFeed … />`, line 57)

- [ ] **Step 1: Write the card**

```tsx
import { router } from "expo-router";
import React from "react";
import { Pressable, View } from "react-native";
import { newest, nextClosest, unlockedCount } from "../../achievements/grid";
import { useAchievements } from "../../hooks/useAchievements";
import { P } from "../P";
import { BadgeCard } from "../badges/BadgeCard";
import { Chevron } from "../progress/parts";

/** Spec 2.1: newest three unlocks, the count, and the next-closest badge. */
export const ProgressTabCard = () => {
  const data = useAchievements();
  if (!data) return null;
  const { unlocked, total } = unlockedCount(data.states);
  const next = nextClosest(data.states);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push("/achievements")}
      className="flex-row items-center bg-[#2c2c2b] rounded-xl px-3 py-3 gap-3"
    >
      <View className="flex-row gap-1">
        {newest(data.states, 3).map(s => <BadgeCard key={s.badge.id} state={s} size="thumb" width={32} />)}
      </View>
      <View className="flex-1">
        <P className="text-[15px]" fontFamily="Rubik-Medium">{`Achievements · ${unlocked} / ${total}`}</P>
        {next && (
          <>
            <P className="text-[13px] text-[#8e8e93] mt-0.5" numberOfLines={1}>
              {`Next: ${next.badge.name} · ${Math.round(next.progress * 100)}%`}
            </P>
            <View className="h-1.5 rounded-full bg-[#1c1c1e] mt-1.5 overflow-hidden">
              <View className="h-1.5" style={{ width: `${Math.round(next.progress * 100)}%`, backgroundColor: "#FFD60A" }} />
            </View>
          </>
        )}
      </View>
      <Chevron />
    </Pressable>
  );
};
```

- [ ] **Step 2: Place it** in `app/(tabs)/progress.tsx`: import it next to the other progress components, and add `<ProgressTabCard />` between `<RecordCards … />` and `<LatestFeed … />`.

```tsx
import { ProgressTabCard } from "../../src/components/achievements/ProgressTabCard";
```

- [ ] **Step 3: Type-check and commit**

Run: `npx tsc --noEmit` — Expected: no output.

```bash
git add mobile/src/components/achievements/ProgressTabCard.tsx "mobile/app/(tabs)/progress.tsx"
git commit -m "$(printf 'feat: Show achievements on the Progress tab\n\nChangelog: Feature')"
```

---

### Task 11: Finish page "Unlocked"

**Files:**
- Create: `mobile/src/components/achievements/UnlockedSection.tsx`
- Modify: `mobile/src/components/workout/FinishPage.tsx` (the `achievements` section, currently `{ key: "achievements", title: "Achievements", body: null }`)

The page already has an empty "Achievements" section waiting for this. Spec 2.5 puts it above "How hard was it?": move the section to the front of the `sections` array.

- [ ] **Step 1: Write the section body**

```tsx
import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { byTier, isNew } from "../../achievements/grid";
import { loadAchievements } from "../../achievements/load";
import { TIER_NAME } from "../../achievements/tiers";
import type { BadgeState } from "../../achievements/types";
import { P } from "../P";
import { BadgeCard } from "../badges/BadgeCard";

/** The badges this workout unlocked, highest tier large; null while loading or when there are none. */
/**
 * `savedRpe` is the rating once it's written: the RPE is picked on this page, after the workout
 * finished, so Honest effort can only become new after that write. Re-runs when it changes.
 */
export const useWorkoutUnlocks = (workoutId: string, savedRpe: number | null) => {
  const [unlocks, setUnlocks] = useState<BadgeState[]>([]);
  useEffect(() => {
    let live = true;
    loadAchievements()
      .then(d => live && setUnlocks(byTier(d.states.filter(s => isNew(s, workoutId)))))
      .catch(e => console.warn("Finish page: achievements failed to load", e));
    return () => {
      live = false;
    };
  }, [workoutId, savedRpe]);
  return unlocks;
};

export const UnlockedSection = ({ unlocks }: { unlocks: BadgeState[] }) => {
  const [top, ...rest] = unlocks;
  return (
    <View className="gap-3">
      <View className="items-center bg-[#2c2c2b] rounded-xl py-4">
        <BadgeCard state={top} size="large" width={180} />
        <P className="text-[13px] text-[#8e8e93] mt-2 uppercase" style={{ letterSpacing: 0.8 }}>
          {`Unlocked · ${TIER_NAME[top.badge.tier]}`}
        </P>
      </View>
      {rest.map(s => (
        <View key={s.badge.id} className="flex-row items-center gap-3 bg-[#2c2c2b] rounded-xl px-3 py-2">
          <BadgeCard state={s} size="thumb" width={32} />
          <P className="flex-1 text-[15px]" numberOfLines={1}>{s.badge.name}</P>
          <P className="text-[13px] text-[#8e8e93]">{TIER_NAME[s.badge.tier]}</P>
        </View>
      ))}
    </View>
  );
};
```

- [ ] **Step 2: Wire it in `FinishPage.tsx`**

Add the import and a `savedRpe` state next to the existing `rpe` state, and call the hook:

```tsx
  const [savedRpe, setSavedRpe] = useState(workout.rpe);
  const unlocks = useWorkoutUnlocks(workout.id, savedRpe);
```

In the RPE picker's `onChange`, set `savedRpe` only after the write lands, so the reload can't race it:

```tsx
          onChange={n => {
            setRpe(n);
            // The calendar card's effort reads the workout status; achievements re-check after the write
            updateWorkout(workout.id, { rpe: n }).then(() => {
              reloadWorkoutStatus();
              setSavedRpe(n);
            });
          }}
```

Then replace the achievements entry, moving it to the start of `sections`:

```tsx
import { UnlockedSection, useWorkoutUnlocks } from "../achievements/UnlockedSection";
```

```tsx
  const sections: Section[] = [
    {
      key: "achievements",
      title: "Unlocked",
      body: unlocks.length ? <UnlockedSection unlocks={unlocks} /> : null,
    },
    {
      key: "rpe",
      title: "How hard was it?",
      // … unchanged
```

and delete the old `// Badges and PRs go here …` comment and `{ key: "achievements", title: "Achievements", body: null },` line.

- [ ] **Step 3: Type-check, run all tests, commit**

Run: `npx tsc --noEmit && npx jest 2>&1 | tail -5`
Expected: tsc silent; jest passes (no new failures against the Task 0 baseline).

```bash
git add mobile/src/components/achievements/UnlockedSection.tsx mobile/src/components/workout/FinishPage.tsx
git commit -m "$(printf 'feat: Show unlocked badges on the finish page\n\nChangelog: Feature')"
```

---

### Task 12: Check on the phone

The user's phone is reachable over adb; drive it yourself, don't ask the user to tap (memory: test on phone yourself). Metro must serve from this worktree, not the main checkout.

- [ ] **Step 1:** `adb devices` shows the phone. In the worktree's `mobile/`, run `npx expo start --dev-client` in the background (no native dependency was added, so no `npm run android`). Reload the app on the phone (`adb shell input keyevent 82` → Reload, or `adb reverse tcp:8081 tcp:8081` first if needed).
- [ ] **Step 2:** Open the Progress tab; screenshot (`adb exec-out screencap -p > /tmp/…png`). Expected: the Achievements card under the record cards with a count and a "Next:" line.
- [ ] **Step 3:** Tap it; screenshot the grid. Expected: four groups; Pull-up / Push-up / Dip / L-sit show their cut-out art when unlocked; others show their fallback icon; locked cards grey.
- [ ] **Step 4:** Open a skill and a track badge; screenshot. Expected: large card, rule, date or progress bar, the ladder or track steps, "Open … progress ›" works.
- [ ] **Step 5:** Report to the user with the screenshots, the unlocked count, and anything that looked wrong. Also report how many calendar events `plannedDays` drops because their preset doesn't resolve (spec 3.3 asks for this): add a temporary `console.log(events.length, planned.length)` in `load.ts`, read it from Metro, then remove it — don't commit it.

The finish card is checked by finishing a real workout; leave that to the user's next session and say so.
