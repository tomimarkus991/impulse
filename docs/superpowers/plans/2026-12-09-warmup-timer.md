# Warm-up Timer Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers-extended-cc:subagent-driven-development (if subagents available) or superpowers-extended-cc:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A guided timer that plays the workout's whole Warm-up section as time-only steps, logs each set by itself and saves − / + 5 s changes to the routine (spec `docs/superpowers/specs/2026-12-09-warmup-timer-design.md`).

**Architecture:** A `timed` flag per `template_item` / `workout_exercise` row makes that row's kind `time`. `loadSession` applies it centrally, so the workout screen, set editor and finish page follow by themselves. Two pure modules (`queue.ts` builds the steps, `clock.ts` is a timestamp state machine) drive a hook. The hook logs through `confirmSet` / `skipSet` and renders a full-screen player that shrinks to a bar on pause.

**Tech Stack:** Expo / React Native, expo-router, NativeWind, Reanimated, drizzle-orm on expo-sqlite, `expo-sqlite/kv-store`, Jest (with in-memory SQLite db tests), `expo-keep-awake` (new), `expo-haptics`, `expo-audio` (via `restSound.ts`).

---

## Ground rules for every task

- Work in `mobile/`. Run single tests with `npx jest <path> --watchAll=false`. The `npm test` script uses `--watchAll`, so don't use it.
- Typecheck with `npx tsc --noEmit`. Task 0 records the baseline error count. No task may add errors.
- Commits: use the `/commit` skill. The subject is conventional, starts with a capital letter and has at least 3 words. The last body line is `Changelog: Feature` (or `Fix`, `Refactor`). No Co-authored-by line.
- Stage only the files the task lists. Never stage `docs/superpowers/plans/2026-12-08-guardrails.md.tasks.json`.
- UI follows the `design-library` skill:
  - eased entrances (`FadeIn` / `FadeOut` with `Easing.out(Easing.cubic)`), never springs;
  - the custom `Icon` component (`src/components/ui/Icon.tsx`: `play`, `pause`, `close`, `skip`, `add`, `remove`);
  - `RealButton` with `color`;
  - `WARMUP_ORANGE` from `src/components/warmups/ReadyWarmupCard.tsx`.
- No per-task reviews. A single review runs after the last task.

## File map

| File | Status | Responsibility |
|---|---|---|
| `src/db/schema.ts` | modify | `timed` column on both tables |
| `src/drizzle/0056_*.sql` + meta + `migrations.js` | generated | migration |
| `src/workout/timedRows.ts` | create | `rowKind`, `repsToSeconds`, `toTimedTarget`, `fromTimedTarget`, `timedHistory`, `drillSeconds` |
| `src/workout/planWorkout.ts`, `changeStep.ts`, `swapExercise.ts` | modify | carry `timed` |
| `src/backup/backup.ts` | modify | parse `timed` (default false) |
| `src/workout/formatTarget.ts`, `formatSet.ts` | modify | "each side"; a seconds-only set shows its seconds |
| `src/workout/progression.ts` | modify | `bumpRows` never bumps a timed row |
| `src/db/workoutSession.ts` | modify | `loadSession` kind override; ready drills timed |
| `src/db/templates.ts` | modify | leaving Warm-up converts back (layout and insert) |
| `src/db/timedRowsDb.ts` | create | `untimeTemplateRows(tx, ids)` |
| `src/db/targetHints.ts` | modify | no hint between timed and untimed |
| `src/workout/readyWarmups.ts` | modify | `warmupMinutes` uses `repsToSeconds` |
| `src/workout/warmupTimer/queue.ts` | create | steps, keys, time left, relocate |
| `src/workout/warmupTimer/clock.ts` | create | state machine |
| `src/db/warmupTimer.ts` | create | `makeWarmupTimed`, `setWarmupSeconds`, `logTimedSet` |
| `src/components/warmupTimer/useWarmupTimer.ts` | create | the hook |
| `src/components/warmupTimer/WarmupPlayer.tsx` | create | full screen |
| `src/components/warmupTimer/WarmupBar.tsx` | create | paused bar |
| `app/workout/[id].tsx` | modify | button, prefill, player, bar, scroll |
| `app/presets/[id].tsx`, `src/components/templates/TemplateItemCard.tsx`, `src/components/calendar/event/RoutinePreview.tsx`, `src/components/workout/ExerciseCard.tsx` | modify | row kind / "each side" |

`repsToSeconds` lives in `timedRows.ts`, not in `queue.ts` as the spec's table says. It is used by the data layer and the ready warm-ups too, and `queue.ts` imports it. The same goes for the leaving-Warm-up conversion: it runs centrally in `saveTemplateLayout` and `insertTemplateItems`, so every move and copy path (arrows, Move to, Copy to, Undo restore) gets it.

---

### Task 0: Worktree and baseline

**Prerequisite:** the uncommitted "ready warm-up goes before" change (`app/presets/[id].tsx`, `app/workout/[id].tsx`, `src/db/workoutSession.ts`, `src/db/__tests__/readyWarmupDb.test.ts`) must be committed on `main` first. Task 7 builds on its `addSessionWarmup(workoutId, drills)` with no `startPosition`. If `git show main:mobile/src/db/workoutSession.ts | grep -n "startPosition"` prints anything, stop and ask.

- [ ] **Step 1: Create the worktree.** Use the `superpowers-extended-cc:using-git-worktrees` skill to make branch `feat/warmup-timer` from `main`, then run `cd mobile && npm ci`.
- [ ] **Step 2: Record the baselines**

Run: `cd mobile && npx tsc --noEmit 2>&1 | grep -c "error TS"` and `npx jest --watchAll=false 2>&1 | tail -5`
Expected: note both numbers in the task notes. Every later task must keep the tsc count the same and all suites green.

---

### Task 1: `timed` column and its copies

**Files:**
- Modify: `src/db/schema.ts` (template_item and workout_exercise)
- Generate: `src/drizzle/0056_*.sql`, `src/drizzle/meta/*`, `src/drizzle/migrations.js`
- Modify: `src/workout/planWorkout.ts:11-31`, `src/workout/changeStep.ts:69-85`, `src/workout/swapExercise.ts:31-70`, `src/backup/backup.ts` (`parseTemplateItem` ~line 220, `parseWorkoutExercise` ~line 273)
- Test: `src/workout/__tests__/planWorkout.test.ts`, `src/workout/__tests__/swapExercise.test.ts`, `src/workout/__tests__/changeStep.test.ts`, `src/backup/__tests__/backup.test.ts`

- [ ] **Step 1: Add the column to both tables in `schema.ts`**

In `templateItemsTable`, after `targetHintSeenAt`, add:

```ts
  // Time only: targetMin/targetMax are seconds per set (per side), whatever the exercise's kind.
  // Set by the warm-up timer on Warm-up rows; see workout/timedRows
  timed: int({ mode: "boolean" }).notNull().default(false),
```

In `workoutExercisesTable`, after `warmupPlan`, add the same lines.

- [ ] **Step 2: Generate the migration**

Run: `cd mobile && npm run drizzle`
Expected: a new `src/drizzle/0056_<name>.sql` with two `ALTER TABLE ... ADD \`timed\` integer DEFAULT false NOT NULL;` lines, and `migrations.js` importing `m0056`. If the number isn't 0056, check `git log -- src/drizzle` for another branch's migration and ask.

- [ ] **Step 3: Write the failing tests**

In `src/workout/__tests__/planWorkout.test.ts`, add a case to the `planFromTemplate` describe. Copy the file's existing template-item fixture and set `timed: true` on it:

```ts
it("copies a timed row's flag with its seconds", () => {
  const [we] = planFromTemplate("w1", [{ ...item, timed: true, targetMin: 60, targetMax: 60 }], new Map(), () => "we1");
  expect(we).toMatchObject({ timed: true, targetMin: 60, targetMax: 60 });
});
```

(`item` is the fixture name used in that file. If the file names it differently, use that name.)

In `src/workout/__tests__/swapExercise.test.ts`, add:

```ts
it("keeps a timed row timed with its seconds", () => {
  const we = { ...card, timed: true, targetMin: 45, targetMax: 45, sets: [] };
  const plan = planSwap(we, [we], { exerciseId: "other", kind: "reps", sets: we.plannedSets, left: we.plannedSets });
  expect(plan.update).toMatchObject({ timed: true, targetMin: 45, targetMax: 45 });
});
```

(Use the file's existing card fixture and `Swap` shape. If the fixture variable isn't `card`, adapt.)

In `src/backup/__tests__/backup.test.ts`, add one test. It parses a backup whose template item and workout exercise have no `timed` key and expects `timed: false`, and parses one with `timed: true` and expects `true`. Build it from the file's existing minimal backup fixture.

- [ ] **Step 4: Run the tests and watch them fail**

Run: `npx jest src/workout/__tests__/planWorkout.test.ts src/workout/__tests__/swapExercise.test.ts src/backup --watchAll=false`
Expected: FAIL. `timed` is undefined.

- [ ] **Step 5: Implement**

`planWorkout.ts`, in the mapped object after `targetBands: t.bands,`:

```ts
    timed: t.timed,
```

`changeStep.ts`, in `added` after `restSec: we.restSec,`:

```ts
      timed: we.timed,
```

`swapExercise.ts`: `swapped` is built before it knows the row. Change it so that a timed row keeps its seconds:

```ts
  const swapped = {
    exerciseId: swap.exerciseId,
    plannedSets: swap.sets,
    // A timed Warm-up row stays timed with its seconds (warm-up timer spec 2.2a)
    ...(we.timed ? { targetMin: we.targetMin, targetMax: we.targetMax } : startTarget(swap.kind)),
    timed: we.timed,
    restSec: DEFAULT_REST_SEC,
```

In `rest(...)`, add `timed: we.timed,` after `restSec: we.restSec,`.

`backup.ts`: in `parseTemplateItem` and `parseWorkoutExercise`, add:

```ts
    // Absent in backups made before the warm-up timer
    timed: bool(r.timed),
```

- [ ] **Step 6: Fix the type errors in app code and test fixtures**

Run: `npx tsc --noEmit 2>&1 | grep "error TS"`

`TemplateItemInput` (`src/db/templates.ts:11`) is an `Omit` of `SelectTemplateItem`, so `timed` is now required wherever a routine row is built. Add `timed: false` at each call site:
- `app/presets/[id].tsx`: `addTemplateItem` (≈ line 341), and the `insertTemplateItems` calls at ≈ 396 and ≈ 449 (`addReady`; Task 7 sets it to `true`);
- whatever `startSetup` returns;
- every other app file the output lists.

