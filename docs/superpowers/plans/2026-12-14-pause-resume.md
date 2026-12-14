# Coming Back After a Long Pause — Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers-extended-cc:subagent-driven-development (if subagents available) or superpowers-extended-cc:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** When a workout resumes after a pause of 1 h or more, offer a warm-up sized to the pause and to what's left, lock painful-spot exercises again, ask readiness again, remind while paused, and show the pauses on the finish page and the calendar.

**Architecture:** Pure logic in two new modules: `src/workout/rewarm.ts` (what's left, the pick, the drills, the spots to re-warm) and `src/workout/pauseSummary.ts` (totals, long pauses, split session). One migration adds `workout.resumeReadiness` and `workout_exercise.rewarm`. `resumeWorkout` returns the closed pause's length. The workout screen opens a new `WelcomeBackSheet` when that length is ≥ 60 min. A new `pausedReminder.ts` mirrors `unfinishedReminder.ts`.

**Tech Stack:** Expo / React Native, drizzle-orm on expo-sqlite (better-sqlite3 in tests), Jest, expo-notifications.

**Spec:** `docs/superpowers/specs/2026-12-14-pause-resume-design.md`

**Conventions (read once):**
- All paths are relative to `mobile/`. Run tests from `mobile/` with `npx jest <path>` (the `test` script uses `--watchAll`; don't use it).
- Type check: `npx tsc --noEmit`. Format: `npx prettier --write <files>`.
- Migrations are hand-written: a `.sql` file, a `_journal.json` entry, and an import in `src/drizzle/migrations.js` (see commit `64c6d57`). Column names are camelCase.
- DB tests use the in-memory DB: copy the three `jest.mock` lines from `src/db/__tests__/readyWarmupDb.test.ts:15-17`.
- Commits go through the `/commit` skill: `type(scope): Capitalised subject of 3+ words`, last body line `Changelog: Feature`.
- Per the user's preference, no per-task code reviews: one review after the last task.

---

## File map

| File | Change |
|---|---|
| `src/drizzle/0063_pause_resume.sql`, `meta/_journal.json`, `migrations.js` | New migration |
| `src/db/schema.ts` | `resumeReadiness`, `rewarm` columns |
| `src/backup/backup.ts` | Parse both columns |
| `src/workout/pauseSummary.ts` | **New.** `pauseSummary`, `longPauses`, `isSplitSession`, `formatPause` |
| `src/workout/rewarm.ts` | **New.** `LONG_PAUSE_MS`, `isLeft`, `leftToDo`, `rewarmPick`, `rewarmDrills`, `spotsToRewarm` |
| `src/workout/pause.ts`, `src/db/workoutSession.ts` | `closedPauseMs`; `resumeWorkout` returns it |
| `src/db/warmupRows.ts` | `insertWarmupRowsTx` takes `rewarm` |
| `src/db/workoutSession.ts` | `addRewarmDrills` |
| `src/db/guardrails.ts`, `src/workout/guardrails/spotLock.ts` | `rewarmSpotDrills`; export `easedBy` |
| `src/db/progressHistory.ts` | Lower of the two readiness values |
| `src/components/workout/WelcomeBackSheet.tsx` | **New.** The sheet |
| `app/workout/[id].tsx` | Open the sheet on the three resume paths; wire add / readiness / light offer |
| `src/components/workout/WorkoutHero.tsx`, `WorkoutBubble.tsx`, `src/workout/ongoingNotification.ts` | Paused-for text |
| `src/workout/pausedReminder.ts` (+ pure plan in `src/workout/unfinished.ts`'s style) , `src/hooks/EventContext.tsx`, `app/_layout.tsx` | 2 h reminder |
| `src/components/workout/FinishPage.tsx`, `SectionTimesCard.tsx` | Pause line, bar, Pauses list, readiness change, split tag, keep re-warm rows out of the checklist |
| `src/db/workoutSession.ts` (`loadWorkoutStatuses`), `EventContext.tsx`, `src/components/calendar/week/WeekEventCard.tsx` | Split badge on the calendar |

---

### Task 1: Migration and columns

**Files:**
- Create: `src/drizzle/0063_pause_resume.sql`
- Modify: `src/drizzle/meta/_journal.json`, `src/drizzle/migrations.js`, `src/db/schema.ts`, `src/backup/backup.ts`
- Test: `src/backup/__tests__/backup.test.ts`

- [ ] **Step 1: Write the migration**

`src/drizzle/0063_pause_resume.sql`:
```sql
-- The readiness picked on coming back from a long pause; the start one stays in `readiness`
ALTER TABLE `workout` ADD `resumeReadiness` integer;--> statement-breakpoint
-- Warm-up rows added after a long pause: kept out of the finish page's routine suggestions
ALTER TABLE `workout_exercise` ADD `rewarm` integer DEFAULT false NOT NULL;
```

Append to `_journal.json` `entries` (after idx 62):
```json
    {
      "idx": 63,
      "version": "6",
      "when": 1797513355080,
      "tag": "0063_pause_resume",
      "breakpoints": true
    }
```

In `migrations.js`: add `import m0063 from './0063_pause_resume.sql';` after the `m0062` import, and `m0063` after `m0062` in the migrations object (mind the comma after `m0062`).

- [ ] **Step 2: Add the columns to the schema**

In `src/db/schema.ts`, `workoutsTable`, after `readiness: int(),`:
```ts
  /** How ready the user felt on coming back from a long pause, 1–5; null when not asked or skipped */
  resumeReadiness: int(),
```
In `workoutExercisesTable`, after `guardrail: text(),`:
```ts
  // Added by the welcome-back sheet after a long pause (workout/rewarm): not offered to the routine
  rewarm: int({ mode: "boolean" }).notNull().default(false),
```

- [ ] **Step 3: Write the failing backup test**

Open `src/backup/__tests__/backup.test.ts`, find the existing round-trip test for a workout (search `readiness`) and add, in the same style, a test that a workout with `resumeReadiness: 2` and a workout exercise with `rewarm: true` parse back with those values, and that a backup row without the fields parses to `resumeReadiness: null` and `rewarm: false`.

- [ ] **Step 4: Run it, expect FAIL**

Run: `npx jest src/backup/__tests__/backup.test.ts`
Expected: FAIL — `resumeReadiness` / `rewarm` missing from the parsed rows.

- [ ] **Step 5: Parse the columns**

In `src/backup/backup.ts`, the workout parser, after `readiness: num(r.readiness),`:
```ts
    // Absent in backups made before long pauses asked again
    resumeReadiness: num(r.resumeReadiness),
```
In `parseWorkoutExercise`, after the `guardrail` field (match how the other booleans there are read, e.g. `bumpUndone`):
```ts
    // Absent in backups made before re-warm rows
    rewarm: bool(r.rewarm),
```
(`bool` is the existing helper, `backup.ts:90`.)

- [ ] **Step 5b: Fix the typed literals the new required fields break.** Both columns become required on `SelectWorkout` / `SelectWorkoutExercise`. Commit `2e6c64d` (the `timed` column) touched the same places; follow it:
  - `src/workout/planWorkout.ts:10-32` (`planFromTemplate`): add `rewarm: false`.
  - `src/workout/__tests__/planWorkout.test.ts:80,102`: expect `rewarm: false`.
  - `src/backup/__tests__/backup.test.ts:117,203` (`satisfies`): add `resumeReadiness: null` / `rewarm: false`.
  - `src/workout/__tests__/changeStep.test.ts:12`, `swapExercise.test.ts`: add `rewarm: false` to the fixtures.
  - Then `npx tsc --noEmit` and fix any other literal it names the same way.

- [ ] **Step 6: Run tests, expect PASS**

Run: `npx jest src/backup src/db/__tests__/readyWarmupDb.test.ts && npx tsc --noEmit`
Expected: PASS, no type errors. (The DB test proves the migration runs in `memoryDb`.)

- [ ] **Step 7: Commit** — `feat(pause): Add resume readiness and rewarm columns`

---

### Task 2: Pause summary

**Files:**
- Create: `src/workout/pauseSummary.ts`
- Test: `src/workout/__tests__/pauseSummary.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "@jest/globals";
import { formatPause, isSplitSession, longPauses, pauseSummary } from "../pauseSummary";

const T0 = "2026-12-14T08:00:00.000Z";
const at = (min: number) => new Date(Date.parse(T0) + min * 60_000).toISOString();
const ms = (min: number) => min * 60_000;
const w = (pauses: [string, string][], pausedMs = 0) => ({
  pauses: JSON.stringify(pauses),
  pausedMs,
});

describe("pauseSummary", () => {
  it("is empty without a pause", () => {
    expect(pauseSummary(w([]))).toEqual({ count: 0, totalMs: 0, pauses: [] });
  });

  it("counts and adds up the recorded pauses", () => {
    const s = pauseSummary(w([[at(10), at(15)], [at(30), at(282)]], ms(257)));
    expect(s.count).toBe(2);
    expect(s.totalMs).toBe(ms(257));
    expect(s.pauses[1]).toEqual({ start: at(30), end: at(282), ms: ms(252) });
  });

  it("has only the total for a workout from before pauses were recorded", () => {
    expect(pauseSummary(w([], ms(40)))).toEqual({ count: null, totalMs: ms(40), pauses: [] });
  });
});

describe("longPauses / isSplitSession", () => {
  it("a 59 min pause isn't long", () => {
    expect(longPauses(w([[at(0), at(59)]]))).toHaveLength(0);
    expect(isSplitSession(w([[at(0), at(59)]]))).toBe(false);
  });

  it("a 60 min pause is", () => {
    expect(longPauses(w([[at(0), at(60)]]))).toHaveLength(1);
    expect(isSplitSession(w([[at(0), at(60)]]))).toBe(true);
  });

  it("an old workout with only a total is never split", () => {
    expect(isSplitSession(w([], ms(300)))).toBe(false);
  });
});

describe("formatPause", () => {
  it("reads as hours and minutes", () => {
    expect(formatPause(ms(45))).toBe("45 min");
    expect(formatPause(ms(60))).toBe("1 h");
    expect(formatPause(ms(252))).toBe("4 h 12 min");
  });
});
```

- [ ] **Step 2: Run it, expect FAIL** — `npx jest src/workout/__tests__/pauseSummary.test.ts` → cannot find module.

- [ ] **Step 3: Implement**

`src/workout/pauseSummary.ts`:
```ts
import { parsePauses } from "./sectionTimes";

/** A pause this long or longer cools the body down: the welcome-back sheet and the split badge */
export const LONG_PAUSE_MS = 60 * 60_000;

export type PauseSpan = { start: string; end: string; ms: number };

type Paused = { pauses?: string | null; pausedMs: number };

const spans = (w: Paused): PauseSpan[] =>
  parsePauses(w.pauses).map(([start, end]) => ({
    start,
    end,
    ms: Math.max(0, Date.parse(end) - Date.parse(start)),
  }));

/**
 * The workout's pauses for the finish page. A workout from before each pause was recorded has
 * only `pausedMs`: its count is null and its list empty.
 */
export const pauseSummary = (w: Paused) => {
  const pauses = spans(w);
  return {
    count: pauses.length || (w.pausedMs > 0 ? null : 0),
    totalMs: w.pausedMs,
    pauses,
  };
};

export const longPauses = (w: Paused) => spans(w).filter(p => p.ms >= LONG_PAUSE_MS);

/** Some pause of an hour or more: started in the morning, finished in the evening */
export const isSplitSession = (w: Paused) => longPauses(w).length > 0;

/** "45 min", "1 h", "4 h 12 min" */
export const formatPause = (ms: number) => {
  const total = Math.max(1, Math.round(ms / 60_000));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
};
```

The spec's `longest` field is left out: nothing reads it.

- [ ] **Step 4: Run it, expect PASS.**

- [ ] **Step 5: Commit** — `feat(pause): Summarise a workout's pauses`

---

### Task 3: Re-warm logic

**Files:**
- Create: `src/workout/rewarm.ts`
- Modify: `src/workout/guardrails/spotLock.ts` (export `easedBy`)
- Test: `src/workout/__tests__/rewarm.test.ts`

Rows here use the shape the screen already has (`SessionExercise`): `{ id, exerciseId, section, status, plannedSets, sets: { skipped: boolean; warmup: boolean }[], guardrail }` plus a `name` and `pattern` from the exercise. `sets` includes ramp-up sets (`workout_set.warmup`, `schema.ts:168`); they don't count toward the row's planned sets (as in `changeStep.ts:62`, `finishSummary.ts:84`).

- [ ] **Step 1: Export `easedBy`** in `src/workout/guardrails/spotLock.ts` (change `const easedBy` to `export const easedBy`).

- [ ] **Step 2: Write the failing test**

```ts
import { describe, expect, it } from "@jest/globals";
import { readyWarmup } from "../readyWarmups";
import { isLeft, leftToDo, rewarmDrills, rewarmPick, spotsToRewarm } from "../rewarm";

const min = (m: number) => m * 60_000;
const row = (id: string, section: string, sets: number, planned = 3, extra = {}) => ({
  id,
  exerciseId: id,
  name: id,
  pattern: section === "accessory" ? "core" : "legs",
  section,
  status: "planned",
  plannedSets: planned,
  sets: Array.from({ length: sets }, () => ({ skipped: false, warmup: false })),
  guardrail: null,
  ...extra,
});

describe("leftToDo", () => {
  it("keeps main and accessory rows with a set not done or skipped", () => {
    const rows = [
      row("warm", "warmup", 0, 1),
      row("squat", "main", 3),
      row("lunge", "main", 1),
      row("calf", "accessory", 0),
      row("gone", "accessory", 0, 3, { status: "skipped" }),
    ];
    expect(leftToDo(rows).map(r => r.id)).toEqual(["lunge", "calf"]);
  });

  it("counts a skipped set as handled", () => {
    const r = row("squat", "main", 0, 2);
    r.sets = [
      { skipped: true, warmup: false },
      { skipped: false, warmup: false },
    ];
    expect(isLeft(r)).toBe(false);
  });

  it("doesn't count ramp-up sets", () => {
    const r = row("squat", "main", 0, 3);
    r.sets = [
      { skipped: false, warmup: true },
      { skipped: false, warmup: true },
      { skipped: false, warmup: false },
    ];
    expect(isLeft(r)).toBe(true);
  });

  it("treats 0 planned sets as one", () => {
    expect(isLeft(row("x", "main", 0, 0))).toBe(true);
    expect(isLeft(row("x", "main", 1, 0))).toBe(false);
  });
});

describe("rewarmPick", () => {
  const main = [row("squat", "main", 0)];
  const acc = [row("calf", "accessory", 0)];
  it.each([
    [min(60), main, "short"],
    [min(119), main, "short"],
    [min(120), main, "full"],
    [min(60), acc, "none"],
    [min(120), acc, "short"],
    [min(300), [], "finish"],
  ])("%p ms with %j left → %s", (ms, left, pick) => {
    expect(rewarmPick(ms as number, left as never)).toBe(pick);
  });
});

describe("rewarmDrills", () => {
  const legs = readyWarmup("legs");
  it("full is the whole ready warm-up, short its first 3, none nothing", () => {
    expect(rewarmDrills("legs", "full")).toEqual(legs.drills);
    expect(rewarmDrills("legs", "short")).toEqual(legs.drills.slice(0, 3));
    expect(rewarmDrills("legs", "none")).toEqual([]);
  });
});

describe("spotsToRewarm", () => {
  const action = {
    id: "a1",
    kind: "fix",
    undoneAt: null,
    fix: { kind: "easeSpot", spot: { kind: "joint", part: "knee" } },
  };
  const eased = (sets: number) =>
    row("squat", "main", sets, 3, {
      guardrail: {
        actionIds: ["a1"],
        easeStep: 1,
        undone: false,
        drillsSkipped: false,
      },
    });

  it("returns a live ease back in whose eased exercise is still left", () => {
    expect(spotsToRewarm([eased(1)], [action] as never).map(a => a.id)).toEqual(["a1"]);
  });

  it("skips one whose eased exercises are all done", () => {
    expect(spotsToRewarm([eased(3)], [action] as never)).toEqual([]);
  });

  it("skips an undone action", () => {
    expect(spotsToRewarm([eased(1)], [{ ...action, undoneAt: "x" }] as never)).toEqual([]);
  });
});
```

- [ ] **Step 3: Run it, expect FAIL** — `npx jest src/workout/__tests__/rewarm.test.ts`.

- [ ] **Step 4: Implement**

`src/workout/rewarm.ts`:
```ts
/**
 * Coming back after a long pause (spec 2026-12-14): what is left to do, how big a warm-up it
 * needs, and which ease back ins need their spot drills again.
 */
import { easedBy, type LockRow } from "./guardrails/spotLock";
import type { GuardrailAction } from "./guardrails/types";
import { LONG_PAUSE_MS } from "./pauseSummary";
import { readyWarmup, type ReadyWarmupKey, type WarmupDrill } from "./readyWarmups";

export { LONG_PAUSE_MS };
/** From this long, a main exercise left gets the full warm-up, an accessory one a short one */
export const FULL_AFTER_MS = 2 * 60 * 60_000;
/** Drills in a short re-warm: the ready warm-up's first ones */
export const SHORT_DRILLS = 3;

export type RewarmSize = "none" | "short" | "full";
export type RewarmPick = RewarmSize | "finish";

type Row = Omit<LockRow, "sets"> & {
  section: string;
  sets: { skipped: boolean; warmup: boolean }[];
};

/**
 * A row with a working set neither done nor skipped; ramp-up sets don't count, and 0 planned sets
 * ("as many as last time") counts as 1
 */
export const isLeft = (r: Row) =>
  r.status !== "skipped" && r.sets.filter(s => !s.warmup).length < Math.max(1, r.plannedSets);

/** Main and Accessory rows left, in workout order; the old warm-up isn't what the body needs now */
export const leftToDo = <R extends Row>(rows: R[]) =>
  rows.filter(r => r.section !== "warmup" && isLeft(r));

export const rewarmPick = (pauseMs: number, left: { section: string }[]): RewarmPick => {
  if (!left.length) return "finish";
  const long = pauseMs >= FULL_AFTER_MS;
  if (left.some(r => r.section === "main")) return long ? "full" : "short";
  return long ? "short" : "none";
};

export const rewarmDrills = (
  key: ReadyWarmupKey,
  size: RewarmSize,
  library?: { has: (id: string) => boolean }
): WarmupDrill[] => {
  if (size === "none") return [];
  const { drills } = readyWarmup(key, library);
  return size === "full" ? drills : drills.slice(0, SHORT_DRILLS);
};

/** Live ease back ins with an eased exercise still left: their spot drills go in again */
export const spotsToRewarm = (rows: Row[], actions: GuardrailAction[]) =>
  actions.filter(
    a =>
      a.kind === "fix" &&
      !a.undoneAt &&
      a.fix?.kind === "easeSpot" &&
      rows.some(r => easedBy(r, a.id) && isLeft(r))
  );
```
If `GuardrailAction` lives elsewhere, import it from wherever `spotLock.ts` imports it.

- [ ] **Step 5: Run it, expect PASS.** Also `npx jest src/workout/__tests__/spotWarmups.test.ts src/db/__tests__/guardrailsDb.test.ts` still pass.

- [ ] **Step 6: Commit** — `feat(pause): Pick a re-warm from the pause and what is left`

---

### Task 4: `resumeWorkout` returns the closed pause

**Files:**
- Modify: `src/workout/pause.ts`, `src/db/workoutSession.ts:117-124`, `app/workout/[id].tsx` (the `resume` function ~line 1720 and the focus effect ~line 2876)
- Test: `src/workout/__tests__/pause.test.ts`

- [ ] **Step 1: Failing test** — add to `pause.test.ts`:
```ts
describe("closedPauseMs", () => {
  it("is the pause's length on resume", () => {
    expect(closedPauseMs({ pausedAt: at(20) }, Date.parse(at(95)))).toBe(ms(75));
  });
  it("is null for a running workout", () => {
    expect(closedPauseMs({ pausedAt: null }, Date.parse(at(95)))).toBeNull();
  });
});
```
(import `closedPauseMs` from `../pause`.)

- [ ] **Step 2: Run, expect FAIL.**

- [ ] **Step 3: Implement** in `src/workout/pause.ts`:
```ts
/** How long the pause that a resume at `now` closes lasted; null when the workout isn't paused */
export const closedPauseMs = (w: Pick<WorkoutTiming, "pausedAt">, now: number) =>
  w.pausedAt ? Math.max(0, now - Date.parse(w.pausedAt)) : null;
```
In `src/db/workoutSession.ts`, `resumeWorkout`:
```ts
/** Starts a paused workout's clock again where it stopped; the pause's length, or null when it wasn't paused. */
export const resumeWorkout = async (workout: SelectWorkout) => {
  const now = Date.now();
  const changes = resumeChanges(workout, now);
  if (!changes) return null;
  await db.update(workoutsTable).set(changes).where(eq(workoutsTable.id, workout.id));
  markDataChanged();
  return closedPauseMs(workout, now);
};
```

- [ ] **Step 4: Update the two callers** so they still type-check (behaviour unchanged for now):
- `resume()` in `Loaded`: `if ((await resumeWorkout(workout)) != null) { … }`.
- Focus effect in `WorkoutScreen`: `(await resumeWorkout(session.workout)) != null`. Task 8 uses the value.

- [ ] **Step 5: Run** `npx jest src/workout/__tests__/pause.test.ts && npx tsc --noEmit` → PASS.

- [ ] **Step 6: Commit** — `feat(pause): Return the closed pause from resume`

---

### Task 5: Writing re-warm rows

**Files:**
- Modify: `src/db/warmupRows.ts`, `src/db/workoutSession.ts` (next to `addSessionWarmup`, ~line 647), `src/db/guardrails.ts` (next to `writeSpotDrills`, ~line 472)
- Test: `src/db/__tests__/rewarmDb.test.ts`

- [ ] **Step 1: Let `insertWarmupRowsTx` mark rows** — add a 5th parameter `rewarm = false` and put `rewarm` into each inserted row object.

- [ ] **Step 2: Failing DB test** `src/db/__tests__/rewarmDb.test.ts`. Set up like `readyWarmupDb.test.ts` (the three mocks, insert exercises, a preset, an active workout). Cases:
1. `addRewarmDrills(W, [{ exerciseId, target: 30 }])` inserts Warm-up rows at position 0 with `rewarm: true`, `timed: true`, `status: "added"`.
2. Spot re-warm: insert a guardrail action row (copy the setup from `src/db/__tests__/guardrailsDb.test.ts` for an applied `easeSpot` fix on a knee, including its required drill rows) and mark those drill rows done (insert a set for each). Assert `spotLocks` over the loaded rows is empty. Call `rewarmSpotDrills(W)`. Reload: new Warm-up rows exist with `rewarm: true` and a guardrail JSON whose `actionIds` include the action id and `drill: true`; `spotLocks` now locks the eased exercise. Then run the card's skip (`skipSpotWarmup(W, actionId)` from `src/db/spotLock.ts`) and assert `spotLocks` is empty again.
3. `rewarmSpotDrills` with all eased exercises done adds nothing.

- [ ] **Step 3: Run, expect FAIL.**

- [ ] **Step 4: Implement**

`src/db/workoutSession.ts`, after `addSessionWarmup`:
```ts
/** The welcome-back sheet's drills: first in Warm-up, marked so the finish page leaves them out */
export const addRewarmDrills = (
  workoutId: string,
  drills: { exerciseId: string; target: number }[]
) => {
  if (!drills.length) return [];
  const ids = db.transaction(tx => insertWarmupRowsTx(tx, workoutId, drills, null, true));
  markDataChanged();
  return ids;
};
```

`src/db/guardrails.ts`, after `writeSpotDrills`:
```ts
/**
 * After a long pause: each live ease back in with an eased exercise left gets its spot drills
 * again, as new required rows, so its exercises lock until they are done or skipped (spec
 * 2026-12-14 §1). Not writeSpotDrills: that one counts the morning's drills and adds nothing.
 * Returns the spots' labels, for the sheet's "Knee: spot warm-up added again".
 */
export const rewarmSpotDrills = (workoutId: string): string[] => {
  const labels = db.transaction(tx => {
    const rows = /* the workout's rows with sets and parsed guardrail, as readPlan / the screen's LockRow */;
    const out: string[] = [];
    for (const a of spotsToRewarm(rows, actionsSync(tx))) {
      if (a.fix?.kind !== "easeSpot") continue;
      const drills = spotWarmupFor(a.fix.spot)?.drills ?? [];
      const library = /* the same exercisesTable lookup as writeSpotDrills */;
      const kept = drills.filter(d => library.has(d.exerciseId));
      if (!kept.length) continue;
      insertWarmupRowsTx(
        tx,
        workoutId,
        kept.map(d => {
          const e = library.get(d.exerciseId)!;
          return { exerciseId: d.exerciseId, target: drillSeconds(d.target, e.kind, e.perSide) };
        }),
        json({
          actionIds: [a.id],
          plannedSetsBefore: 1,
          loadPct: null,
          noBump: false,
          added: true,
          addedBy: a.id,
          skipped: false,
          undone: false,
          drill: true,
        }),
        true
      );
      out.push(spotLabel({ ...a.fix.spot, side: null } as PainSpot));
    }
    return out;
  });
  if (labels.length) markDataChanged();
  return labels;
};
```
Fill the two `/* … */`:
- **Library:** extract the `exercisesTable` lookup from `writeSpotDrills` into a small shared helper `spotDrillLibrary(tx, ids)` and use it in both.
- **Rows:** read them as `skipSpotWarmup` does (`src/db/spotLock.ts:16-39`: each row with its sets' `skipped`), adding each set's `warmup` flag and the row's `section`, and parsing `guardrail` with `parseWeGuardrail`. Put that read in a helper both can share if it is the same query.
- **Actions:** pass `actionsSync(tx)` **unfiltered**, as `spotLocks` gets every action. Do **not** reuse `applyGuardrailFixes`' `actionsToApply` filter (`storeHelpers.ts:157-168`): it drops actions already applied to this workout, which are exactly the ones to re-warm. `spotsToRewarm` ties each action to this workout's rows.
- Import `spotLabel` from where `spotLock.ts` imports it.

- [ ] **Step 5: Run** `npx jest src/db/__tests__/rewarmDb.test.ts src/db/__tests__/guardrailsDb.test.ts src/db/__tests__/readyWarmupDb.test.ts` → PASS.

- [ ] **Step 6: Commit** — `feat(pause): Write re-warm and spot drill rows`

---

### Task 6: Lower readiness for the guardrails

**Files:**
- Modify: `src/db/progressHistory.ts:30`
- Test: add to an existing DB test of `loadProgressSets` if there is one (`grep -rl loadProgressSets src/**/__tests__`); else create `src/db/__tests__/progressReadinessDb.test.ts`.

- [ ] **Step 1: Failing test** — a finished workout with `readiness: 4, resumeReadiness: 2` and one working set: `loadProgressSets()` returns `readiness: 2`. With only `readiness: 4`: 4. With only `resumeReadiness: 2`: 2.

- [ ] **Step 2: Run, expect FAIL.**

- [ ] **Step 3: Implement** — replace `readiness: workoutsTable.readiness,` with:
```ts
      // The lower of the start and the welcome-back answers: running on empty reads the worse one
      readiness: sql<number | null>`min(coalesce(${workoutsTable.readiness}, ${workoutsTable.resumeReadiness}), coalesce(${workoutsTable.resumeReadiness}, ${workoutsTable.readiness}))`,
```
(import `sql` from `drizzle-orm`.)

- [ ] **Step 4: Run** the test and `npx jest src/workout/guardrails` → PASS.

- [ ] **Step 5: Commit** — `feat(guardrails): Read the lower readiness of a split workout`. Say in the body that the progress "best set" context label (`src/workout/progress/context.ts:16`) now shows the lower readiness too.

---

### Task 7: Welcome-back sheet component

**Files:**
- Create: `src/components/workout/WelcomeBackSheet.tsx`

Look at an existing bottom sheet in the app for the container (`grep -rln "BottomSheet\|Modal" src/components | head`) and use the same one. The approved design is option A in the brainstorm: dark sheet, title, grey pause line, "Left to do" chips (main ones outlined orange `#FF9F0A`), a None / Short / Full segmented switch (`#2c2c2b` track, `#3a3a39` selected), the drill list (name left, target right in `#a1a1a6`), red spot lines (`#ff6961` left border), readiness batteries row, green `RealButton` "Add N drills", and a grey "Skip".

- [ ] **Step 1: Write the component** with these props (no data loading inside; the screen passes everything):
```ts
export type WelcomeBackProps = {
  pauseMs: number;
  left: { id: string; name: string; section: string }[];
  /** rewarmPick's answer; "finish" shows only Finish workout / Close */
  pick: RewarmPick;
  /** The drills for each size, already filtered to the library */
  drillsFor: (size: RewarmSize) => { exerciseId: string; name: string; target: string }[];
  /** "Knee" for each spot whose drills went in again on resume */
  spots: string[];
  readiness: number | null;
  onReadiness: (value: number) => void;
  onAdd: (size: RewarmSize) => void;
  onFinish: () => void;
  onClose: () => void;
};
```
Behaviour:
- State `size` starts at `pick` (when not `"finish"`).
- Title "Welcome back", sub `Paused ${formatPause(pauseMs)}`.
- Readiness row: reuse the battery picker inside `ReadinessCard` (`grep -rn "export const ReadinessCard" src`); if it isn't separable, extract its battery row into `ReadinessPicker` and use it in both. Label "How do you feel now?".
- Spot lines: `${spot}: spot warm-up added again`.
- Button title: `Add ${n} drills` (`Add 1 drill`); hidden when `size === "none"`; with `size === "none"` the primary button becomes "Continue" and calls `onClose`.
- `pick === "finish"`: text "Nothing left to do", buttons "Finish workout" (`onFinish`) and "Close".

- [ ] **Step 2: Type check** `npx tsc --noEmit` → PASS.

- [ ] **Step 3: Commit** — `feat(pause): Add the welcome-back sheet`

---

### Task 8: Open the sheet on resume

**Files:**
- Modify: `app/workout/[id].tsx`

- [ ] **Step 0: Let `updateWorkout` save it** — widen its `changes` type (`src/db/workoutSession.ts:1074`) from `Pick<SelectWorkout, "note" | "programLabel" | "rpe" | "readiness">` to include `"resumeReadiness"`.

- [ ] **Step 1: Hand the pause from the focus effect to `Loaded`.** In `WorkoutScreen`, add `const [comeBack, setComeBack] = useState<{ ms: number; at: number } | null>(null);`. In the focus effect, keep the result: `const closed = session?.workout.status === "active" ? await resumeWorkout(session.workout) : null;` then `if (closed != null) { …existing reload…; if (closed >= LONG_PAUSE_MS) setComeBack({ ms: closed, at: Date.now() }); }`. Pass `comeBack` and `onComeBackSeen={() => setComeBack(null)}` to `Loaded`.

- [ ] **Step 2: Same from `resume()`** (used by the hero, the activity panel, the ⋯ menu and `guard`): inside `Loaded`, keep a local `const [sheetPause, setSheetPause] = useState<number | null>(null)`. `resume()` becomes:
```ts
  const resume = async () => {
    const closed = await resumeWorkout(workout);
    if (closed == null) return;
    if (closed >= LONG_PAUSE_MS) await comeBackFrom(closed);
    reloadWorkoutStatus();
    reload();
  };
```
and a `useEffect` on `comeBack?.at` calls `comeBackFrom(comeBack.ms)` then `onComeBackSeen()`.

`guard` (~line 1294) calls `resume()` without awaiting and then runs the action, so a set on an eased exercise could be logged before the lock is back. Make `guard` `async`-aware for this case: when paused, `await resume()`; if that opened the sheet (have `resume` return `true` when it did), drop the action (the user sees the sheet and taps again). Otherwise run the action as today. Keep `guard` synchronous when not paused, so the many `guard(() => …)` call sites keep their order. `resume` now returns `Promise<boolean>`: if a prop it's passed to (hero, activity panel, ⋯ menu) is typed `() => Promise<void>`, wrap it (`() => { resume(); }`); `tsc` names them.

- [ ] **Step 3: `comeBackFrom(ms)`**: `const spots = rewarmSpotDrills(workout.id); setSheet({ pauseMs: ms, spots }); reload();`. The spot rows go in before the sheet shows (spec).

- [ ] **Step 4: Render the sheet** when `sheet` is set. Compute from `detail.exercises` (fresh after the reload):
- `left = leftToDo(rows)` with rows mapped like the `spotLocks` call (~line 814) plus `section`, `name: we.exercise.name`, `pattern: we.exercise.pattern`.
- `pick = rewarmPick(sheet.pauseMs, left)`.
- `key = pickWarmup(left.map(r => ({ name: r.name, pattern: r.pattern, section: r.section })))`.
- `drillsFor(size)` = `rewarmDrills(key, size, library)` mapped to `{ exerciseId, name, target }` using `exerciseById` and the same target text the Warm-up card shows (search the card for how it prints "10/side" / "30 s").
- `onAdd(size)`: wrap in `guard`, same as `addReady` (~line 1406) but calling `addRewarmDrills` with `drillSeconds(...)` targets, with the same Undo toast ("Re-warm added"). Close the sheet.
- `readiness` prop: `workout.resumeReadiness` (after a second long pause, the last answer shows as picked).
- `onReadiness(v)`: `updateWorkout(workout.id, { resumeReadiness: v })`, then `if (v <= 2 && version === "full") { setLightOffer(v); scrollToOffer.current = true; }` (the existing offer renders near the top, ~line 1886; the flag scrolls it into view), then `reload(); reloadWorkoutStatus();`.
- `onFinish`: the same handler the hero's Finish uses.

- [ ] **Step 5: Type check, then run the whole suite** `npx jest` → PASS.

- [ ] **Step 6: Commit** — `feat(pause): Offer a re-warm when coming back from a long pause`

---

### Task 9: While paused — texts

**Files:**
- Modify: `src/components/workout/WorkoutHero.tsx:47-52`, `src/components/workout/WorkoutBubble.tsx:192,246`, `src/workout/ongoingNotification.ts:33-35`
- Test: `src/workout/__tests__/ongoingNotification.test.ts`

- [ ] **Step 1: Failing test** — in `ongoingNotification.test.ts`, the paused case's `text` becomes `Paused since ${HH:mm local} · ${trained clock} trained`. Use `format(new Date(pausedAt), "HH:mm")` from date-fns in the expectation.

- [ ] **Step 2: Run, expect FAIL.**

- [ ] **Step 3: Implement** in `ongoingFor`: `const text = \`Paused since ${format(new Date(active.pausedAt), "HH:mm")} · ${formatClock(activeMs(...))} trained\`;`

- [ ] **Step 4: A minute ticker** — `useWorkoutClock` stops its interval while paused (`WorkoutHero.tsx:30-36`), so add `usePausedFor(pausedAt: string | null)` in `WorkoutHero.tsx` (exported): `null` when not paused, else `Date.now() - pausedAt`, re-rendering every 60 s via `setInterval` while paused.

- [ ] **Step 5: Hero** — `useClockText`: once paused for ≥ 1 min, return `Paused · ${formatPause(pausedFor)}` (spec: in place of "12:34 · Paused", without the clock); below 1 min keep `${elapsed} · Paused`.

- [ ] **Step 5b: In-app bubble** — where it shows "Paused" (`WorkoutBubble.tsx` ~line 232) show `Paused ${formatPause(pausedFor)}` once ≥ 1 min, using `usePausedFor`; the a11y label at ~line 193 likewise. The overlay bubble stays hidden while paused (no change).

- [ ] **Step 6: Run** `npx jest src/workout/__tests__/ongoingNotification.test.ts src/workout/__tests__/overlayBubble.test.ts && npx tsc --noEmit` → PASS.

- [ ] **Step 7: Commit** — `feat(pause): Show how long a workout has been paused`

---

### Task 10: The 2 h paused reminder

**Files:**
- Create: `src/workout/pausedReminder.ts`; add the pure plan to `src/workout/unfinished.ts` (next to `reminderPlan`)
- Modify: `src/hooks/EventContext.tsx:39-41`, `app/_layout.tsx` (opener + channel)
- Test: `src/workout/__tests__/unfinished.test.ts` (create if missing)

- [ ] **Step 1: Failing test** for:
```ts
export const PAUSED_REMIND_MS = 2 * 60 * 60_000;
type PausedStored = { workoutId: string; pausedAt: string; notificationId: string | null } | null;
type PausedActive = { id: string; pausedAt: string | null } | null;
/** Cancel when the stored one is for another workout or pause; schedule for a new pause */
export const pausedReminderPlan = (stored: PausedStored, active: PausedActive) => ({
  cancel: !!stored && (stored.workoutId !== active?.id || stored.pausedAt !== active?.pausedAt),
  schedule:
    !!active?.pausedAt &&
    (stored?.workoutId !== active.id || stored.pausedAt !== active.pausedAt || stored.notificationId == null),
});
```
Cases: nothing stored + paused → schedule; stored same pause → nothing; resumed (`pausedAt: null`) → cancel only; paused again (new `pausedAt`) → cancel + schedule; finished (`active: null`) → cancel.

- [ ] **Step 2: Run, expect FAIL; implement the plan; run, expect PASS.**

- [ ] **Step 3: `pausedReminder.ts`** — copy `unfinishedReminder.ts`'s structure (kv-store key `workout.pausedReminder`, queue, read/write, cancel then schedule). Schedule at `pausedAt + PAUSED_REMIND_MS` only if in the future and permission granted; content `title: \`${preset title ?? "Your workout"} paused 2 h\``, `body: "Resume or finish?"`, `data: { type: PAUSED_NOTIFICATION_TYPE, workoutId }`, Android channel `UNFINISHED_CHANNEL_ID` (reuse the existing channel). Export `syncPausedReminder`.

- [ ] **Step 4: Wire it** — call `syncPausedReminder()` next to `syncUnfinishedReminder()` in `EventContext.reloadWorkoutStatus` (pause and resume both call it) and in `app/_layout.tsx`'s startup block. In `UnfinishedNotificationOpener`, accept `PAUSED_NOTIFICATION_TYPE` too (it opens `/workout/${workoutId}`, and the focus effect then resumes and shows the sheet).

- [ ] **Step 5: Run** `npx jest src/workout && npx tsc --noEmit` → PASS.

- [ ] **Step 6: Commit** — `feat(pause): Remind two hours into a pause`

---

### Task 11: Finish page

**Files:**
- Modify: `src/components/workout/FinishPage.tsx` (~lines 185-235, 440-450), `src/components/workout/SectionTimesCard.tsx`

- [ ] **Step 1: Keep re-warm rows out of the checklist (test first)** — add a pure helper to `src/workout/rewarm.ts`:
```ts
/** The finish page's checklist leaves out rows the re-warm added: they were for today only */
export const withoutRewarm = <L extends { type: string; workoutExerciseId?: string }>(
  lines: L[],
  rows: { id: string; rewarm: boolean }[]
) => {
  const rewarm = new Set(rows.filter(r => r.rewarm).map(r => r.id));
  return lines.filter(l => !(l.type === "add" && l.workoutExerciseId && rewarm.has(l.workoutExerciseId)));
};
```
Test it in `rewarm.test.ts` (an "add" line for a rewarm row goes, for a normal row stays, other line types stay). In FinishPage: the `addedWarmup` call (~line 218) filters `e.status === "added" && !e.rewarm` (this is the spec's "`addedWarmup` ignores `rewarm` rows", done at its only caller), and `templateDiff(...)` is wrapped in `withoutRewarm(…, detail.exercises)`.

- [ ] **Step 2: Pause line and bar** — in the time tile area, when `pauseSummary(workout).totalMs >= 60_000`: a grey line `Paused ${formatPause(totalMs)}` + ` · ${count} pause(s)` when `count` is a number. Under it, when `pauses.length`, a 10 px bar from `startedAt` to `finishedAt`: alternating green (`#30D158`) trained spans and grey (`#3a3a39`) paused spans, flex by duration.

- [ ] **Step 3: Readiness change** — where the start readiness battery shows on the finish page (search `readiness` in FinishPage/WorkoutHero), when `resumeReadiness != null` show `Ready ${start label} → ${resume label}` using `readinessLevel`.

- [ ] **Step 4: Split tag** — a small grey chip "Split session" when `isSplitSession(workout)`.

- [ ] **Step 5: Pauses list in `SectionTimesCard`** — new optional prop `pauses: PauseSpan[]` (pass `longPauses(workout)`) and `rewarmed: boolean` (some `rewarm` row with a done set). Under the section rows, a grey "Pauses" label and one row per pause: `Paused ${formatPause(ms)} · ${HH:mm} – ${HH:mm}`; the last one gets a blue (`#0A84FF`) "↺ re-warmed" when `rewarmed`.

- [ ] **Step 6: Type check and full suite** → PASS.

- [ ] **Step 7: Commit** — `feat(pause): Show pauses on the finish page`

---

### Task 12: Split badge on the calendar

**Files:**
- Modify: `src/db/workoutSession.ts` (`loadWorkoutStatuses`, ~line 131), `src/hooks/EventContext.tsx`, `src/components/calendar/week/WeekEventCard.tsx`

- [ ] **Step 1:** `loadWorkoutStatuses` also selects `pauses` and `pausedMs` and returns `split: new Set(rows.filter(isSplitSession).map(r => r.eventId))`.
- [ ] **Step 2:** `EventContext` keeps `workoutSplit: Set<number>` next to `workoutRpe`, set in `reloadWorkoutStatus`, exposed in the context value and its type.
- [ ] **Step 3:** `WeekEventCard`: when `workoutSplit.has(event.id)`, a small grey "Split" text after the readiness/RPE marks (same row, ~line 133), and add ", split session" to the accessibility label. The month pill (`CalendarEvent.tsx`) stays as is: no room.
- [ ] **Step 4:** Type check and full suite → PASS.
- [ ] **Step 5: Commit** — `feat(calendar): Mark split sessions on the week view`

The app has no list of past workouts besides the calendar, so the week card is the spec's "history" entry (the spec was updated to say so). Progress charts show sets, not workouts: no badge there.

---

### Final: review and phone check

- [ ] Run `npx jest` and `npx tsc --noEmit` and `npx prettier --check "src/**/*.{ts,tsx}" "app/**/*.{ts,tsx}"`.
- [ ] One code review of the whole branch against the spec (`implementation-validator` agent with the spec path and the commit range).
- [ ] Phone check over adb (make sure `impulse.dev` is in front): start a legs workout, do a set, pause; in the dev DB set `pausedAt` back 2.5 h (copy the DB with its `-wal`/`-shm`, edit, push back); open the workout → sheet picks Full with legs drills; switch to Short; add; check rows and Undo. Repeat with only accessory left and a 70 min pause → None. With an eased knee exercise left → spot rows added and the exercise locked. Finish → pause line, bar, Pauses list with ↺, split tag; week view shows "Split".