Every fixture typed `SelectTemplateItem` / `SelectWorkoutExercise` also misses `timed`. Add `timed: false` to each one the output lists. Known files: `changeStep.test.ts`, `planWorkout.test.ts`, `swapExercise.test.ts`, `guardrails/__tests__/applyFix.test.ts`, `guardrails/__tests__/storeHelpers.test.ts`, `copyItems.test.ts`, `targetHint.test.ts`, `backup.test.ts`, `targetHintsDb.test.ts`. Repeat until the count equals the baseline.

- [ ] **Step 7: Run the tests and see them pass**

Run: `npx jest --watchAll=false 2>&1 | tail -5`
Expected: all suites pass, including the migration-backed db tests.

- [ ] **Step 8: Commit** with the files above (`/commit`), for example "feat(workout): Add a timed flag to rows".

---

### Task 2: `timedRows.ts`, the pure conversions

**Files:**
- Create: `src/workout/timedRows.ts`
- Test: `src/workout/__tests__/timedRows.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "@jest/globals";
import {
  drillSeconds,
  fromTimedTarget,
  repsToSeconds,
  rowKind,
  timedHistory,
  toTimedTarget,
  untimedHistory,
} from "../timedRows";
import type { SetDraft } from "../types";

const seg = (o: Partial<SetDraft["segments"][number]>) => ({
  kind: "full" as const, side: "both" as const, reps: null, seconds: null, loadKg: null, bands: [], ...o,
});

describe("timed rows", () => {
  it("a timed row's kind is time", () => {
    expect(rowKind("reps", true)).toBe("time");
    expect(rowKind("duration", true)).toBe("time");
    expect(rowKind("reps", false)).toBe("reps");
  });

  it("3 s per rep, to the nearest 5 s, at least 5 s", () => {
    expect(repsToSeconds(8)).toBe(25);
    expect(repsToSeconds(20)).toBe(60);
    expect(repsToSeconds(1)).toBe(5);
  });

  it("converts a target once when the row becomes timed", () => {
    expect(toTimedTarget("reps", 8, 12)).toEqual({ targetMin: 25, targetMax: 35 });
    expect(toTimedTarget("time", 40, 40)).toEqual({ targetMin: 40, targetMax: 40 });
    expect(toTimedTarget("duration", 2, 2)).toEqual({ targetMin: 120, targetMax: 120 });
    expect(toTimedTarget("reps", null, null)).toEqual({ targetMin: 30, targetMax: 30 });
    expect(toTimedTarget("reps", 5, 999)).toEqual({ targetMin: 30, targetMax: 30 });
    expect(toTimedTarget("distance", 1000, 1000)).toEqual({ targetMin: 30, targetMax: 30 });
    expect(toTimedTarget("reps", null, 10)).toEqual({ targetMin: 30, targetMax: 30 });
  });

  it("converts back when the row leaves Warm-up", () => {
    expect(fromTimedTarget("reps", 25, 35)).toEqual({ targetMin: 8, targetMax: 12 });
    expect(fromTimedTarget("reps", 1, 1)).toEqual({ targetMin: 1, targetMax: 1 });
    expect(fromTimedTarget("time", 40, 40)).toEqual({ targetMin: 40, targetMax: 40 });
    expect(fromTimedTarget("duration", 120, 150)).toEqual({ targetMin: 2, targetMax: 3 });
    expect(fromTimedTarget("reps", null, null)).toEqual({ targetMin: null, targetMax: null });
  });

  it("a ready drill's seconds", () => {
    expect(drillSeconds(10, "reps")).toBe(30);
    expect(drillSeconds(30, "time")).toBe(30);
    expect(drillSeconds(2, "duration")).toBe(120);
  });

  it("last time's reps-only sets give way to the target's row, keeping the count", () => {
    const blank: SetDraft = { warmup: false, segments: [seg({ seconds: 60 })] };
    const reps: SetDraft = { warmup: false, segments: [seg({ reps: 20 })] };
    const timed: SetDraft = { warmup: false, segments: [seg({ seconds: 55 })] };
    expect(timedHistory([reps, timed], blank)).toEqual([blank, timed]);
  });

  it("an untimed reps row skips the timer's seconds-only sets of the same exercise", () => {
    const reps: SetDraft = { warmup: false, segments: [seg({ reps: 8 })] };
    const timed: SetDraft = { warmup: false, segments: [seg({ seconds: 55 })] };
    expect(untimedHistory([timed, reps], "reps")).toEqual([reps]);
    // A hold's sets are seconds-only by nature
    expect(untimedHistory([timed], "time")).toEqual([timed]);
  });
});
```

The `reps, null, 10` case: a target with only a top end uses that end for both, so 10 reps gives 30 s at each end. This isn't the "no target" default; it happens to give the same number.

- [ ] **Step 2: Run it and watch it fail**

Run: `npx jest src/workout/__tests__/timedRows.test.ts --watchAll=false`
Expected: FAIL, "Cannot find module '../timedRows'".

- [ ] **Step 3: Implement `src/workout/timedRows.ts`**

```ts
import type { ExerciseKind } from "../db/types";
import { MAX_TARGET } from "./formatTarget";
import type { SetDraft } from "./types";

/**
 * A timed row (warm-up timer) is time only: its targets are seconds per set, per side for a
 * per-side exercise, whatever its exercise's kind. See docs/superpowers/specs/2026-12-09-warmup-timer-design.md
 */
export const rowKind = (kind: string, timed: boolean): ExerciseKind =>
  timed ? "time" : (kind as ExerciseKind);

/** 3 s per rep, rounded to the nearest 5 s, at least 5 s: 8 reps → 25 s */
export const repsToSeconds = (reps: number) => Math.max(5, Math.round((reps * 3) / 5) * 5);

/** A row with no target, or an "as many as you can" one, gets this long */
export const DEFAULT_TIMED_SEC = 30;

const toSeconds = (kind: string, value: number) =>
  kind === "reps" ? repsToSeconds(value) : kind === "duration" ? value * 60 : value;

/** A row's targets when it becomes timed; each end of a range converts by itself */
export const toTimedTarget = (kind: string, min: number | null, max: number | null) => {
  const none = min == null && max == null;
  if (none || max === MAX_TARGET || (kind !== "reps" && kind !== "time" && kind !== "duration"))
    return { targetMin: DEFAULT_TIMED_SEC, targetMax: DEFAULT_TIMED_SEC };
  return { targetMin: toSeconds(kind, (min ?? max)!), targetMax: toSeconds(kind, (max ?? min)!) };
};

/** A timed row's targets back in its exercise's own unit, when it leaves Warm-up */
export const fromTimedTarget = (kind: string, min: number | null, max: number | null) => {
  const back = (v: number | null) =>
    v == null
      ? null
      : kind === "reps"
        ? Math.max(1, Math.round(v / 3))
        : kind === "duration"
          ? Math.max(1, Math.round(v / 60))
          : v;
  return { targetMin: back(min), targetMax: back(max) };
};

/** A ready warm-up drill's target (reps, seconds or minutes by its kind) in seconds */
export const drillSeconds = (target: number, kind: string) => toSeconds(kind, target);

/**
 * Last time's sets for a timed row's prefill. A set with no seconds was logged as reps before the
 * row was timed: the target's row takes its place, so the card keeps its row count.
 */
export const timedHistory = (last: SetDraft[], blank: SetDraft) =>
  last.map(s => (s.segments.some(g => (g.seconds ?? 0) > 0) ? s : blank));

/**
 * Last time's sets for an untimed reps row: the warm-up timer's seconds-only sets of the same
 * exercise (logged in a timed Warm-up) are left out, so Main and Accessory stay as they were.
 */
export const untimedHistory = (last: SetDraft[], kind: string) =>
  kind !== "reps"
    ? last
    : last.filter(s => !s.segments.every(g => g.reps == null && (g.seconds ?? 0) > 0));
```

- [ ] **Step 4: Run it and see it pass**

Run: `npx jest src/workout/__tests__/timedRows.test.ts --watchAll=false`
Expected: PASS. The `25, 35` → `8, 12` case: 25/3 = 8.3 → 8 and 35/3 = 11.7 → 12.

- [ ] **Step 5: Commit** (`/commit`).

---

### Task 3: "each side" in targets, seconds in logged sets

**Files:**
- Modify: `src/workout/formatTarget.ts` (the `formatTarget` signature and `main`)
- Modify: `src/workout/formatSet.ts:6-18` (`value`)
- Test: `src/workout/__tests__/formatTarget.test.ts`, `src/workout/__tests__/formatSet.test.ts` (both exist; add cases)

- [ ] **Step 1: Write the failing tests**

`formatTarget.test.ts`:

```ts
it("a timed per-side row reads each side", () => {
  expect(formatTarget("time", 1, 30, 30, null, undefined, true)).toBe("1 × 30 s each side");
  expect(formatTarget("time", 3, 40, 40, null, undefined, false)).toBe("3 × 40 s");
});
```

`formatSet.test.ts` (use the exported function the file already tests, likely `formatSet`, with its existing argument shape):

```ts
it("a seconds-only set of a reps exercise shows its seconds (a warm-up timer set)", () => {
  const set = { warmup: false, segments: [{ kind: "full", side: "both", reps: null, seconds: 45, loadKg: null, bands: [] }] };
  expect(formatSet(set, "reps", "bodyweight", new Map())).toContain("45 s");
});
```

Before writing this, read `formatSet.ts`'s exported signature and match it.

- [ ] **Step 2: Run and watch them fail**

Run: `npx jest src/workout/__tests__/formatTarget.test.ts src/workout/__tests__/formatSet.test.ts --watchAll=false`
Expected: FAIL. There's no "each side", and the set reads "0".

- [ ] **Step 3: Implement**

`formatTarget.ts`: add a 7th parameter after `load?`:

```ts
  /** A timed per-side row: its seconds are per side */
  eachSide = false
```

and change the `main` line to append it:

```ts
  const side = eachSide && range ? " each side" : "";
  const main = range
    ? kind === "distance" && sets === 1
      ? `${range}${unit}`
      : `${sets} × ${range}${unit}${side}`
    : sets === 1 && kind === "distance"
      ? "1 run"
      : `${sets} sets`;
```

`formatSet.ts` `value`: before the `kind === "reps"` branch, add a seconds-only check:

```ts
  // A warm-up timer set has seconds and no reps, whatever the exercise's kind
  const secondsOnly = s.reps == null && (s.seconds ?? 0) > 0 && s.kind === "full";
  const n =
    secondsOnly && kind !== "duration"
      ? formatSeconds(s.seconds!)
      : kind === "reps"
```

(The rest of the ternary stays as it is.)

- [ ] **Step 4: Run and see them pass.** Same command, expected PASS.
- [ ] **Step 5: Commit.**

---

### Task 4: The workout screen reads timed rows as time

**Files:**
- Modify: `src/db/workoutSession.ts` (`loadSession`, ~line 206)
- Modify: `src/workout/progression.ts:71-90` (`bumpRows`)
- Modify: `app/workout/[id].tsx` (`startByWe`, ~line 432)
- Modify: `src/components/workout/ExerciseCard.tsx` (the `formatTarget(` call, ~line 1015)
- Test: `src/workout/__tests__/progression.test.ts`, `src/db/__tests__/warmupTimerDb.test.ts` (new, first case)

- [ ] **Step 1: Write the failing tests**

`progression.test.ts`: add a case to the `bumpRows` describe. Copy an existing case that returns a bump, and pass `timed: true`:

```ts
it("never bumps a timed row", () => {
  expect(bumpRows({ ...bumpingArgs, timed: true })).toBeNull();
});
```

(`bumpingArgs` stands for that existing case's argument object. Pull it into a const if it's inline.)

Create `src/db/__tests__/warmupTimerDb.test.ts` with the in-memory db setup copied from `readyWarmupDb.test.ts` lines 1-17 (the mocks), plus:

```ts
const seed = () => {
  db.insert(exercisesTable).values([
    { id: "fysio", name: "Füsio", kind: "reps", pattern: "legs" },
    { id: "plank", name: "Side plank", kind: "time", pattern: "core", perSide: true },
    { id: "bike", name: "Bike", kind: "duration", pattern: "cardio" },
    { id: "squat", name: "Squat", kind: "reps", pattern: "legs" },
  ]).run();
  db.insert(presetsTable).values({ id: 41, title: "Legs", color: "#30D158" }).run();
  db.insert(templateItemsTable).values([
    { id: "t-fysio", presetId: 41, exerciseId: "fysio", position: 0, section: "warmup", sets: 3, targetMin: 20, targetMax: 20 },
    { id: "t-plank", presetId: 41, exerciseId: "plank", position: 1, section: "warmup", sets: 1, targetMin: 30, targetMax: 30 },
    { id: "t-bike", presetId: 41, exerciseId: "bike", position: 2, section: "warmup", sets: 1, targetMin: 5, targetMax: 5 },
    { id: "t-squat", presetId: 41, exerciseId: "squat", position: 0, section: "main", sets: 3, targetMin: 8, targetMax: 12 },
  ]).run();
  db.insert(workoutsTable).values({ id: "w", status: "active", startedAt: "2026-12-09T08:00:00.000Z", presetId: 41 }).run();
  db.insert(workoutExercisesTable).values([
    { id: "we-fysio", workoutId: "w", exerciseId: "fysio", position: 0, section: "warmup", plannedSets: 3, targetMin: 20, targetMax: 20, status: "planned" },
    { id: "we-plank", workoutId: "w", exerciseId: "plank", position: 1, section: "warmup", plannedSets: 1, targetMin: 30, targetMax: 30, status: "planned" },
    { id: "we-squat", workoutId: "w", exerciseId: "squat", position: 0, section: "main", plannedSets: 3, targetMin: 8, targetMax: 12, status: "planned" },
  ]).run();
};

describe("a timed row in the session", () => {
  it("reads as a time exercise", async () => {
    seed();
    db.update(workoutExercisesTable).set({ timed: true }).where(eq(workoutExercisesTable.id, "we-fysio")).run();
    const detail = await loadSession("w");
    const kinds = Object.fromEntries(detail!.exercises.map(e => [e.id, e.exercise.kind]));
    expect(kinds).toEqual({ "we-fysio": "time", "we-plank": "time", "we-squat": "reps" });
  });
});
```

Each test file gets a fresh memory db, but the cases in one file share it. Later tasks add more `it`s to this file, so wipe the tables in a `beforeEach`: `for (const t of [workoutSetSegmentsTable, workoutSetsTable, workoutExercisesTable, workoutsTable, templateItemsTable, presetsTable, exercisesTable]) db.delete(t).run();`.

- [ ] **Step 2: Run and watch them fail**

Run: `npx jest src/workout/__tests__/progression.test.ts src/db/__tests__/warmupTimerDb.test.ts --watchAll=false`
Expected: FAIL. The bump isn't null, and `we-fysio` reads `"reps"`.

- [ ] **Step 3: Implement**

`loadSession`, in the `rows.map`:

```ts
      // A timed row (warm-up timer) is time only, whatever its exercise's kind
      exercise: r.we.timed ? { ...r.exercise, kind: "time" } : r.exercise,
```

`bumpRows`: add `timed?: boolean` to the parameter object and its type (comment: `/** A timed warm-up row: its seconds are set by the timer, never bumped */`). Make the first line `if (timed || !last || last.targetMax == null) return null;`.

`app/workout/[id].tsx`, in `startByWe`:

```ts
          const raw = lastByWe.get(we.id) ?? [];
          const kind = we.exercise.kind as ExerciseKind;
          const blank = defaultDraft(kind, we.exercise.perSide, we.targetMin, we.targetMax);
          // A timed row ignores last time's reps-only sets, so its rows start from its seconds; an
          // untimed reps row ignores the timer's seconds-only sets of the same exercise
          const last = we.timed ? timedHistory(raw, blank) : untimedHistory(raw, kind);
```

Pass `blank` where `defaultDraft(...)` was passed to `startingRows`, and add `timed: we.timed,` to the `bumpRows({...})` call. Import `timedHistory` and `untimedHistory` from `../../src/workout/timedRows`. Then grep the other `lastByWe` reads (`grep -n "lastByWe" app/workout/\[id\].tsx`; for example `lastByExercise={lastByWe}` ≈ line 1477). If one of them feeds ghosts or placeholders, apply the same `timedHistory` / `untimedHistory` choice there.

`ExerciseCard.tsx`: find the `formatTarget(` call (`grep -n "formatTarget(" src/components/workout/ExerciseCard.tsx`). Pass `undefined` for `load` if it isn't passed already, then `we.timed && we.exercise.perSide` as the 7th argument.

- [ ] **Step 4: Run and see them pass.** Same command, expected PASS. Then run `npx tsc --noEmit 2>&1 | grep -c "error TS"` and compare with the baseline.
- [ ] **Step 5: Commit.**

---

### Task 5: The routine editor and target hints

**Files:**
- Modify: `app/presets/[id].tsx` (`kindOf` ~line 486; the `TemplateItemCard` `exercise=` prop ~line 853)
- Modify: `src/components/templates/TemplateItemCard.tsx` (`cardSummary`'s `formatTarget` call)
- Modify: `src/components/calendar/event/RoutinePreview.tsx:82`
- Modify: `src/db/targetHints.ts` (`loadTargetHints`)
- Test: `src/db/__tests__/targetHintsDb.test.ts`

- [ ] **Step 1: Write the failing test** in `targetHintsDb.test.ts`. Copy the file's case where another routine's newer target gives a hint, mark only the other routine's item `timed: true`, and expect `loadTargetHints(presetId)` to be `[]`.

- [ ] **Step 2: Run and watch it fail**

Run: `npx jest src/db/__tests__/targetHintsDb.test.ts --watchAll=false`
Expected: FAIL. A hint is returned.

- [ ] **Step 3: Implement**

`targetHints.ts`: add `timed: templateItemsTable.timed,` to the `others` select. Change the filter to `o.exerciseId === item.exerciseId && o.section === item.section && o.timed === item.timed`. Pass `rowKind(kind, item.timed)` instead of `kind as ExerciseKind` to `targetHint`.

`app/presets/[id].tsx`:
- `kindOf(item)`: return `rowKind(<what it returns now>, item.timed)`.
- The card's `exercise=` prop: pass `timedExercise(byId.get(item.exerciseId), item.timed)`. Define it above the component:

```ts
/** A timed row's card reads its exercise as time only (warm-up timer) */
const timedExercise = <T extends { kind: string }>(e: T | undefined, timed: boolean) =>
  e && timed ? { ...e, kind: "time" } : e;
```

`TemplateItemCard.tsx` `cardSummary`: pass `item.timed && !!exercise?.perSide` as `formatTarget`'s 7th argument (pass `undefined` for `load` if the call doesn't pass one).

`RoutinePreview.tsx:82`: use `rowKind(exercise?.kind ?? "reps", item.timed)` as the kind and `item.timed && !!exercise?.perSide` as the 7th argument. Check the variable name of the row there first.

- [ ] **Step 4: Run and see it pass.** Run the test and tsc.
- [ ] **Step 5: Commit.**

---

### Task 6: Leaving Warm-up converts back

**Files:**
- Create: `src/db/timedRowsDb.ts`
- Modify: `src/db/templates.ts` (`saveTemplateLayout` ~line 52, `insertTemplateItems` ~line 85)
- Test: `src/db/__tests__/timedRowsDb.test.ts`

Workout cards can't change section (`saveSessionLayout` only writes positions), so only routine rows need this.

- [ ] **Step 1: Write the failing test** `src/db/__tests__/timedRowsDb.test.ts` (memory-db mocks as in Task 4):

```ts
describe("a timed routine row leaving Warm-up", () => {
  beforeEach(() => {
    for (const t of [templateItemsTable, presetsTable, exercisesTable]) db.delete(t).run();
    db.insert(exercisesTable).values([
      { id: "fysio", name: "Füsio", kind: "reps", pattern: "legs" },
      { id: "bike", name: "Bike", kind: "duration", pattern: "cardio" },
    ]).run();
    db.insert(presetsTable).values({ id: 41, title: "Legs", color: "#30D158" }).run();
    db.insert(templateItemsTable).values([
      { id: "a", presetId: 41, exerciseId: "fysio", position: 0, section: "warmup", sets: 3, targetMin: 60, targetMax: 60, timed: true },
      { id: "b", presetId: 41, exerciseId: "bike", position: 1, section: "warmup", sets: 1, targetMin: 300, targetMax: 300, timed: true },
    ]).run();
  });
  const row = (id: string) => db.select().from(templateItemsTable).where(eq(templateItemsTable.id, id)).all()[0];

  it("moved to Main: back to reps and minutes, not timed", () => {
    saveTemplateLayout([
      { id: "a", position: 0, section: "main", supersetGroup: null },
      { id: "b", position: 1, section: "main", supersetGroup: null },
    ]);
    expect(row("a")).toMatchObject({ timed: false, targetMin: 20, targetMax: 20 });
    expect(row("b")).toMatchObject({ timed: false, targetMin: 5, targetMax: 5 });
  });

  it("moved within Warm-up: stays timed", () => {
    saveTemplateLayout([{ id: "a", position: 1, section: "warmup", supersetGroup: null }]);
    expect(row("a")).toMatchObject({ timed: true, targetMin: 60 });
  });

  it("copied into Main: the copy converts, a copy into Warm-up doesn't", () => {
    const { id: _id, ...a } = row("a");
    const [toMain, toWarmup] = insertTemplateItems([
      { ...a, section: "main", position: 5 },
      { ...a, section: "warmup", position: 6 },
    ]);
    expect(row(toMain)).toMatchObject({ timed: false, targetMin: 20 });
    expect(row(toWarmup)).toMatchObject({ timed: true, targetMin: 60 });
  });
});
```

- [ ] **Step 2: Run and watch it fail.** `npx jest src/db/__tests__/timedRowsDb.test.ts --watchAll=false`. Expected: FAIL, the rows stay timed.

- [ ] **Step 3: Implement `src/db/timedRowsDb.ts`**

```ts
import { and, eq, inArray, ne } from "drizzle-orm";
import type { db } from "../../app/_layout";
import { fromTimedTarget } from "../workout/timedRows";
import { exercisesTable, templateItemsTable } from "./schema";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Routine rows among `ids` that are timed but no longer in Warm-up: their seconds go back to the
 * exercise's own unit and the flag clears (warm-up timer spec 2.2a).
 */
export const untimeTemplateRows = (tx: Tx, ids: string[]) => {
  if (!ids.length) return;
  const rows = tx
    .select({ item: templateItemsTable, kind: exercisesTable.kind })
    .from(templateItemsTable)
    .innerJoin(exercisesTable, eq(exercisesTable.id, templateItemsTable.exerciseId))
    .where(
      and(
        inArray(templateItemsTable.id, ids),
        eq(templateItemsTable.timed, true),
        ne(templateItemsTable.section, "warmup")
      )
    )
    .all();
  for (const { item, kind } of rows)
    tx.update(templateItemsTable)
      .set({ timed: false, ...fromTimedTarget(kind, item.targetMin, item.targetMax) })
      .where(eq(templateItemsTable.id, item.id))
      .run();
};
```

In `templates.ts`, call `untimeTemplateRows(tx, changes.map(c => c.id))` at the end of `saveTemplateLayout`'s transaction, and `untimeTemplateRows(tx, ids)` at the end of `insertTemplateItems`'s transaction.

- [ ] **Step 4: Run and see it pass.** Then run the whole db folder: `npx jest src/db --watchAll=false`.
- [ ] **Step 5: Commit.**

---

### Task 7: Ready warm-ups are added timed

**Files:**
- Modify: `src/db/workoutSession.ts` (`addSessionWarmup` ~line 634; `applyTemplateChanges` warmup branch ~line 1179)
- Modify: `app/presets/[id].tsx` (`addReady` ~line 445)
- Modify: `app/workout/[id].tsx` (the `addReady` that calls `addSessionWarmup`)
- Modify: `src/workout/readyWarmups.ts:215-228` (`warmupMinutes`)
- Test: `src/db/__tests__/readyWarmupDb.test.ts`, `src/workout/__tests__/readyWarmups.test.ts`

- [ ] **Step 1: Update the failing tests**

`readyWarmupDb.test.ts`: callers now pass seconds. In the existing test, replace `addSessionWarmup(W, legs.drills)` with:

```ts
    const drills = legs.drills.map(d => ({ exerciseId: d.exerciseId, target: drillSeconds(d.target, "reps") }));
    const ids = addSessionWarmup(W, drills);
```

(every exercise in that test is `kind: "reps"`). Expect each added workout row to have `timed: true` and `targetMin` equal to `drillSeconds(d.target, "reps")`. After `applyTemplateChanges`, expect the routine's new warm-up rows to have `timed: true` with the same seconds, unconverted.

Add a second test to `readyWarmupDb.test.ts`, "a timed Warm-up row added to the routine from the finish page converts back". Mark `we-warm` (fysio, reps) as `timed: true, targetMin: 60, targetMax: 60`. Call `applyTemplateChanges(detail, [line])`, where `line` is an `add` line for `we-warm` with the shape the `DiffLine` type in `src/workout/templateDiff.ts` gives an add. Expect the new Main template row to have `timed: false, targetMin: 20, targetMax: 20`.

`readyWarmups.test.ts`: add a case for `warmupMinutes`. A reps drill of 10 counts `repsToSeconds(10)` = 30 s (+10 s change-over). Pick a warm-up and kinds the test already uses, and compute the expected minutes from that formula.

- [ ] **Step 2: Run and watch them fail.** `npx jest src/db/__tests__/readyWarmupDb.test.ts src/workout/__tests__/readyWarmups.test.ts --watchAll=false`. Expected: FAIL, `timed` false.

- [ ] **Step 3: Implement**

- `addSessionWarmup`: add `timed: true,` to each row. Its doc comment says `target` is seconds.
- `applyTemplateChanges` warmup branch: add `timed: we.timed,` to the inserted values. It copies today's targets as they are; nothing converts twice.
- `applyTemplateChanges` `add` branch (it inserts into `section: "main"`): a timed row converts back. `we.exercise.kind` reads `"time"` for a timed row (Task 4), so read the real kind in the transaction:

```ts
        const kind = we.timed
          ? tx.select({ kind: exercisesTable.kind }).from(exercisesTable).where(eq(exercisesTable.id, we.exerciseId)).all()[0]?.kind ?? "reps"
          : null;
        const targets = kind ? fromTimedTarget(kind, we.targetMin, we.targetMax) : { targetMin: we.targetMin, targetMax: we.targetMax };
```

  Spread `...targets` in place of `targetMin: we.targetMin, targetMax: we.targetMax`, and add `timed: false`. Import `exercisesTable` if the file doesn't already.
- `warmupMinutes`: change the reps branch to `repsToSeconds(drill.target) * (k.perSide ? 2 : 1)` (import from `./timedRows`).
- `app/workout/[id].tsx` `addReady`: pass `drills.map(d => ({ exerciseId: d.exerciseId, target: drillSeconds(d.target, exerciseById.get(d.exerciseId)?.kind ?? "reps") }))`.
- `app/presets/[id].tsx` `addReady`: in the `insertTemplateItems` rows, use the same `drillSeconds(drill.target, byId.get(drill.exerciseId)?.kind ?? "reps")` for `targetMin`/`targetMax`, and add `timed: true`.

- [ ] **Step 4: Run and see them pass**, then `npx jest --watchAll=false 2>&1 | tail -5` and tsc.
- [ ] **Step 5: Commit.**

---

### Task 8: `queue.ts`, the steps

**Files:**
- Create: `src/workout/warmupTimer/queue.ts`
- Test: `src/workout/warmupTimer/__tests__/queue.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "@jest/globals";
import { buildSteps, relocate, rowSeconds, secondsLeft, stepKey } from "../queue";

const fysio = { id: "we-f", exerciseId: "fysio", perSide: false, rowCount: 3, doneCount: 0, seconds: 60 };
const plank = { id: "we-p", exerciseId: "plank", perSide: true, rowCount: 1, doneCount: 0, seconds: 30 };

describe("warm-up steps", () => {
  it("a step per set, left then right for a per-side exercise", () => {
    expect(buildSteps([fysio, plank]).map(stepKey)).toEqual([
      "we-f:1:both", "we-f:2:both", "we-f:3:both", "we-p:1:left", "we-p:1:right",
    ]);
    expect(buildSteps([fysio])[1]).toMatchObject({ setNumber: 2, setsTotal: 3, seconds: 60, exerciseId: "fysio" });
  });

  it("done and skipped sets have no steps", () => {
    expect(buildSteps([{ ...fysio, doneCount: 2 }]).map(stepKey)).toEqual(["we-f:3:both"]);
    expect(buildSteps([{ ...fysio, doneCount: 3 }])).toEqual([]);
  });

  it("a row's seconds: its top, else its bottom, else 30 s; max reads 30 s", () => {
    expect(rowSeconds(40, 60)).toBe(60);
    expect(rowSeconds(40, null)).toBe(40);
    expect(rowSeconds(null, null)).toBe(30);
    expect(rowSeconds(5, 999)).toBe(30);
  });

  it("the time left: this step's seconds left, the later steps, and a break before each", () => {
    const steps = buildSteps([fysio, plank]);
    // On step 2 of 5 with 20 s left: 20 + 60 + 30 + 30 and three 5 s breaks
    expect(secondsLeft(steps, 1, 20, 5)).toBe(155);
  });

  it("finds the step again after the list changed, or the next one still there", () => {
    const before = buildSteps([fysio, plank]);
    const after = buildSteps([plank]);
    expect(relocate(before, "we-p:1:left", after)).toBe("we-p:1:left");
    expect(relocate(before, "we-f:2:both", after)).toBe("we-p:1:left");
    expect(relocate(before, "we-p:1:right", [])).toBeNull();
  });
});
```

The card's row count rule (`max(plannedSets, last time's sets)`, at least 1) is applied by the screen when it builds `rowCount` (Task 13). It passes the card's row count, so this unit takes `rowCount` as given.

- [ ] **Step 2: Run and watch it fail.** `npx jest src/workout/warmupTimer --watchAll=false`. Expected: FAIL, module not found.

- [ ] **Step 3: Implement `queue.ts`**

```ts
import { MAX_TARGET } from "../formatTarget";
import { DEFAULT_TIMED_SEC } from "../timedRows";

export type StepSide = "both" | "left" | "right";

/** One countdown: a set of a Warm-up row, or one side of a per-side set */
export type Step = {
  workoutExerciseId: string;
  exerciseId: string;
  /** 1-based, among the card's rows */
  setNumber: number;
  setsTotal: number;
  side: StepSide;
  seconds: number;
};

/** A Warm-up row as the timer needs it, in the card order */
export type QueueRow = {
  id: string;
  exerciseId: string;
  perSide: boolean;
  /** The card's set rows (its own count, at least 1) */
  rowCount: number;
  /** Sets already logged or skipped */
  doneCount: number;
  seconds: number;
};

export const stepKey = (s: Pick<Step, "workoutExerciseId" | "setNumber" | "side">) =>
  `${s.workoutExerciseId}:${s.setNumber}:${s.side}`;

/** A timed row's seconds per set: its top, else its bottom; none or "max" gets 30 s */
export const rowSeconds = (min: number | null, max: number | null) => {
  const n = max === MAX_TARGET ? null : (max ?? min);
  return n && n > 0 ? n : DEFAULT_TIMED_SEC;
};

export const buildSteps = (rows: QueueRow[]): Step[] =>
  rows.flatMap(r => {
    const sides: StepSide[] = r.perSide ? ["left", "right"] : ["both"];
    const steps: Step[] = [];
    for (let n = r.doneCount + 1; n <= r.rowCount; n++)
      for (const side of sides)
        steps.push({
          workoutExerciseId: r.id,
          exerciseId: r.exerciseId,
          setNumber: n,
          setsTotal: r.rowCount,
          side,
          seconds: r.seconds,
        });
    return steps;
  });

/** Seconds to the end: what's left of `steps[index]`, every later step, and a break before each */
export const secondsLeft = (steps: Step[], index: number, left: number, breakSec: number) => {
  const later = steps.slice(index + 1);
  return left + later.reduce((sum, s) => sum + s.seconds, 0) + later.length * breakSec;
};

/**
 * The step to carry on with after the list was rebuilt: `key` itself when it's still there, else
 * the first later step (in the old order) that is. Null when none is left.
 */
export const relocate = (before: Step[], key: string, after: Step[]) => {
  const keys = new Set(after.map(stepKey));
  if (keys.has(key)) return key;
  const from = before.findIndex(s => stepKey(s) === key);
  const next = before.slice(from + 1).find(s => keys.has(stepKey(s)));
  return next ? stepKey(next) : null;
};
```

- [ ] **Step 4: Run and see it pass.**
- [ ] **Step 5: Commit.**

---

### Task 9: `clock.ts`, the state machine

**Files:**
- Create: `src/workout/warmupTimer/clock.ts`
- Test: `src/workout/warmupTimer/__tests__/clock.test.ts`

The clock never holds an index into the steps. It holds the current step's **key**, because the step list shrinks every time a set is logged and the screen reloads. Every function takes the steps as they are now.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "@jest/globals";
import { buildSteps } from "../queue";
import { adjust, pause, resume, skip, start, tick } from "../clock";

const S = 1000;
const steps = buildSteps([
  { id: "a", exerciseId: "fysio", perSide: false, rowCount: 2, doneCount: 0, seconds: 10 },
  { id: "p", exerciseId: "plank", perSide: true, rowCount: 1, doneCount: 0, seconds: 20 },
]);

describe("the warm-up clock", () => {
  it("step → break → next step, logging the finished set", () => {
    const c = start(steps, 0);
    const t1 = tick(c, steps, 5, 10 * S);
    expect(t1.logs).toEqual([{ workoutExerciseId: "a", sides: [{ side: "both", seconds: 10 }] }]);
    expect(t1.state).toMatchObject({ phase: "break", key: "a:2:both", length: 5 });
    const t2 = tick(t1.state, steps, 5, 15 * S);
    expect(t2.state).toMatchObject({ phase: "step", key: "a:2:both", length: 10 });
    expect(t2.left).toBe(10);
  });

  it("a 0 s break goes straight on", () => {
    expect(tick(start(steps, 0), steps, 0, 10 * S).state).toMatchObject({ phase: "step", key: "a:2:both" });
  });

  it("pause freezes, resume carries on where it was", () => {
    const p = pause(start(steps, 0), 4 * S);
    expect(tick(p, steps, 5, 100 * S).left).toBe(6);
    const r = resume(p, 100 * S);
    expect(tick(r, steps, 5, 103 * S).left).toBe(3);
  });

  it("catches up across several steps after a long gap, logging full times in order", () => {
    // 10 + 5 + 10 + 5 + 20 (left) + 5 = 55 s: right side running, 1 s in
    const t = tick(start(steps, 0), steps, 5, 56 * S);
    expect(t.logs.map(l => l.workoutExerciseId)).toEqual(["a", "a"]);
    expect(t.state).toMatchObject({ phase: "step", key: "p:1:right", leftSeconds: 20 });
    expect(t.left).toBe(19);
  });

  it("a per-side set logs both sides when the right ends", () => {
    const t = tick(start(steps, 0), steps, 5, 80 * S);
    expect(t.logs.at(-1)).toEqual({
      workoutExerciseId: "p",
      sides: [{ side: "left", seconds: 20 }, { side: "right", seconds: 20 }],
    });
    expect(t.state.phase).toBe("done");
  });

  it("skip on the right side skips the set and drops the left", () => {
    const onRight = tick(start(steps, 0), steps, 5, 56 * S).state;
    const s = skip(onRight, steps, 5, 57 * S);
    expect(s.skipped).toBe("p");
    expect(s.state.phase).toBe("done");
  });

  it("skip on the left side skips the right side too", () => {
    const onLeft = tick(start(steps, 0), steps, 5, 31 * S).state;
    expect(onLeft).toMatchObject({ phase: "step", key: "p:1:left" });
    const s = skip(onLeft, steps, 5, 32 * S);
    expect(s.skipped).toBe("p");
    expect(s.state.phase).toBe("done");
  });

  it("skip in a break starts the next step now", () => {
    const inBreak = tick(start(steps, 0), steps, 5, 11 * S).state;
    const s = skip(inBreak, steps, 5, 12 * S);
    expect(s.skipped).toBeNull();
    expect(s.state).toMatchObject({ phase: "step", key: "a:2:both", phaseStart: 12 * S });
  });

  it("± 5 s: never under 5 s in total, never under 1 s left; nothing in a break", () => {
    const c = start(steps, 0);
    expect(adjust(c, 5, 0).length).toBe(15);
    expect(adjust(adjust(c, -5, 0), -5, 0).length).toBe(5);
    // 8 s in, 10 s long: −5 s would leave −3 s, so it stops at 1 s left
    expect(adjust(c, -5, 8 * S).length).toBe(9);
    const inBreak = tick(c, steps, 5, 11 * S).state;
    expect(adjust(inBreak, 5, 11 * S)).toBe(inBreak);
  });

  it("the end", () => {
    expect(tick(start(steps, 0), steps, 5, 1000 * S).state.phase).toBe("done");
  });

  it("restored from saved state, the right side still logs the left's seconds", () => {
    // The left side was made 25 s with +5 s, then the state was saved while the right ran
    const onRight = tick(start(steps, 0), steps, 5, 56 * S).state;
    const saved = JSON.parse(JSON.stringify({ ...onRight, leftSeconds: 25 }));
    const t = tick(saved, steps, 5, 200 * S);
    expect(t.logs.at(-1)!.sides[0]).toEqual({ side: "left", seconds: 25 });
  });
});
```

- [ ] **Step 2: Run and watch it fail.** `npx jest src/workout/warmupTimer --watchAll=false`. Expected: FAIL, module not found.

- [ ] **Step 3: Implement `clock.ts`**

```ts
import { stepKey, type Step, type StepSide } from "./queue";

export type ClockState = {
  /** The step running, or the one a break leads to */
  key: string;
  phase: "step" | "break" | "done";
  /** ms; moves forward by the pause when resumed */
  phaseStart: number;
  pausedAt: number | null;
  /** This phase's seconds: the step's (after − / +), or the break's */
  length: number;
  /** A per-side set's left seconds while its right side runs */
  leftSeconds: number | null;
};

/** A set to log: one side, or left and right of a per-side set */
export type ClockLog = { workoutExerciseId: string; sides: { side: StepSide; seconds: number }[] };

const indexOf = (steps: Step[], key: string) => steps.findIndex(s => stepKey(s) === key);

const stepState = (step: Step, at: number, leftSeconds: number | null): ClockState => ({
  key: stepKey(step),
  phase: "step",
  phaseStart: at,
  pausedAt: null,
  length: step.seconds,
  leftSeconds,
});

const done = (at: number): ClockState => ({
  key: "",
  phase: "done",
  phaseStart: at,
  pausedAt: null,
  length: 0,
  leftSeconds: null,
});

/** After a step (or a skip) ends at `at`: the break before `next`, `next` itself, or the end */
const toNext = (next: Step | undefined, at: number, breakSec: number, leftSeconds: number | null) =>
  !next
    ? done(at)
    : breakSec > 0
      ? { ...stepState(next, at, leftSeconds), phase: "break" as const, length: breakSec }
      : stepState(next, at, leftSeconds);

export const start = (steps: Step[], now: number): ClockState =>
  steps.length ? stepState(steps[0], now, null) : done(now);

const elapsedMs = (c: ClockState, now: number) => (c.pausedAt ?? now) - c.phaseStart;

/**
 * Moves the clock to `now`: every phase that ended since is closed in order (a step logs its set),
 * so a phone back from the background catches up. `left` is the running phase's whole seconds left.
 */
export const tick = (state: ClockState, steps: Step[], breakSec: number, now: number) => {
  let c = state;
  const logs: ClockLog[] = [];
  while (c.phase !== "done" && elapsedMs(c, now) >= c.length * 1000) {
    const at = c.phaseStart + c.length * 1000;
    const i = indexOf(steps, c.key);
    if (i < 0) {
      c = done(at);
      break;
    }
    const step = steps[i];
    if (c.phase === "break") {
      c = { ...stepState(step, at, c.leftSeconds), pausedAt: c.pausedAt };
      continue;
    }
    let leftSeconds: number | null = null;
    if (step.side === "left") leftSeconds = c.length;
    else if (step.side === "right")
      logs.push({
        workoutExerciseId: step.workoutExerciseId,
        sides: [
          { side: "left", seconds: c.leftSeconds ?? step.seconds },
          { side: "right", seconds: c.length },
        ],
      });
    else logs.push({ workoutExerciseId: step.workoutExerciseId, sides: [{ side: "both", seconds: c.length }] });
    c = { ...toNext(steps[i + 1], at, breakSec, leftSeconds), pausedAt: c.pausedAt };
  }
  const left = c.phase === "done" ? 0 : Math.max(0, Math.ceil(c.length - elapsedMs(c, now) / 1000));
  return { state: c, logs, left };
};

export const pause = (c: ClockState, now: number): ClockState =>
  c.pausedAt != null || c.phase === "done" ? c : { ...c, pausedAt: now };

export const resume = (c: ClockState, now: number): ClockState =>
  c.pausedAt == null ? c : { ...c, phaseStart: c.phaseStart + (now - c.pausedAt), pausedAt: null };

/** − / + 5 s on the running step: at least 5 s in all and 1 s left. A break doesn't change. */
export const adjust = (c: ClockState, delta: number, now: number): ClockState => {
  if (c.phase !== "step") return c;
  const ran = Math.ceil(elapsedMs(c, now) / 1000);
  return { ...c, length: Math.max(5, ran + 1, c.length + delta) };
};

/**
 * Skip: in a step, its whole set is skipped (`skipped` is its row; a per-side set's other side goes
 * too) and the break before the next set starts. In a break, the next step starts now.
 */
export const skip = (c: ClockState, steps: Step[], breakSec: number, now: number) => {
  const at = c.pausedAt ?? now;
  const i = indexOf(steps, c.key);
  if (c.phase === "done" || i < 0) return { state: done(at), skipped: null };
  if (c.phase === "break") return { state: { ...stepState(steps[i], at, c.leftSeconds), pausedAt: c.pausedAt }, skipped: null };
  const step = steps[i];
  const next = steps[step.side === "left" ? i + 2 : i + 1];
  return { state: { ...toNext(next, at, breakSec, null), pausedAt: c.pausedAt }, skipped: step.workoutExerciseId };
};
```

Note the floor in `adjust`: `Math.max(5, ran + 1, length + delta)` makes `+5` work normally. On `−5` it stops at 5 s total, or at 1 s left (`ran + 1`).

- [ ] **Step 4: Run and see it pass.** If the catch-up case is off by one, the `>=` in `tick`'s loop is the boundary rule: a phase that has run its full length is over.
- [ ] **Step 5: Commit.**

---

### Task 10: `src/db/warmupTimer.ts`

**Files:**
- Create: `src/db/warmupTimer.ts`
- Test: `src/db/__tests__/warmupTimerDb.test.ts` (from Task 4; add cases)

- [ ] **Step 1: Write the failing tests** (append to the describe file, using `seed()`):

```ts
describe("the warm-up timer's writes", () => {
  const we = (id: string) => db.select().from(workoutExercisesTable).where(eq(workoutExercisesTable.id, id)).all()[0];
  const ti = (id: string) => db.select().from(templateItemsTable).where(eq(templateItemsTable.id, id)).all()[0];

  it("makeWarmupTimed converts today's and the routine's whole Warm-up, once", () => {
    seed();
    makeWarmupTimed("w");
    expect(we("we-fysio")).toMatchObject({ timed: true, targetMin: 60, targetMax: 60 });
    expect(we("we-plank")).toMatchObject({ timed: true, targetMin: 30, targetMax: 30 });
    expect(we("we-squat")).toMatchObject({ timed: false, targetMin: 8 });
    expect(ti("t-fysio")).toMatchObject({ timed: true, targetMin: 60 });
    // In the routine only, not in today's workout: still converted, minutes × 60
    expect(ti("t-bike")).toMatchObject({ timed: true, targetMin: 300, targetMax: 300 });
    expect(ti("t-squat")).toMatchObject({ timed: false });
    makeWarmupTimed("w");
    expect(we("we-fysio").targetMin).toBe(60);
  });

  it("setWarmupSeconds saves to today and to the matching routine row", () => {
    seed();
    makeWarmupTimed("w");
    setWarmupSeconds("we-fysio", 45);
    expect(we("we-fysio")).toMatchObject({ targetMin: 45, targetMax: 45 });
    expect(ti("t-fysio")).toMatchObject({ targetMin: 45, targetMax: 45 });
  });

  it("a workout without a routine saves to today only", () => {
    seed();
    db.update(workoutsTable).set({ presetId: null }).where(eq(workoutsTable.id, "w")).run();
    makeWarmupTimed("w");
    setWarmupSeconds("we-fysio", 45);
    expect(we("we-fysio").targetMin).toBe(45);
    expect(ti("t-fysio")).toMatchObject({ timed: false, targetMin: 20 });
  });

  it("logTimedSet logs seconds-only segments, one side or both", async () => {
    seed();
    logTimedSet("we-fysio", [{ side: "both", seconds: 58 }], "bodyweight", 80);
    logTimedSet("we-plank", [{ side: "left", seconds: 30 }, { side: "right", seconds: 25 }], "bodyweight", 80);
    const detail = await loadSession("w");
    const f = detail!.exercises.find(e => e.id === "we-fysio")!;
    expect(f.sets[0]).toMatchObject({ warmup: false, skipped: false });
    expect(f.sets[0].segments).toMatchObject([{ side: "both", reps: null, seconds: 58 }]);
    const p = detail!.exercises.find(e => e.id === "we-plank")!;
    expect(p.sets[0].segments.map(s => [s.side, s.seconds])).toEqual([["left", 30], ["right", 25]]);
  });
});
```

- [ ] **Step 2: Run and watch them fail.** `npx jest src/db/__tests__/warmupTimerDb.test.ts --watchAll=false`. Expected: FAIL, module not found.

- [ ] **Step 3: Implement `src/db/warmupTimer.ts`**

```ts
import { and, asc, eq } from "drizzle-orm";
import { db } from "../../app/_layout";
import { markDataChanged } from "../sync/upload";
import { toTimedTarget } from "../workout/timedRows";
import type { StepSide } from "../workout/warmupTimer/queue";
import { confirmSet } from "./workoutSession";
import { exercisesTable, templateItemsTable, workoutExercisesTable, workoutsTable } from "./schema";
import type { LoadStyle } from "./types";

const presetOf = (workoutId: string) =>
  db.select({ presetId: workoutsTable.presetId }).from(workoutsTable).where(eq(workoutsTable.id, workoutId)).all()[0]
    ?.presetId ?? null;

/**
 * Start warm-up, the first time: every Warm-up row of the workout and of its routine that isn't
 * timed yet becomes timed, its target converted to seconds (spec 2.3).
 */
export const makeWarmupTimed = (workoutId: string) => {
  const presetId = presetOf(workoutId);
  db.transaction(tx => {
    const today = tx
      .select({ row: workoutExercisesTable, kind: exercisesTable.kind })
      .from(workoutExercisesTable)
      .innerJoin(exercisesTable, eq(exercisesTable.id, workoutExercisesTable.exerciseId))
      .where(
        and(
          eq(workoutExercisesTable.workoutId, workoutId),
          eq(workoutExercisesTable.section, "warmup"),
          eq(workoutExercisesTable.timed, false)
        )
      )
      .all();
    for (const { row, kind } of today)
      tx.update(workoutExercisesTable)
        .set({ timed: true, ...toTimedTarget(kind, row.targetMin, row.targetMax) })
        .where(eq(workoutExercisesTable.id, row.id))
        .run();
    if (presetId == null) return;
    const routine = tx
      .select({ row: templateItemsTable, kind: exercisesTable.kind })
      .from(templateItemsTable)
      .innerJoin(exercisesTable, eq(exercisesTable.id, templateItemsTable.exerciseId))
      .where(
        and(
          eq(templateItemsTable.presetId, presetId),
          eq(templateItemsTable.section, "warmup"),
          eq(templateItemsTable.timed, false)
        )
      )
      .all();
    for (const { row, kind } of routine)
      tx.update(templateItemsTable)
        .set({ timed: true, ...toTimedTarget(kind, row.targetMin, row.targetMax) })
        .where(eq(templateItemsTable.id, row.id))
        .run();
  });
  markDataChanged();
};

/**
 * − / + 5 s: the row's new seconds, today and in its routine. The routine row is matched by order:
 * the n-th Warm-up row with this exercise today is the routine's n-th one.
 */
export const setWarmupSeconds = (workoutExerciseId: string, seconds: number) => {
  db.transaction(tx => {
    const we = tx.select().from(workoutExercisesTable).where(eq(workoutExercisesTable.id, workoutExerciseId)).all()[0];
    if (!we) return;
    tx.update(workoutExercisesTable)
      .set({ targetMin: seconds, targetMax: seconds })
      .where(eq(workoutExercisesTable.id, workoutExerciseId))
      .run();
    const presetId = tx
      .select({ presetId: workoutsTable.presetId })
      .from(workoutsTable)
      .where(eq(workoutsTable.id, we.workoutId))
      .all()[0]?.presetId;
    if (presetId == null) return;
    const nth = tx
      .select({ id: workoutExercisesTable.id })
      .from(workoutExercisesTable)
      .where(
        and(
          eq(workoutExercisesTable.workoutId, we.workoutId),
          eq(workoutExercisesTable.section, "warmup"),
          eq(workoutExercisesTable.exerciseId, we.exerciseId)
        )
      )
      .orderBy(asc(workoutExercisesTable.position))
      .all()
      .findIndex(r => r.id === workoutExerciseId);
    const item = tx
      .select({ id: templateItemsTable.id })
      .from(templateItemsTable)
      .where(
        and(
          eq(templateItemsTable.presetId, presetId),
          eq(templateItemsTable.section, "warmup"),
          eq(templateItemsTable.exerciseId, we.exerciseId)
        )
      )
      .orderBy(asc(templateItemsTable.position))
      .all()[nth];
    if (item)
      tx.update(templateItemsTable)
        .set({ targetMin: seconds, targetMax: seconds })
        .where(eq(templateItemsTable.id, item.id))
        .run();
  });
  markDataChanged();
};

/** A set the timer finished: seconds only, one segment per side */
export const logTimedSet = (
  workoutExerciseId: string,
  sides: { side: StepSide; seconds: number }[],
  loadStyle: LoadStyle,
  bodyweightKg: number | null
) =>
  confirmSet(
    workoutExerciseId,
    {
      warmup: false,
      segments: sides.map(s => ({
        kind: "full",
        side: s.side,
        reps: null,
        seconds: s.seconds,
        loadKg: null,
        bands: [],
      })),
    },
    loadStyle,
    bodyweightKg
  );
```

- [ ] **Step 4: Run and see them pass.**
- [ ] **Step 5: Commit.**

---

### Task 11: The hook

**Files:**
- Modify: `package.json`, `package-lock.json` (`npx expo install expo-keep-awake`)
- Create: `src/components/warmupTimer/useWarmupTimer.ts`
- Create: `src/workout/warmupTimer/store.ts` (kv read/write, pure enough to test)
- Test: `src/workout/warmupTimer/__tests__/store.test.ts`

- [ ] **Step 1: Add the dependency**

Run: `cd mobile && npx expo install expo-keep-awake`
Expected: `package.json` gains `expo-keep-awake`. It is already in `node_modules` as an Expo dependency, so the dev client needs no rebuild (check: `ls node_modules/expo-keep-awake/android`). If the dev build later throws "Cannot find native module 'ExpoKeepAwake'", tell the user a dev build rebuild is needed; don't rebuild yourself.

- [ ] **Step 2: Write the failing store test**

```ts
import { describe, expect, it, jest } from "@jest/globals";

jest.mock("expo-sqlite/kv-store", () => require("../../../test/kvStoreMock"));

import { Storage } from "expo-sqlite/kv-store";
import { BREAK_KEY, clearTimer, loadBreakSec, loadTimer, saveBreakSec, saveTimer } from "../store";

describe("the warm-up timer's saved state", () => {
  it("break defaults to 5 s, kept between 0 and 60", () => {
    expect(loadBreakSec()).toBe(5);
    saveBreakSec(65);
    expect(loadBreakSec()).toBe(60);
    saveBreakSec(-5);
    expect(loadBreakSec()).toBe(0);
    expect(Storage.getItemSync(BREAK_KEY)).not.toBeNull();
  });

  it("the state is kept per workout, with when the warm-up started", () => {
    const state = { key: "a:1:both", phase: "step" as const, phaseStart: 1, pausedAt: 2, length: 10, leftSeconds: null };
    saveTimer("w", state, 1);
    expect(loadTimer("w")).toEqual({ state, startedAt: 1 });
    expect(loadTimer("other")).toBeNull();
    clearTimer();
    expect(loadTimer("w")).toBeNull();
  });
});
```

The shared mock is `src/test/kvStoreMock.ts`, used the same way in `src/settings/__tests__/readinessDismissed.test.ts:3`.

- [ ] **Step 3: Run and watch it fail**, then implement `src/workout/warmupTimer/store.ts`:

```ts
import { Storage } from "expo-sqlite/kv-store";
import type { ClockState } from "./clock";

export const BREAK_KEY = "warmupTimer.breakSec";
export const STATE_KEY = "warmupTimer.state";
const DEFAULT_BREAK_SEC = 5;

export const loadBreakSec = () => {
  const n = Number(Storage.getItemSync(BREAK_KEY));
  return Storage.getItemSync(BREAK_KEY) != null && Number.isFinite(n) ? n : DEFAULT_BREAK_SEC;
};
export const saveBreakSec = (sec: number) =>
  Storage.setItemSync(BREAK_KEY, String(Math.min(60, Math.max(0, sec))));

/**
 * The running or paused timer, so a reopened workout shows it paused (spec 1.7). `startedAt` (ms)
 * is when the warm-up started, for "Warm-up done · 7:40".
 */
export const saveTimer = (workoutId: string, state: ClockState, startedAt: number) =>
  Storage.setItemSync(STATE_KEY, JSON.stringify({ workoutId, state, startedAt }));
export const loadTimer = (
  workoutId: string
): { state: ClockState; startedAt: number } | null => {
  try {
    const saved = JSON.parse(Storage.getItemSync(STATE_KEY) ?? "null");
    return saved?.workoutId === workoutId
      ? { state: saved.state as ClockState, startedAt: saved.startedAt as number }
      : null;
  } catch {
    return null;
  }
};
export const clearTimer = () => Storage.removeItemSync(STATE_KEY);
```

Run it and see it pass.

- [ ] **Step 4: Write the hook** `src/components/warmupTimer/useWarmupTimer.ts`. It has no unit test; the pure parts are tested, and the phone test in Task 13 checks the hook.

  Rules the code follows:
  - The clock lives in a **ref**. `setClock` only re-renders. Side effects (logging, `reload`, sound, saving) never run inside a state updater, because React may run an updater twice.
  - Steps arrive with their seconds already right on the first start: the screen converts untimed rows with `toTimedTarget` when it builds them (Task 13, Step 1). `start` can therefore run before the reload.
  - On mount, a saved state that was still running catches up to now once. It logs what ended while the app was closed, then shows paused.

```ts
import * as Haptics from "expo-haptics";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import { useCallback, useEffect, useRef, useState } from "react";
import { skipSet } from "../../db/workoutSession";
import { logTimedSet, makeWarmupTimed, setWarmupSeconds } from "../../db/warmupTimer";
import type { LoadStyle } from "../../db/types";
import { playRestCountdown, startsCountdown } from "../../workout/restSound";
import {
  adjust as adjustClock,
  pause as pauseClock,
  resume as resumeClock,
  skip as skipClock,
  start,
  tick,
  type ClockLog,
  type ClockState,
} from "../../workout/warmupTimer/clock";
import { relocate, secondsLeft, stepKey, type Step } from "../../workout/warmupTimer/queue";
import { clearTimer, loadBreakSec, loadTimer, saveBreakSec, saveTimer } from "../../workout/warmupTimer/store";

const KEEP_AWAKE_TAG = "warmup-timer";

/**
 * The warm-up timer on the workout screen. Steps come from the screen (rebuilt on every reload);
 * the clock lives here. `view` is "full" while it runs (and on the done screen), "bar" when paused,
 * null when off.
 */
export const useWarmupTimer = ({
  workoutId,
  active,
  historyReady,
  steps,
  allSteps,
  loadStyleOf,
  bodyweightKg,
  reload,
  onDone,
}: {
  workoutId: string;
  /** The workout is active and can be edited; a finished one never shows the timer */
  active: boolean;
  /** Last time's sets have loaded, so the steps have the card's full row counts */
  historyReady: boolean;
  /** The steps not done yet */
  steps: Step[];
  /** Every step, done ones too, for "3 of 8" */
  allSteps: Step[];
  loadStyleOf: (workoutExerciseId: string) => LoadStyle;
  bodyweightKg: number | null;
  reload: () => unknown;
  onDone: () => void;
}) => {
  const stepsRef = useRef(steps);
  stepsRef.current = steps;
  // Callbacks from the screen change on every render; held in refs so the interval and the done
  // timeout don't restart after each logged set
  const loadStyleRef = useRef(loadStyleOf);
  loadStyleRef.current = loadStyleOf;
  const reloadRef = useRef(reload);
  reloadRef.current = reload;
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;
  const clockRef = useRef<ClockState | null>(null);
  const startedAt = useRef<number>(Date.now());
  const pausedSteps = useRef<Step[]>(steps);
  const prevLeft = useRef<number | null>(null);
  const [clock, setClock] = useState<ClockState | null>(null);
  const [left, setLeft] = useState(0);
  const [breakSec, setBreakSecState] = useState(loadBreakSec);
  const [finished, setFinished] = useState<number | null>(null);

  const writeLogs = useCallback(
    (logs: ClockLog[]) => {
      for (const log of logs)
        logTimedSet(log.workoutExerciseId, log.sides, loadStyleRef.current(log.workoutExerciseId), bodyweightKg);
      if (logs.length) reloadRef.current();
    },
    [bodyweightKg]
  );

  /** The one place the clock changes: ref, render and saved state */
  const commit = useCallback(
    (next: ClockState | null) => {
      clockRef.current = next;
      setClock(next);
      if (next && next.phase !== "done") saveTimer(workoutId, next, startedAt.current);
      else clearTimer();
    },
    [workoutId]
  );

  // A reopened workout: catch a running timer up to now (logging what ended), then show it paused.
  // Waits for last time's sets, or a step past the routine's planned sets would look gone
  useEffect(() => {
    if (!historyReady) return;
    const saved = loadTimer(workoutId);
    if (!saved) return;
    // Paused, then the workout was finished: the timer is over
    if (!active) {
      clearTimer();
      return;
    }
    startedAt.current = saved.startedAt;
    const now = Date.now();
    const t = tick(saved.state, stepsRef.current, loadBreakSec(), saved.state.pausedAt ?? now);
    writeLogs(t.logs);
    pausedSteps.current = stepsRef.current;
    setLeft(t.left);
    commit(t.state.phase === "done" ? null : pauseClock(t.state, now));
    // Only on opening the workout, once its history is in
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workoutId, historyReady]);

  const runTick = useCallback(() => {
    const c = clockRef.current;
    if (!c || c.phase === "done" || c.pausedAt != null) return;
    const t = tick(c, stepsRef.current, breakSec, Date.now());
    writeLogs(t.logs);
    if (t.state.phase === "step" && startsCountdown(prevLeft.current, t.left)) {
      playRestCountdown();
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    prevLeft.current = t.left;
    setLeft(t.left);
    if (t.state.phase === "done") {
      commit(t.state);
      setFinished(Math.round((Date.now() - startedAt.current) / 1000));
    } else if (t.state.phase !== c.phase || t.state.key !== c.key) commit(t.state);
    else clockRef.current = t.state;
  }, [breakSec, commit, writeLogs]);

  const running = !!clock && clock.phase !== "done" && clock.pausedAt == null;
  useEffect(() => {
    if (!running) return;
    runTick();
    const id = setInterval(runTick, 250);
    activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => {});
    return () => {
      clearInterval(id);
      deactivateKeepAwake(KEEP_AWAKE_TAG);
    };
  }, [running, runTick]);

  // "Warm-up done · 7:40" for 2 s, then close and go to Main
  useEffect(() => {
    if (finished == null) return;
    const id = setTimeout(() => {
      setFinished(null);
      commit(null);
      onDoneRef.current();
    }, 2000);
    return () => clearTimeout(id);
  }, [finished, commit]);

  const startTimer = () => {
    makeWarmupTimed(workoutId);
    reloadRef.current();
    startedAt.current = Date.now();
    prevLeft.current = null;
    const c = start(stepsRef.current, Date.now());
    setLeft(c.length);
    commit(c);
  };
  const pause = () => {
    const c = clockRef.current;
    if (!c) return;
    pausedSteps.current = stepsRef.current;
    commit(pauseClock(c, Date.now()));
  };
  /**
   * The clock as it stands now. A paused clock's step may be gone (the workout changed while
   * paused): it moves to that step again, or the next one left; null when none is left.
   */
  const current = (): ClockState | null => {
    const c = clockRef.current;
    if (!c || c.pausedAt == null) return c;
    const key = relocate(pausedSteps.current, c.key, stepsRef.current);
    if (!key) return null;
    return key === c.key
      ? c
      : { ...start(stepsRef.current.filter(s => stepKey(s) === key), c.pausedAt), pausedAt: c.pausedAt };
  };
  const resume = () => {
    if (clockRef.current?.pausedAt == null) return;
    const c = current();
    if (!c) return commit(null);
    commit(resumeClock(c, Date.now()));
  };
  const adjust = (delta: number) => {
    const c = current();
    if (!c) return commit(null);
    const next = adjustClock(c, delta, Date.now());
    if (next === c) return;
    const step = stepsRef.current.find(s => stepKey(s) === c.key);
    if (step) {
      setWarmupSeconds(step.workoutExerciseId, next.length);
      reloadRef.current();
    }
    commit(next);
    // A paused clock doesn't tick, so its shown time follows here
    setLeft(Math.max(1, Math.ceil(next.length - ((next.pausedAt ?? Date.now()) - next.phaseStart) / 1000)));
  };
  const skip = () => {
    const c = current();
    if (!c) return commit(null);
    const s = skipClock(c, stepsRef.current, breakSec, Date.now());
    if (s.skipped) {
      skipSet(s.skipped);
      reloadRef.current();
    }
    if (s.state.phase === "done") setFinished(Math.round((Date.now() - startedAt.current) / 1000));
    commit(s.state);
    if (s.state.phase !== "done") setLeft(s.state.length);
  };
  const stop = () => {
    commit(null);
    setLeft(0);
  };
  const setBreakSec = (sec: number) => {
    saveBreakSec(sec);
    setBreakSecState(loadBreakSec());
  };

  const index = clock ? steps.findIndex(s => stepKey(s) === clock.key) : -1;
  const inBreak = clock?.phase === "break";
  // In a break, `left` is the break's; the step after it hasn't started
  const totalLeft =
    index < 0 ? 0 : secondsLeft(steps, index, inBreak ? steps[index].seconds : left, breakSec) + (inBreak ? left : 0);

  return {
    view: !active
      ? null
      : finished != null
        ? ("full" as const)
        : !clock || clock.phase === "done"
          ? null
          : clock.pausedAt != null
            ? ("bar" as const)
            : ("full" as const),
    phase: clock?.phase ?? null,
    /** Null when the saved step is gone (the bar then shows "Warm-up" and Resume finds the next) */
    step: index >= 0 ? steps[index] : null,
    next: index >= 0 ? ((inBreak ? steps[index] : steps[index + 1]) ?? null) : null,
    position: clock ? allSteps.findIndex(s => stepKey(s) === clock.key) + 1 : 0,
    total: allSteps.length,
    left,
    totalLeft,
    breakSec,
    finishedSec: finished,
    startTimer,
    pause,
    resume,
    adjust,
    skip,
    stop,
    setBreakSec,
  };
};
```

- [ ] **Step 5: Typecheck.** `npx tsc --noEmit 2>&1 | grep -c "error TS"` must equal the baseline.
- [ ] **Step 6: Commit** (store, store test, hook, package files).

---

### Task 12: Player and bar

**Files:**
- Create: `src/components/warmupTimer/WarmupPlayer.tsx`
- Create: `src/components/warmupTimer/WarmupBar.tsx`

Load the `design-library` skill first. Look at `src/components/warmups/ReadyWarmupSheet.tsx` for how `Picture`, `P`, `Icon` and `RealButton` are used in a warm-up context. Both components only take props; the hook's return value spreads into them.

- [ ] **Step 1: `WarmupPlayer.tsx`**. Layout, top to bottom, on a full-screen `Animated.View` (`absolute inset-0 bg-background`, `zIndex` above the list, `entering={FadeIn.duration(220).easing(Easing.out(Easing.cubic))}`, `exiting={FadeOut.duration(180)}`):

  1. Header row, inside the safe-area top inset:
     - `P` "<title> · {position} of {total}" in 13 px uppercase `#a1a1a6`;
     - on the right, the time left `clockText(totalLeft)` and a `✕` (`Icon name="close"`, 44 × 44 hit area, `accessibilityLabel="Stop warm-up"`) calling `stop`;
     - under it, a 4 px progress bar: track `#2c2c2e`, fill `WARMUP_ORANGE`, width `(position - 1) / total`.
  2. In a step: `Picture exercise={exerciseOf(step.exerciseId)} height={240}` in a rounded-3xl overflow-hidden box, then:
     - the name (`P`, 28 px, bold);
     - `LEFT SIDE` / `RIGHT SIDE` in `WARMUP_ORANGE` for per-side steps;
     - "Set {setNumber} of {setsTotal}" when `setsTotal > 1`.
  3. In a break: the label "Break", then the **next** step's picture at a smaller height (160), its name and its side.
  4. The countdown: `clockText(left)` in 96 px tabular numbers (`fontVariant: ["tabular-nums"]`).
  5. Controls in a row:
     - `RealButton variant="neutral" icon="remove" title="5 s"` → `adjust(-5)`;
     - a big round `RealButton color={WARMUP_ORANGE} icon="pause"` → `pause`;
     - `RealButton variant="neutral" icon="add" title="5 s"` → `adjust(5)`;
     - under them, `RealButton variant="neutral" size="pillSm" title="Skip" icon="skip"` → `skip`;
     - in a break, hide − / + (render empty 1:1 spacers so the layout doesn't jump).
  6. Next-up strip at the bottom: "Next: {next name, or 'Right side' when next is the same row's right side}" on the left. On the right, a tappable "break {breakSec} s" that toggles an inline − / + (steps of 5, calls `setBreakSec(breakSec ± 5)`).
  7. When `finishedSec != null`: replace everything under the header with a centred "Warm-up done · {clockText(finishedSec)}" (FadeIn, 28 px), with `WARMUP_ORANGE` `Icon name="check-circle"` above it.

  Hardware back (`BackHandler`) while the player shows calls `pause` and returns `true`.

  Show times with a local `clockText = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}``. Don't import `src/workout/formatClock.ts`: its `formatClock` takes milliseconds.

  Props: the hook's return value plus `title: string` and `exerciseOf: (id: string) => SelectExercise | undefined`.

- [ ] **Step 2: `WarmupBar.tsx`**. A card, `rounded-2xl bg-[#1c1c1e] px-3 py-3` with a soft shadow (it floats over the list), entering FadeIn. When `step` is null (the saved step is gone), row 1 shows only "Warm-up · paused" and Resume finds the next step:
  - row 1: `Picture` at 44 px in a 44 × 44 rounded-xl box, then the name and "{Left side · }{position} of {total}" under it (13 px `#a1a1a6`), and the frozen `clockText(left)` on the right (24 px, tabular);
  - row 2: −5 s, a `RealButton color={WARMUP_ORANGE} icon="play" title="Resume"` → `resume`, +5 s, Skip.

  In a break, row 1 shows the next step with "Break". The screen pins the bar over the list (Task 13, Step 4).

- [ ] **Step 3: Typecheck**, then **commit**.

---

### Task 13: Wire it into the workout screen

**Files:**
- Modify: `app/workout/[id].tsx`

- [ ] **Step 1: Build the steps.** After `ghostsByExercise` (≈ line 497), add:

```ts
  /** The Warm-up rows as the warm-up timer plays them, top to bottom (see warmupTimer/queue) */
  const warmupRows = useMemo(
    () =>
      detail.exercises
        .filter(we => we.section === "warmup" && we.status !== "skipped")
        .sort((a, b) => a.position - b.position)
        .map(we => ({
          id: we.id,
          exerciseId: we.exerciseId,
          perSide: we.exercise.perSide,
          // The card's own rows: max(plannedSets, last time's sets), at least 1
          rowCount: Math.max(1, ghostsByExercise.get(we.id)?.length ?? we.plannedSets),
          doneCount: we.sets.filter(s => !s.warmup).length,
          // A row not timed yet counts as it will be once Start warm-up converts it, so the
          // button's minutes and the first step are right before the reload
          seconds: we.timed
            ? rowSeconds(we.targetMin, we.targetMax)
            : toTimedTarget(we.exercise.kind, we.targetMin, we.targetMax).targetMax,
        })),
    [detail.exercises, ghostsByExercise]
  );
  const warmupSteps = useMemo(() => buildSteps(warmupRows), [warmupRows]);
  const allWarmupSteps = useMemo(
    () => buildSteps(warmupRows.map(r => ({ ...r, doneCount: 0 }))),
    [warmupRows]
  );
```

Check the name of the memo at ≈ line 497 that maps `applyPlannedDrafts(...)` per exercise (the card's rows) and use it in place of `ghostsByExercise` if it differs. `skipped` (from `skipSessionExercise`) is the row status that hides a card's rows; if the status values differ, check `unskipSessionExercise`.

- [ ] **Step 2: The hook.** After `scrollToCard`:

```ts
  const warmupTimer = useWarmupTimer({
    workoutId: workout.id,
    active: isActive && editable,
    historyReady,
    steps: warmupSteps,
    allSteps: allWarmupSteps,
    loadStyleOf: weId => (detail.exercises.find(e => e.id === weId)?.exercise.loadStyle ?? "bodyweight") as LoadStyle,
    bodyweightKg: workout.bodyweightKg,
    reload,
    onDone: () => {
      // `detail.exercises` isn't in card order; `cards` is
      const main = cards.find(c => c[0].section === "main");
      if (main) scrollToCard(main[0].id);
    },
  });
```

Import `buildSteps`, `rowSeconds` and `secondsLeft` from `../../src/workout/warmupTimer/queue`, `toTimedTarget` from `../../src/workout/timedRows`, `useWarmupTimer` and the two components from `../../src/components/warmupTimer/…`, and `WARMUP_ORANGE` from `../../src/components/warmups/ReadyWarmupCard`. `loadSession` overrides the kind only for timed rows, so `we.exercise.kind` is the real kind for a row not timed yet.

The hook keeps `onDone`, `loadStyleOf` and `reload` in refs, so plain inline functions are fine here.

`historyReady`: add `const [historyReady, setHistoryReady] = useState(false);`, and call `setHistoryReady(true)` in the `loadHistory(...).then(...)` callback (≈ line 389) after `setLastEntryByWe`. Check that `isActive` and `editable` are the screen's names for "active" and "can be edited"; if not, use what the screen uses (`showMenu={editable}` ≈ line 1325).

- [ ] **Step 3: The Start button** in the Warm-up header (≈ line 1448, next to the dev button):

```tsx
                      {header === "warmup" && editable && workout.status === "active" && warmupSteps.length > 0 && !warmupTimer.view && (
                        <RealButton
                          size="pillSm"
                          color={WARMUP_ORANGE}
                          icon="play"
                          title={`Start warm-up · ${Math.max(1, Math.round(secondsLeft(warmupSteps, 0, warmupSteps[0].seconds, warmupTimer.breakSec) / 60))} min`}
                          onPress={warmupTimer.startTimer}
                        />
                      )}
```

Check what the screen calls the "can be edited" flag (`editable` is used for `showMenu` at ≈ line 1325) and the active check (`isActive`). Use those.

- [ ] **Step 4: The bar and the player.** The bar is pinned (spec §1.5), so it sits outside the `Animated.ScrollView`. Render `<WarmupBar …/>` inside the `KeyboardAvoidingView`, after the ScrollView, when `warmupTimer.view === "bar"`. Wrap it in `<View style={{ position: "absolute", left: 16, right: 16, top: insets.top + SLIM_BAR_HEIGHT + 8 }}>`. While the bar shows, add the bar's height (measure it with `onLayout`) to the ScrollView's `contentContainerStyle.paddingTop`, so it never covers the first card when scrolled to the top. Render `<WarmupPlayer …/>` as the last child of the root `View`, after the `KeyboardAvoidingView`, when `warmupTimer.view === "full"`. Pass `title={SECTION_LABEL.warmup}` and `exerciseOf={id => exerciseById.get(id)}`.

- [ ] **Step 5: Typecheck and run all tests**

Run: `npx tsc --noEmit 2>&1 | grep -c "error TS"` (baseline) and `npx jest --watchAll=false 2>&1 | tail -5` (all pass).

- [ ] **Step 6: Phone test (dev build only).** Follow the memories "Test on phone yourself" and "Phone: dev vs preview":
  - `adb shell dumpsys activity activities | grep topResumedActivity` must show `com.tomimarkus991.impulse.dev`;
  - never touch the preview app;
  - before changing data, back up `files/SQLite/db.db` **with** its `-wal` and `-shm`.

  Walk:
  1. Open a Legs workout and tap **Start warm-up**. The Füsio card now reads "3 × 60 s".
  2. Full screen: the countdown, then the break, then the next step.
  3. Pause: the bar is over the list, and the list scrolls.
  4. Resume: full screen again.
  5. +5 s: the routine's Füsio reads 65 s in the routine editor.
  6. Skip: the set shows skipped.
  7. A per-side drill runs left, then right.
  8. Background the app for 30 s, then come back: the time has caught up.
  9. ✕, then reopen: no bar (stopped). Start again, pause, kill the app, reopen the workout: the bar shows paused.
  10. Let it finish: "Warm-up done" shows, then it scrolls to Main.

  Take a screenshot at each step (`adb exec-out screencap -p > shot.png && sips -Z 900 shot.png`) and look at it.

- [ ] **Step 7: Commit.**

---

### Task 14: Review

- [ ] Dispatch one `superpowers-extended-cc:code-reviewer` (or `implementation-validator`) over `main..feat/warmup-timer` against the spec. Fix the findings.
- [ ] Use `superpowers-extended-cc:finishing-a-development-branch`.
