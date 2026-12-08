# Guardrails Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers-extended-cc:subagent-driven-development (if subagents available) or superpowers-extended-cc:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Six deterministic rules warn about volume jumps, comebacks, dropped exercises, rising pain, missing deloads and training on empty, each with a one-tap fix to the next workout that can be undone (spec `docs/superpowers/specs/2026-12-08-guardrails-design.md`).

**Architecture:** Rules are pure functions in `mobile/src/workout/guardrails/` over the Progress history (`loadProgressSets`), sick/injured days (`loadIllness`) and a new pain loader. Only the user's choices are stored, in a new `guardrail_action` table; a fix is written into the next workout inside `startWorkout`, with each exercise's part kept in a new `workout_exercise.guardrail` JSON column for Undo. Value changes (kg %, band help, no bump) are read when the workout screen builds its starting rows.

**Tech Stack:** Expo / React Native, expo-sqlite + drizzle, jest (`jest-expo`), date-fns, NativeWind; Spring Boot API (snapshot version gate only).

---

## Ground rules for every task

- Run mobile tests from `mobile/`: `npx jest <path> --watchAll=false`. `npm test` watches; don't use it.
- Pure logic gets tests first. DB and screen code have no unit tests in this repo (no in-memory SQLite in jest); they are checked by `npx tsc --noEmit` and the phone check in Task 17. The spec's "against an in-memory database" is replaced by testing the pure planner (`planFixWrites`, Task 10) that decides every write.
- Dates in tests are local noon (`new Date(y, m - 1, d, 12)`), as `weeklyVolume.test.ts` does, so a time zone can't move a day.
- Commit with the `/commit` skill (user rule): subject `type: Capitalised subject`, at least 3 words, last body line `Changelog: Feature|Fix|Refactor|Chore`, no Co-authored-by. The commit lines below show the subject only.
- Format before each commit: `npx prettier --write <changed files>`.

## File map

| File | Responsibility |
|---|---|
| `mobile/src/db/schema.ts` | + `guardrailActionTable`, + `workout_exercise.guardrail` |
| `mobile/src/drizzle/0053_guardrails.sql` (generated) | migration |
| `mobile/src/workout/guardrails/types.ts` | `GuardrailInput`, `Warning`, `Fix`, `PainRow`, `GuardrailAction`, `WeGuardrail` |
| `mobile/src/workout/guardrails/history.ts` | shared helpers: training workouts, weeks, pain sessions, spot keys |
| `mobile/src/workout/guardrails/volume.ts` | volume jump rule |
| `mobile/src/workout/guardrails/rampUp.ts` | ramp-up rule + `comebacks` |
| `mobile/src/workout/guardrails/droppedOut.ts` | dropped-out rule |
| `mobile/src/workout/guardrails/pain.ts` | pain-trend rule |
| `mobile/src/workout/guardrails/deload.ts` | deload rule + `deloads` |
| `mobile/src/workout/guardrails/empty.ts` | running-on-empty rule |
| `mobile/src/workout/guardrails/pastTimes.ts` | the override sheet's history per rule |
| `mobile/src/workout/guardrails/index.ts` | `allWarnings(input)` and `watchList(warnings, actions, now)` |
| `mobile/src/workout/guardrails/applyFix.ts` | `planFixWrites` (start) and `guardrailRows` (render) |
| `mobile/src/db/guardrails.ts` | loaders, action CRUD, `applyGuardrailFixes(tx, workoutId)`, undo |
| `mobile/src/hooks/useGuardrails.ts` | loads input + actions, returns warnings and states |
| `mobile/src/components/guardrails/*` | `WatchOutCard`, `WarningTopCard`, `WarningData`, `GuardrailStartCard`, `GuardrailLine`, `OverrideSheet` |
| `mobile/app/progress/warning/[key].tsx` | warning page |
| backup / snapshot / API files | version 5 (Task 12) |
| `mobile/scripts/guardrailsReplay.ts` | one-off threshold check over the real history (Task 16) |

---

### Task 1: Schema and migration

**Files:**
- Modify: `mobile/src/db/schema.ts` (after `bumpUndone` at :141; new table after `goalTable`)
- Modify: `mobile/src/db/types.ts` (Select/Insert types, as for `goalTable`)
- Create (generated): `mobile/src/drizzle/0053_*.sql`, `mobile/src/drizzle/meta/*`, `mobile/src/drizzle/migrations.js`

- [ ] **Step 1: Add the column and table**

In `workoutExercisesTable`, after `bumpUndone`:

```ts
  // A guardrail fix's part on this exercise (workout/guardrails/types WeGuardrail JSON); null when none
  guardrail: text(),
```

After `goalTable`:

```ts
/** What the user did with a guardrail warning (spec 5 section 3.1); the warnings themselves are computed */
export const guardrailActionTable = sqliteTable("guardrail_action", {
  id: text().primaryKey(),
  /** The warning's key, e.g. "volume:vertical_pull" */
  key: text().notNull(),
  kind: text().notNull(), // fix | dismiss | override
  /** JSON Fix (workout/guardrails/types), with easeIn's step; null for dismiss */
  fix: text(),
  /** The warning's level when the action was taken; a dismissed warning comes back above it */
  level: real().notNull(),
  createdAt: text().notNull(),
  /** End of a dismissal, a deload week or a cap's week; null otherwise */
  until: text(),
  /** The latest workout the fix was written into */
  appliedWorkoutId: text(),
  undoneAt: text(),
});
```

In `mobile/src/db/types.ts`, next to the goal types:

```ts
export type SelectGuardrailAction = typeof guardrailActionTable.$inferSelect;
export type InsertGuardrailAction = typeof guardrailActionTable.$inferInsert;
```

- [ ] **Step 2: Generate the migration**

Run (from `mobile/`): `npm run drizzle`
Expected: a new `src/drizzle/0053_<name>.sql` with `CREATE TABLE guardrail_action` and `ALTER TABLE workout_exercise ADD guardrail text`, and `migrations.js` importing it. Rename the file to `0053_guardrails.sql` and update its import line and `meta/_journal.json` tag to match, the way earlier migrations are named.

- [ ] **Step 3: Type-check**

Run: `npx tsc --noEmit`
Expected errors where a `SelectWorkoutExercise` is built by hand; add `guardrail: null` next to `warmupPlan` in each: `mobile/src/workout/planWorkout.ts:28`, `swapExercise.ts:45,65`, `changeStep.ts:83`, and the fixtures in `planWorkout.test.ts`, `swapExercise.test.ts`, `changeStep.test.ts`, `backup.test.ts`. In `parseWorkoutExercise` (`backup.ts:~286`) add `guardrail: str(r.guardrail),` after `warmupPlan` with the comment `// Absent before version 5`. Task 12 finishes the backup. Re-run until clean, then `npx jest src/workout src/backup --watchAll=false` passes.

- [ ] **Step 4: Commit** — `feat: Add the guardrail action table`

---

### Task 2: Types and shared history helpers

**Files:**
- Create: `mobile/src/workout/guardrails/types.ts`
- Create: `mobile/src/workout/guardrails/history.ts`
- Create: `mobile/src/test/guardrailSets.ts` (shared set builder for the rule tests)
- Test: `mobile/src/workout/guardrails/__tests__/history.test.ts`

- [ ] **Step 1: Write the types**

```ts
// mobile/src/workout/guardrails/types.ts
import type { Outcome } from "../progress/chart";
import type { ProgressExercise, ProgressSet } from "../progress/types";

export type Rule = "volume" | "rampUp" | "droppedOut" | "pain" | "deload" | "empty";
export type Severity = "red" | "amber" | "blue";

/** One pain row with the exercise it hurt on (from its set or its skipped exercise), when known */
export type PainRow = {
  date: string; // yyyy-MM-dd, local
  kind: "muscle" | "joint";
  part: string;
  side: "left" | "right" | null;
  score: number;
  reason: string | null;
  workoutId: string | null;
  exerciseId: string | null;
};

export type GuardrailInput = {
  /** loadProgressSets(): working sets of finished workouts, oldest first, log results included */
  sets: ProgressSet[];
  exercises: Map<string, ProgressExercise>;
  /** loadIllness(): sick and injured days */
  outcomes: Outcome[];
  pain: PainRow[];
  now: Date;
};

export type Fix =
  | { kind: "cap"; pattern: string; maxSets: number; weekEnd: string }
  | { kind: "easeIn"; step: number } // applied steps so far; EASE_STEPS[step] is the next %
  | { kind: "addBack"; exerciseId: string }
  | { kind: "skip"; exerciseIds: string[]; spot: { kind: "muscle" | "joint"; part: string; side: "left" | "right" | null } }
  | { kind: "deload"; until: string }
  | { kind: "lighter" };

export const EASE_STEPS = [0.6, 0.8] as const; // the third workout is back at 100%

export type Warning = {
  rule: Rule;
  key: string;
  severity: Severity;
  /** Page title: the pattern, spot, exercise or "Comeback" / "Deload" / "Readiness" */
  subject: string;
  title: string;
  reason: string;
  /** How bad; a dismissed warning shows again when this rises above the dismissal's */
  level: number;
  fix: Fix | null;
};

/** A guardrail_action row, parsed */
export type GuardrailAction = {
  id: string;
  key: string;
  kind: "fix" | "dismiss" | "override";
  fix: Fix | null;
  level: number;
  createdAt: string;
  until: string | null;
  appliedWorkoutId: string | null;
  undoneAt: string | null;
  /** The warning as it was when the fix was queued, kept in the fix JSON as `warning` */
  warning?: Warning;
};

/** workout_exercise.guardrail JSON: this exercise's part of the fixes written into it */
export type WeGuardrail = {
  actionIds: string[];
  /** plannedSets before any fix; restored by Undo */
  plannedSetsBefore: number;
  /** Added kg share for ease in; null keeps the load */
  loadPct: number | null;
  noBump: boolean;
  /** Added by an add-back fix: Undo removes the exercise */
  added: boolean;
  /** Skipped by a pain fix: Undo unskips it */
  skipped: boolean;
  undone: boolean;
};
```

- [ ] **Step 2: Write the shared set builder and the failing helper tests**

Helpers shared between test files go in `mobile/src/test/` (jest treats every file in `__tests__` as a suite, and importing one test file from another would run its tests twice):

```ts
// mobile/src/test/guardrailSets.ts
import type { ProgressSet } from "../workout/progress/types";

let n = 0;
/** A working set of workout `workoutId` at local noon of the day */
export const set = (
  workoutId: string, exerciseId: string, y: number, m: number, d: number,
  extra: Partial<ProgressSet> = {}
): ProgressSet => ({
  setId: `s${++n}`, workoutId, exerciseId,
  startedAt: new Date(y, m - 1, d, 12).toISOString(), source: "app", segments: [], ...extra,
});
```

```ts
// mobile/src/workout/guardrails/__tests__/history.test.ts
import { describe, expect, it } from "@jest/globals";
import { daysBetween, painSessions, spotKey, trainingWorkouts, weekTotals } from "../history";
import { set } from "../../../test/guardrailSets";
import type { PainRow } from "../types";

const pain = (date: string, score: number, extra: Partial<PainRow> = {}): PainRow => ({
  date, kind: "joint", part: "elbow", side: "left", score, reason: null,
  workoutId: null, exerciseId: null, ...extra,
});

describe("trainingWorkouts", () => {
  it("groups working sets per workout, oldest first, and leaves log results out", () => {
    const ws = trainingWorkouts([
      set("a", "pull", 2025, 12, 1, { readiness: 2 }), set("a", "pull", 2025, 12, 1),
      set("b", "pull", 2025, 12, 3, { rpe: 9 }), set("c", "pull", 2025, 12, 4, { source: "log" }),
    ]);
    expect(ws.map(w => [w.id, w.sets, w.readiness, w.rpe])).toEqual([
      ["a", 2, 2, null], ["b", 1, null, 9],
    ]);
  });
});

describe("daysBetween", () => {
  it("counts whole local days", () => {
    expect(daysBetween(new Date(2025, 11, 1, 23), new Date(2025, 11, 8, 1))).toBe(7);
  });
});

describe("weekTotals", () => {
  it("counts working sets per Monday week without log results, zero weeks included", () => {
    const t = weekTotals(
      [set("a", "pull", 2025, 12, 1), set("b", "pull", 2025, 12, 16), set("c", "pull", 2025, 12, 17, { source: "log" })],
      new Date(2025, 11, 1), new Date(2025, 11, 22)
    );
    expect(t.map(w => w.count)).toEqual([1, 0, 1]);
  });
});

describe("painSessions", () => {
  it("makes one session per workout or per day without one, with the highest score", () => {
    const s = painSessions([
      pain("2025-12-01", 3, { workoutId: "a" }), pain("2025-12-01", 5, { workoutId: "a" }),
      pain("2025-12-02", 4), pain("2025-12-03", 2, { reason: "protect" }),
    ]);
    expect(s.get("joint:elbow:left")!.map(x => [x.date, x.score])).toEqual([
      ["2025-12-01", 5], ["2025-12-02", 4],
    ]);
  });
  it("keys spots by kind, part and side", () => {
    expect(spotKey({ kind: "muscle", part: "biceps", side: null })).toBe("muscle:biceps:none");
  });
});
```

- [ ] **Step 3: Run, expect FAIL** — `npx jest src/workout/guardrails/__tests__/history.test.ts --watchAll=false` → "Cannot find module '../history'".

- [ ] **Step 4: Implement**

```ts
// mobile/src/workout/guardrails/history.ts
import { addWeeks, differenceInCalendarDays, startOfWeek } from "date-fns";
import type { ProgressSet } from "../progress/types";
import type { PainRow } from "./types";

export const DAY = 86_400_000;
export const monday = (d: Date) => startOfWeek(d, { weekStartsOn: 1 });
export const daysBetween = (a: Date, b: Date) => differenceInCalendarDays(b, a);

export type TrainingWorkout = {
  id: string;
  startedAt: string;
  sets: number;
  readiness: number | null;
  rpe: number | null;
};

/** Finished workouts with a working set, not log results (spec 2: a training workout), oldest first */
export const trainingWorkouts = (sets: ProgressSet[]): TrainingWorkout[] => {
  const byId = new Map<string, TrainingWorkout>();
  for (const s of sets) {
    if (s.source === "log") continue;
    const w = byId.get(s.workoutId) ?? {
      id: s.workoutId, startedAt: s.startedAt, sets: 0,
      readiness: s.readiness ?? null, rpe: s.rpe ?? null,
    };
    w.sets++;
    byId.set(s.workoutId, w);
  }
  return [...byId.values()].sort((a, b) => a.startedAt.localeCompare(b.startedAt));
};

/** Working sets (no log results) per Monday week from `from`'s week up to, not including, `to`'s week */
export const weekTotals = (sets: ProgressSet[], from: Date, to: Date) => {
  const out: { weekStart: Date; count: number }[] = [];
  for (let d = monday(from); d < monday(to); d = addWeeks(d, 1)) out.push({ weekStart: d, count: 0 });
  for (const s of sets) {
    if (s.source === "log") continue;
    const t = Date.parse(s.startedAt);
    const i = out.findIndex((w, j) => t >= w.weekStart.getTime() && (j === out.length - 1 ? t < monday(to).getTime() : t < out[j + 1].weekStart.getTime()));
    if (i >= 0) out[i].count++;
  }
  return out;
};

export const spotKey = (s: Pick<PainRow, "kind" | "part" | "side">) =>
  `${s.kind}:${s.part}:${s.side ?? "none"}`;

export type PainSession = { date: string; score: number; workoutId: string | null; exerciseIds: string[] };

/** Per spot: its pain sessions (one per workout, or per day without one), oldest first; pain reason only */
export const painSessions = (rows: PainRow[]) => {
  const bySpot = new Map<string, Map<string, PainSession>>();
  for (const r of rows) {
    if (r.reason != null && r.reason !== "pain") continue;
    const spot = spotKey(r);
    const sessions = bySpot.get(spot) ?? new Map<string, PainSession>();
    const k = r.workoutId ?? `day:${r.date}`;
    const s = sessions.get(k) ?? { date: r.date, score: 0, workoutId: r.workoutId, exerciseIds: [] };
    s.score = Math.max(s.score, r.score);
    if (r.date < s.date) s.date = r.date;
    if (r.exerciseId && !s.exerciseIds.includes(r.exerciseId)) s.exerciseIds.push(r.exerciseId);
    sessions.set(k, s);
    bySpot.set(spot, sessions);
  }
  return new Map(
    [...bySpot].map(([spot, m]) => [spot, [...m.values()].sort((a, b) => a.date.localeCompare(b.date))])
  );
};

/** yyyy-MM-dd of a local date */
export const ymd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
/** Local noon of a yyyy-MM-dd */
export const fromYmd = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d, 12);
};
```

- [ ] **Step 5: Run, expect PASS.** Simplify `weekTotals`'s index search if you like (a `Map` keyed by `monday(t).getTime()` is fine) as long as the tests pass.

- [ ] **Step 6: Commit** — `feat: Add guardrail types and history helpers`

---

### Task 3: Volume jump rule

**Files:** Create `mobile/src/workout/guardrails/volume.ts`; Test `__tests__/volume.test.ts`

Rule (spec 2.1): this week's working sets for a pattern > 1.3 × the 4-full-week average, and ≥ 6 this week; not when a sick or injured day falls in the 4 weeks before this week or this week. Fix: cap at `ceil(avg × 1.1) − thisWeek`, expiring at next Monday. Level: whole % over average.

- [ ] **Step 1: Failing tests**

```ts
import { describe, expect, it } from "@jest/globals";
import { volumeWarnings } from "../volume";
import type { GuardrailInput } from "../types";
import type { ProgressExercise } from "../../progress/types";
import { set } from "../../../test/guardrailSets";

const ex = (id: string, pattern: string): ProgressExercise => ({ id, name: id, pattern, kind: "reps", perSide: false, loadStyle: "bodyweight" });
const exercises = new Map([["pull", ex("pull", "vertical_pull")]]);
const NOW = new Date(2025, 11, 10, 18); // Wed; week starts Mon 8 Dec
// 10 sets in each of the 4 weeks before (Mondays 10, 17, 24 Nov, 1 Dec)
const base = [10, 17, 24].flatMap(d => Array.from({ length: 10 }, (_, i) => set(`n${d}`, "pull", 2025, 11, d)))
  .concat(Array.from({ length: 10 }, () => set("d1", "pull", 2025, 12, 1)));
const thisWeek = (k: number) => Array.from({ length: k }, () => set("t", "pull", 2025, 12, 9));
const input = (extra: Partial<GuardrailInput> = {}): GuardrailInput => ({ sets: [...base, ...thisWeek(14)], exercises, outcomes: [], pain: [], now: NOW, ...extra });

describe("volumeWarnings", () => {
  it("fires over 30% above the average", () => {
    const [w] = volumeWarnings(input());
    expect(w).toMatchObject({ rule: "volume", key: "volume:vertical_pull", severity: "amber", level: 40, title: "Vertical pull up 40%", reason: "14 sets this week, average 10" });
    expect(w.fix).toEqual({ kind: "cap", pattern: "vertical_pull", maxSets: 11 - 14, weekEnd: new Date(2025, 11, 15).toISOString() });
  });
  it("doesn't fire at 30% or less", () => {
    expect(volumeWarnings(input({ sets: [...base, ...thisWeek(13)] }))).toEqual([]);
  });
  it("needs at least 6 sets this week", () => {
    const small = [10, 17, 24].flatMap(d => [set(`x${d}`, "pull", 2025, 11, d)]);
    expect(volumeWarnings(input({ sets: [...small, ...thisWeek(5)] }))).toEqual([]);
  });
  it("stays quiet after a sick or injured day in the 4 weeks before", () => {
    const outcomes = [{ startedAt: new Date(2025, 10, 20, 12).toISOString(), status: "sick" as const, note: null, finishedAt: null }];
    expect(volumeWarnings(input({ outcomes }))).toEqual([]);
  });
});
```

(Check `Outcome`'s exact fields in `mobile/src/workout/progress/chart.ts:80` and match them.)

- [ ] **Step 2: Run, expect FAIL.**

- [ ] **Step 3: Implement**

```ts
// mobile/src/workout/guardrails/volume.ts
import { addWeeks } from "date-fns";
import type { Pattern } from "../../db/types";
import { PATTERN_LABEL } from "../labels";
import { weeklyVolume } from "../progress/weeklyVolume";
import { monday } from "./history";
import type { GuardrailInput, Warning } from "./types";

export const JUMP = 0.3;
export const MIN_SETS = 6;

export const volumeWarnings = ({ sets, exercises, outcomes, now }: GuardrailInput): Warning[] => {
  const fourBack = addWeeks(monday(now), -4).getTime();
  if (outcomes.some(o => (o.status === "sick" || o.status === "injured") && Date.parse(o.startedAt) >= fourBack && Date.parse(o.startedAt) <= now.getTime()))
    return [];
  const weekEnd = addWeeks(monday(now), 1).toISOString();
  return weeklyVolume(sets, exercises, now).rows.flatMap(r => {
    if (r.avg <= 0 || r.thisWeek < MIN_SETS || r.thisWeek <= r.avg * (1 + JUMP)) return [];
    const pct = Math.round(((r.thisWeek - r.avg) / r.avg) * 100);
    const label = PATTERN_LABEL[r.pattern as Pattern] ?? r.pattern;
    return [{
      rule: "volume", key: `volume:${r.pattern}`, severity: "amber", subject: label,
      title: `${label} up ${pct}%`,
      reason: `${r.thisWeek} sets this week, average ${Math.round(r.avg)}`,
      level: pct,
      fix: { kind: "cap", pattern: r.pattern, maxSets: Math.ceil(r.avg * 1.1) - r.thisWeek, weekEnd },
    }];
  });
};
```

- [ ] **Step 4: Run, expect PASS.** **Step 5: Commit** — `feat: Warn about weekly volume jumps`

---

### Task 4: Ramp-up rule and comebacks

**Files:** Create `rampUp.ts`; Test `__tests__/rampUp.test.ts`

Rule: ≥ 7 days since the last training workout, or a sick/injured day since it. Key `rampUp:<lastWorkoutId>` (a new break is a new key). Level: days off. Fix `{ kind: "easeIn", step: 0 }`. No training workouts at all: nothing.

`comebacks(input)`: for each training workout after a break (gap ≥ 7 days, or a sick/injured day between it and the one before), `full` = its sets ≥ 0.9 × the mean of up to 3 training workouts before the break; `wrong` = the first sick day, injured day, or pain ≥ 6 (pain reason) within 14 days after it, else null.

- [ ] **Step 1: Failing tests**

```ts
import { describe, expect, it } from "@jest/globals";
import { comebacks, rampUpWarnings } from "../rampUp";
import { set } from "../../../test/guardrailSets";
import type { GuardrailInput, PainRow } from "../types";

const ill = (y: number, m: number, d: number, status: "sick" | "injured") => ({ startedAt: new Date(y, m - 1, d, 12).toISOString(), status, note: null, finishedAt: null });
const inp = (sets: GuardrailInput["sets"], now: Date, extra: Partial<GuardrailInput> = {}): GuardrailInput => ({ sets, exercises: new Map(), outcomes: [], pain: [], now, ...extra });
const work = (id: string, d: number, m = 12, k = 10) => Array.from({ length: k }, () => set(id, "pull", 2025, m, d));

describe("rampUpWarnings", () => {
  it("fires after 7 days off", () => {
    const [w] = rampUpWarnings(inp(work("a", 1), new Date(2025, 11, 8, 18)));
    expect(w).toMatchObject({ key: "rampUp:a", level: 7, title: "Back after 7 days off", fix: { kind: "easeIn", step: 0 } });
  });
  it("is quiet at 6 days", () => {
    expect(rampUpWarnings(inp(work("a", 1), new Date(2025, 11, 7, 18)))).toEqual([]);
  });
  it("fires after a sick day even when the break is short", () => {
    const [w] = rampUpWarnings(inp(work("a", 1), new Date(2025, 11, 4, 18), { outcomes: [ill(2025, 12, 3, "sick")] }));
    expect(w.title).toBe("Back after being sick");
  });
});

describe("comebacks", () => {
  it("marks a full comeback that went wrong", () => {
    const sets = [...work("a", 1, 11), ...work("b", 3, 11), ...work("c", 5, 11), ...work("d", 20, 11)];
    const pain: PainRow[] = [{ date: "2025-11-29", kind: "joint", part: "elbow", side: "left", score: 6, reason: null, workoutId: "e", exerciseId: "pull" }];
    expect(comebacks(inp(sets, new Date(2025, 11, 10), { pain }))).toEqual([
      expect.objectContaining({ workoutId: "d", daysOff: 15, full: true, wrong: { kind: "pain", date: "2025-11-29", spot: "joint:elbow:left" } }),
    ]);
  });
  it("calls a comeback at under 90% of before not full", () => {
    const sets = [...work("a", 1, 11), ...work("d", 20, 11, 8)];
    expect(comebacks(inp(sets, new Date(2025, 11, 10)))[0].full).toBe(false);
  });
});
```

- [ ] **Step 2: Run, expect FAIL.**

- [ ] **Step 3: Implement**

```ts
// mobile/src/workout/guardrails/rampUp.ts
import { DAY, daysBetween, spotKey, trainingWorkouts, ymd } from "./history";
import type { GuardrailInput, Warning } from "./types";

export const BREAK_DAYS = 7;
const isIll = (s: string) => s === "sick" || s === "injured";

export const rampUpWarnings = ({ sets, outcomes, now }: GuardrailInput): Warning[] => {
  const last = trainingWorkouts(sets).filter(w => Date.parse(w.startedAt) <= now.getTime()).at(-1);
  if (!last) return [];
  const days = daysBetween(new Date(last.startedAt), now);
  const ill = outcomes.find(o => isIll(o.status) && o.startedAt > last.startedAt && Date.parse(o.startedAt) <= now.getTime());
  if (days < BREAK_DAYS && !ill) return [];
  const title = days >= BREAK_DAYS ? `Back after ${days} days off` : `Back after being ${ill!.status}`;
  return [{
    rule: "rampUp", key: `rampUp:${last.id}`, severity: "amber", subject: "Comeback", title,
    reason: "Ease in over 3 workouts", level: days, fix: { kind: "easeIn", step: 0 },
  }];
};

export type Wrong = { kind: "sick" | "injured" | "pain"; date: string; spot?: string };
export type Comeback = { workoutId: string; startedAt: string; daysOff: number; ill: boolean; full: boolean; wrong: Wrong | null };

/** The first sick day, injured day or pain ≥ 6 within `days` after `from` (spec 2.4) */
export const wrongAfter = (input: GuardrailInput, from: string, days: number, kinds: Wrong["kind"][] = ["sick", "injured", "pain"]): Wrong | null => {
  const t0 = Date.parse(from);
  const t1 = t0 + days * DAY;
  const hits: Wrong[] = [
    ...input.outcomes.filter(o => isIll(o.status) && kinds.includes(o.status as Wrong["kind"]))
      .filter(o => Date.parse(o.startedAt) > t0 && Date.parse(o.startedAt) <= t1)
      .map(o => ({ kind: o.status as Wrong["kind"], date: ymd(new Date(o.startedAt)) })),
    ...(kinds.includes("pain") ? input.pain : [])
      .filter(p => (p.reason == null || p.reason === "pain") && p.score >= 6)
      .filter(p => p.date > ymd(new Date(t0)) && p.date <= ymd(new Date(t1)))
      .map(p => ({ kind: "pain" as const, date: p.date, spot: spotKey(p) })),
  ];
  return hits.sort((a, b) => a.date.localeCompare(b.date))[0] ?? null;
};

export const comebacks = (input: GuardrailInput): Comeback[] => {
  const ws = trainingWorkouts(input.sets);
  return ws.flatMap((cur, i) => {
    if (i === 0) return [];
    const prev = ws[i - 1];
    const daysOff = daysBetween(new Date(prev.startedAt), new Date(cur.startedAt));
    const ill = input.outcomes.some(o => isIll(o.status) && o.startedAt > prev.startedAt && o.startedAt < cur.startedAt);
    if (daysOff < BREAK_DAYS && !ill) return [];
    const before = ws.slice(Math.max(0, i - 3), i);
    const base = before.reduce((n, w) => n + w.sets, 0) / before.length;
    return [{ workoutId: cur.id, startedAt: cur.startedAt, daysOff, ill, full: cur.sets >= 0.9 * base, wrong: wrongAfter(input, cur.startedAt, 14) }];
  });
};
```

- [ ] **Step 4: Run, expect PASS.** **Step 5: Commit** — `feat: Warn about comebacks after time off`

---

### Task 5: Dropped-out rule

**Files:** Create `droppedOut.ts`; Test `__tests__/droppedOut.test.ts`

Rule: an exercise with working sets in ≥ 4 sessions in the 56 days before the last 21, and none in the last 21 days; same per pattern. A pattern that dropped hides its exercises' warnings and adds back its most-trained exercise. **Only when there is a training workout in the last 21 days** — otherwise it is a break, and the ramp-up covers it (without this, a 3-week break lists every exercise; flagged to the user as an addition to the spec). Level: days since last session. Severity blue. Key `droppedOut:ex:<id>` / `droppedOut:pattern:<p>`. Title `<name> dropped out`, reason `Last done N days ago, K× in the 8 weeks before`.

- [ ] **Step 1: Failing tests** — cover: fires at 21 days (sets at noon, `now` = last + 21 days at 18:00), quiet at 20; needs 4 sessions (3 → quiet); pattern dropped hides the exercise row and picks the most-trained exercise; quiet when no training workout in the last 21 days. Build sets with the `set()` helper, one workout id per session.

- [ ] **Step 2: Run, expect FAIL.**

- [ ] **Step 3: Implement**

```ts
// mobile/src/workout/guardrails/droppedOut.ts
import type { Pattern } from "../../db/types";
import { PATTERN_LABEL } from "../labels";
import { DAY, daysBetween } from "./history";
import type { GuardrailInput, Warning } from "./types";

export const GONE_DAYS = 21;
export const WINDOW_DAYS = 56;
export const MIN_SESSIONS = 4;

export const droppedOutWarnings = ({ sets, exercises, now }: GuardrailInput): Warning[] => {
  const t = now.getTime();
  const goneFrom = t - GONE_DAYS * DAY;
  const windowFrom = goneFrom - WINDOW_DAYS * DAY;
  const train = sets.filter(s => s.source !== "log");
  if (!train.some(s => Date.parse(s.startedAt) >= goneFrom)) return [];

  // sessions per exercise and per pattern: workout ids in the window, last session time overall
  type Stat = { window: Set<string>; recent: boolean; last: number; perExercise: Map<string, number> };
  const stat = (m: Map<string, Stat>, k: string) => m.get(k) ?? m.set(k, { window: new Set(), recent: false, last: 0, perExercise: new Map() }).get(k)!;
  const byEx = new Map<string, Stat>();
  const byPattern = new Map<string, Stat>();
  for (const s of train) {
    const at = Date.parse(s.startedAt);
    const pattern = exercises.get(s.exerciseId)?.pattern;
    for (const st of [stat(byEx, s.exerciseId), ...(pattern ? [stat(byPattern, pattern)] : [])]) {
      st.last = Math.max(st.last, at);
      if (at >= goneFrom) st.recent = true;
      else if (at >= windowFrom) {
        st.window.add(s.workoutId);
        st.perExercise.set(s.exerciseId, (st.perExercise.get(s.exerciseId) ?? 0) + 1);
      }
    }
  }
  const gone = (st: Stat) => !st.recent && st.window.size >= MIN_SESSIONS;
  const warning = (key: string, subject: string, st: Stat, exerciseId: string): Warning => {
    const days = daysBetween(new Date(st.last), now);
    return {
      rule: "droppedOut", key, severity: "blue", subject, title: `${subject} dropped out`,
      reason: `Last done ${days} days ago, ${st.window.size}× in the 8 weeks before`,
      level: days, fix: { kind: "addBack", exerciseId },
    };
  };
  const out: Warning[] = [];
  const goneP = new Set<string>();
  for (const [p, st] of byPattern) {
    if (!gone(st)) continue;
    goneP.add(p);
    const top = [...st.perExercise].sort((a, b) => b[1] - a[1])[0][0];
    out.push(warning(`droppedOut:pattern:${p}`, PATTERN_LABEL[p as Pattern] ?? p, st, top));
  }
  for (const [id, st] of byEx) {
    const e = exercises.get(id);
    if (!e || e.archived || !gone(st) || goneP.has(e.pattern)) continue;
    out.push(warning(`droppedOut:ex:${id}`, e.name, st, id));
  }
  return out;
};
```

- [ ] **Step 4: Run, expect PASS.** **Step 5: Commit** — `feat: Warn when exercises drop out`

---

### Task 6: Pain-trend rule

**Files:** Create `guardrails/pain.ts`; Test `__tests__/pain.test.ts`

Rule: per spot, the last 3 pain sessions each higher than the one before with the latest within 14 days; or a score ≥ 6 dated in the last 7 days. Level: the latest session's score (or the highest in 7 days for the ≥ 6 case, whichever is higher). Red. Key `pain:<spotKey>`. Subject: `painSpotLabel` capitalised ("Left elbow"). Title: rising → `<Spot> pain rising`, else `<Spot> pain at <score>`. Reason: rising → `3 → 4 → 6 over your last 3 workouts`; else `Scored <score> on <d MMM>`. Fix: skip the distinct `exerciseIds` of the spot's sessions in the last 28 days; `null` when there are none (the page then shows only Dismiss).

- [ ] **Step 1: Failing tests** — rising 3→4→6 fires with the reason above and the exercises from the rows; 3→4→4 is quiet; rising but latest 15 days ago is quiet; a single 6 within 7 days fires as "pain at 6"; a 6 eight days ago is quiet; `protect` rows ignored; a spot with no exercise rows gets `fix: null`.

- [ ] **Step 2: Run, expect FAIL.**

- [ ] **Step 3: Implement**

```ts
// mobile/src/workout/guardrails/pain.ts
import { format } from "date-fns";
import { painSpotLabel, type PainSpot } from "../setTags";
import { DAY, fromYmd, painSessions, ymd } from "./history";
import type { GuardrailInput, Warning } from "./types";

export const HIGH = 6;
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export const painWarnings = ({ pain, now }: GuardrailInput): Warning[] => {
  const today = ymd(now);
  const since = (days: number) => ymd(new Date(now.getTime() - days * DAY));
  return [...painSessions(pain)].flatMap(([key, sessions]) => {
    const [kind, part, side] = key.split(":");
    const spot = { kind, part, side: side === "none" ? null : side } as PainSpot;
    const last3 = sessions.slice(-3);
    const rising = last3.length === 3 && last3[0].score < last3[1].score && last3[1].score < last3[2].score && last3[2].date >= since(14);
    const recent = sessions.filter(s => s.date >= since(7) && s.date <= today);
    const high = recent.reduce((m, s) => Math.max(m, s.score), 0);
    if (!rising && high < HIGH) return [];
    const label = cap(painSpotLabel(spot));
    const exerciseIds = [...new Set(sessions.filter(s => s.date >= since(28)).flatMap(s => s.exerciseIds))];
    const level = Math.max(sessions.at(-1)!.score, high);
    const top = recent.find(s => s.score === high);
    return [{
      rule: "pain", key: `pain:${key}`, severity: "red", subject: label,
      title: rising ? `${label} pain rising` : `${label} pain at ${high}`,
      reason: rising
        ? `${last3.map(s => s.score).join(" → ")} over your last 3 workouts`
        : `Scored ${high} on ${format(fromYmd(top!.date), "d MMM")}`,
      level,
      fix: exerciseIds.length ? { kind: "skip", exerciseIds, spot: { kind: spot.kind, part: spot.part, side: spot.side } } : null,
    }];
  });
};
```

- [ ] **Step 4: Run, expect PASS.** **Step 5: Commit** — `feat: Warn about rising pain`

---

### Task 7: Deload rule and `deloads`

**Files:** Create `deload.ts`; Test `__tests__/deload.test.ts`

A **lighter week**: total working sets < 0.7 × the mean of the 4 full weeks before it, where that mean is > 0. Rule: the 5 most recent full weeks (before this week) each have > 0 sets and none is a lighter week. Level: the number of full weeks back to the last lighter week or zero week. Key `deload`. Fix `{ kind: "deload", until: now + 7 days }`. Title `Time for a lighter week`, reason `<level> weeks in a row with no lighter week`. `deloads(input)` returns the lighter weeks' Mondays (for achievements).

- [ ] **Step 1: Failing tests** — 9 weeks of 20 sets → fires with level 9 (or the weeks available); a week of 13 (< 14 = 0.7 × 20) four weeks ago → quiet (only 3 weeks since); a zero week 2 weeks ago → quiet; `deloads` returns that 13-set week's Monday.

- [ ] **Step 2: Run, expect FAIL.**

- [ ] **Step 3: Implement**

```ts
// mobile/src/workout/guardrails/deload.ts
import { addWeeks } from "date-fns";
import { monday, weekTotals } from "./history";
import type { GuardrailInput, Warning } from "./types";

export const RUN_WEEKS = 5;
export const LIGHTER = 0.7;

/** Full weeks before `now`'s week, each marked lighter or not (first 4 weeks can't be judged) */
const markedWeeks = ({ sets, now }: GuardrailInput) => {
  const first = sets.find(s => s.source !== "log");
  if (!first) return [];
  const weeks = weekTotals(sets, new Date(first.startedAt), now);
  return weeks.map((w, i) => {
    const prev = weeks.slice(Math.max(0, i - 4), i);
    const avg = prev.length === 4 ? prev.reduce((n, p) => n + p.count, 0) / 4 : 0;
    return { ...w, lighter: avg > 0 && w.count < LIGHTER * avg };
  });
};

export const deloads = (input: GuardrailInput) => markedWeeks(input).filter(w => w.lighter).map(w => w.weekStart);

/** Full weeks back from last week until a lighter or empty week */
export const weeksWithoutDeload = (input: GuardrailInput) => {
  const weeks = markedWeeks(input);
  let n = 0;
  for (let i = weeks.length - 1; i >= 0 && weeks[i].count > 0 && !weeks[i].lighter; i--) n++;
  return n;
};

export const deloadWarnings = (input: GuardrailInput): Warning[] => {
  const n = weeksWithoutDeload(input);
  if (n < RUN_WEEKS) return [];
  return [{
    rule: "deload", key: "deload", severity: "amber", subject: "Deload",
    title: "Time for a lighter week", reason: `${n} weeks in a row with no lighter week`, level: n,
    fix: { kind: "deload", until: addWeeks(input.now, 1).toISOString() },
  }];
};
```

(`monday` import is unused if `weekTotals` covers it; drop it.)

- [ ] **Step 4: Run, expect PASS.** **Step 5: Commit** — `feat: Remind about deload weeks`

---

### Task 8: Running-on-empty rule

**Files:** Create `empty.ts`; Test `__tests__/empty.test.ts`

Rule: the last 3 training workouts each have readiness ≤ 2 or RPE ≥ 9; a workout with neither recorded, or with values outside both, breaks the run. Level: the run's length counted back. Key `empty:<lastWorkoutId>`. Fix `{ kind: "lighter" }`. Title `Running on empty`; reason `Readiness 2, 1, 2 over your last 3 workouts` when all three have readiness ≤ 2, `RPE 9, 9, 10 …` when all have RPE ≥ 9, else `Low readiness or very hard RPE in your last 3 workouts`.

- [ ] **Step 1: Failing tests** — three low-readiness workouts fire with that reason; two low + one with nothing recorded is quiet; mixed (readiness 2, RPE 9, readiness 1) fires with the mixed reason; level 4 when four in a row.

- [ ] **Step 2: Run, expect FAIL.**

- [ ] **Step 3: Implement**

```ts
// mobile/src/workout/guardrails/empty.ts
import { trainingWorkouts, type TrainingWorkout } from "./history";
import type { GuardrailInput, Warning } from "./types";

export const RUN = 3;
const low = (w: TrainingWorkout) => (w.readiness != null && w.readiness <= 2) || (w.rpe != null && w.rpe >= 9);

export const emptyWarnings = ({ sets }: GuardrailInput): Warning[] => {
  const ws = trainingWorkouts(sets);
  let n = 0;
  for (let i = ws.length - 1; i >= 0 && low(ws[i]); i--) n++;
  if (n < RUN) return [];
  const last3 = ws.slice(-3);
  const reason = last3.every(w => w.readiness != null && w.readiness <= 2)
    ? `Readiness ${last3.map(w => w.readiness).join(", ")} over your last 3 workouts`
    : last3.every(w => w.rpe != null && w.rpe >= 9)
      ? `RPE ${last3.map(w => w.rpe).join(", ")} over your last 3 workouts`
      : "Low readiness or very hard RPE in your last 3 workouts";
  return [{
    rule: "empty", key: `empty:${ws.at(-1)!.id}`, severity: "amber", subject: "Readiness",
    title: "Running on empty", reason, level: n, fix: { kind: "lighter" },
  }];
};
```

- [ ] **Step 4: Run, expect PASS.** **Step 5: Commit** — `feat: Warn when training on empty`

---

### Task 9: Override history (`pastTimes`)

**Files:** Create `pastTimes.ts`; Test `__tests__/pastTimes.test.ts`

`pastTimes(rule, key, input): { count: number; wrong: PastWrong[] }` where `PastWrong = { date: string; before: string; outcome: string; tone: "red" | "amber" }`, newest first. `count` is the past times counted; the sheet shows C when `wrong.length > 0`, else D. Per spec 2.4:

| rule | past times | wrong when | `before` text | `outcome` text |
|---|---|---|---|---|
| rampUp | `comebacks(input).filter(c => c.full)` | `c.wrong` | `10 days off, back at 100%` / `Sick, back at 100%` | `Injured 9 days later (left elbow 🤕)`, `Sick again 6 days later 🤒`, `Pain 6 in left elbow 5 days later` |
| volume | each past full week where `volumeWarnings` would have fired for this key's pattern (run it with `now` = that week's Sunday 20:00 and only sets/outcomes up to then) | injured or pain ≥ 6 within 14 days after that Sunday (`wrongAfter(..., ["injured","pain"])`) | `Vertical pull up 45%` | as above |
| pain | each past session index ≥ 2 of this spot where the rule would have fired, followed within 7 days by a training workout with a working set of one of its exercises | that spot scoring higher, or an injured day, within 14 days of that workout | `Left elbow at 4, trained Chin-up` | `Left elbow at 6 5 days later` / `Injured …` |
| deload | runs of ≥ 5 full weeks with no lighter week (from `markedWeeks`; export it) | sick or injured within 14 days of the run's last Sunday | `7 weeks without a lighter week` | `Sick 4 days later 🤒` |
| empty | runs of 3 low workouts whose next training workout had sets ≥ 0.9 × the run's mean | sick or injured within 7 days of that next workout | `3 low workouts, then full volume` | as above |
| droppedOut | none | — | — | — |

Red tone for injured/pain, amber for sick. Days later = `daysBetween(start, wrong date)`. Spot text via `painSpotLabel`.

- [ ] **Step 1: Failing tests** — one test per rule with a history that has exactly one wrong past time and one fine one, asserting `count` and the `wrong` row text; droppedOut returns `{ count: 0, wrong: [] }`.

- [ ] **Step 2: Run, expect FAIL.**

- [ ] **Step 3: Implement** using `comebacks`, `wrongAfter`, `volumeWarnings`, `painSessions`, `markedWeeks`, `trainingWorkouts`. For the volume replay, slice inputs to `startedAt <= sunday` before calling `volumeWarnings({...input, sets: before, outcomes: outBefore, now: sunday})`.

- [ ] **Step 4: Run, expect PASS.** **Step 5: Commit** — `feat: Find past times a warning was ignored`

---

### Task 10: Watch list and the fix planner

**Files:**
- Create: `mobile/src/workout/guardrails/index.ts`
- Create: `mobile/src/workout/guardrails/applyFix.ts`
- Test: `__tests__/index.test.ts`, `__tests__/applyFix.test.ts`

**10a. `index.ts`**

```ts
import { deloadWarnings } from "./deload";
import { droppedOutWarnings } from "./droppedOut";
import { emptyWarnings } from "./empty";
import { painWarnings } from "./pain";
import { rampUpWarnings } from "./rampUp";
import type { GuardrailAction, GuardrailInput, Warning } from "./types";
import { volumeWarnings } from "./volume";
import { EASE_STEPS } from "./types";

const ORDER = { red: 0, amber: 1, blue: 2 } as const;

export const allWarnings = (input: GuardrailInput): Warning[] =>
  [rampUpWarnings, painWarnings, volumeWarnings, emptyWarnings, deloadWarnings, droppedOutWarnings]
    .flatMap(f => f(input))
    .sort((a, b) => ORDER[a.severity] - ORDER[b.severity] || b.level - a.level);

export type WarningState = "open" | "queued" | "active";
export type Watched = Warning & { state: WarningState; action: GuardrailAction | null };

/** A fix action still to apply or still applying (spec 2.2) */
export const isLive = (a: GuardrailAction, now: Date) => {
  if (a.kind !== "fix" || a.undoneAt || !a.fix) return false;
  if (a.appliedWorkoutId == null) return a.fix.kind !== "cap" || Date.parse(a.fix.weekEnd) > now.getTime();
  if (a.fix.kind === "easeIn") return a.fix.step < EASE_STEPS.length;
  if (a.fix.kind === "deload") return Date.parse(a.fix.until) > now.getTime();
  return false;
};

/**
 * Warnings to show: dismissed ones hidden unless worse, each with its fix's state. A live fix whose
 * warning stopped firing (the comeback was trained, so ramp-up is quiet) still shows, from the
 * warning saved in its action, so "Easing in · day 2 of 3" stays visible (spec 3.1).
 */
export const watchList = (warnings: Warning[], actions: GuardrailAction[], now: Date): Watched[] => [
  ...warnings.flatMap(w => {
    const mine = actions.filter(a => a.key === w.key);
    const dismissed = mine.some(a => a.kind === "dismiss" && a.until && Date.parse(a.until) > now.getTime() && w.level <= a.level);
    if (dismissed) return [];
    const live = mine.find(a => isLive(a, now)) ?? null;
    const state: WarningState = !live ? "open" : live.appliedWorkoutId ? "active" : "queued";
    return [{ ...w, state, action: live }];
  }),
  ...actions
    .filter(a => isLive(a, now) && a.warning && !warnings.some(w => w.key === a.key))
    .map(a => ({ ...a.warning!, state: (a.appliedWorkoutId ? "active" : "queued") as WarningState, action: a })),
];
```

Tests: sort order; a live ease-in whose ramp-up stopped firing still shows as active; a dismissal hides until it expires; a worse level shows it again; queued vs active vs open; an expired cap isn't live; easeIn at step 2 isn't live.

**10b. `applyFix.ts`**

```ts
import { EASE_STEPS, type Fix, type GuardrailAction, type WeGuardrail } from "./types";

export type PlanExercise = { id: string; exerciseId: string; pattern: string | null; plannedSets: number; section: string; status: string; guardrail: WeGuardrail | null };

export type FixWrites = {
  updates: { weId: string; plannedSets: number; guardrail: WeGuardrail }[];
  adds: { exerciseId: string; plannedSets: number; guardrail: WeGuardrail }[];
  skips: { weId: string; spot: Extract<Fix, { kind: "skip" }>["spot"]; guardrail: WeGuardrail }[];
  /** Actions written into this workout, with their new fix JSON (easeIn's step moved on) */
  applied: { id: string; fix: Fix }[];
};

const base = (we: PlanExercise): WeGuardrail =>
  we.guardrail ?? { actionIds: [], plannedSetsBefore: we.plannedSets, loadPct: null, noBump: false, added: false, skipped: false, undone: false };

/**
 * What the live fixes write into a just-started workout (spec 2.2). `lastSets` is last time's
 * working set count per exercise id, for plannedSets 0 ("as many as last time").
 */
export const planFixWrites = (exercises: PlanExercise[], live: GuardrailAction[], lastSets: Map<string, number>): FixWrites => {
  const work = exercises.filter(e => e.section !== "warmup" && e.status !== "skipped");
  const eff = (e: PlanExercise) => (e.plannedSets > 0 ? e.plannedSets : (lastSets.get(e.exerciseId) ?? 1));
  const g = new Map<string, WeGuardrail>();
  const sets = new Map<string, number>(work.map(e => [e.id, eff(e)]));
  const touch = (e: PlanExercise, actionId: string) => {
    const cur = g.get(e.id) ?? base(e);
    if (!cur.actionIds.includes(actionId)) cur.actionIds.push(actionId);
    g.set(e.id, cur);
    return cur;
  };
  const out: FixWrites = { updates: [], adds: [], skips: [], applied: [] };

  for (const a of live) {
    const fix = a.fix!;
    switch (fix.kind) {
      case "easeIn": {
        const p = EASE_STEPS[fix.step];
        for (const e of work) {
          sets.set(e.id, Math.max(1, Math.ceil(sets.get(e.id)! * p)));
          Object.assign(touch(e, a.id), { loadPct: p, noBump: true });
        }
        out.applied.push({ id: a.id, fix: { kind: "easeIn", step: fix.step + 1 } });
        break;
      }
      case "deload":
      case "lighter": {
        const p = fix.kind === "deload" ? 0.5 : 0.7;
        for (const e of work) {
          sets.set(e.id, Math.max(1, Math.ceil(sets.get(e.id)! * p)));
          touch(e, a.id).noBump = true;
        }
        out.applied.push({ id: a.id, fix });
        break;
      }
      case "cap": {
        const mine = work.filter(e => e.pattern === fix.pattern);
        if (!mine.length) break; // stays queued for a workout that has the pattern
        let over = mine.reduce((n, e) => n + sets.get(e.id)!, 0) - Math.max(fix.maxSets, mine.length);
        for (const e of [...mine].reverse()) {
          const cut = Math.min(over, sets.get(e.id)! - 1);
          if (cut > 0) { sets.set(e.id, sets.get(e.id)! - cut); over -= cut; touch(e, a.id); }
        }
        out.applied.push({ id: a.id, fix });
        break;
      }
      case "addBack": {
        if (!exercises.some(e => e.exerciseId === fix.exerciseId)) {
          const n = lastSets.get(fix.exerciseId) ?? 3;
          out.adds.push({ exerciseId: fix.exerciseId, plannedSets: n, guardrail: { actionIds: [a.id], plannedSetsBefore: n, loadPct: null, noBump: false, added: true, skipped: false, undone: false } });
        }
        out.applied.push({ id: a.id, fix });
        break;
      }
      case "skip": {
        const hit = work.filter(e => fix.exerciseIds.includes(e.exerciseId));
        if (!hit.length) break; // stays queued
        for (const e of hit) {
          const cur = touch(e, a.id);
          cur.skipped = true;
          out.skips.push({ weId: e.id, spot: fix.spot, guardrail: cur });
          sets.delete(e.id);
        }
        out.applied.push({ id: a.id, fix });
        break;
      }
    }
  }
  for (const e of work)
    if (g.has(e.id) && sets.has(e.id)) out.updates.push({ weId: e.id, plannedSets: sets.get(e.id)!, guardrail: g.get(e.id)! });
  return out;
};
```

Also in `applyFix.ts`, the render-time change:

```ts
import type { SetDraft } from "../types";
import type { BandInfo } from "../progress/types";
import { bandAssist } from "../progress/assist";

/**
 * Rows after a guardrail's load %: added kg × pct rounded down to the step; a banded row gets the
 * weakest band that helps more than today's (as the banded warm-ups pick). Untouched when undone.
 */
export const guardrailRows = (rows: (SetDraft | null)[], g: WeGuardrail | null, loadStepKg: number, bands: Map<string, BandInfo>) => {
  if (!g || g.undone || g.loadPct == null) return rows;
  const p = g.loadPct;
  const rated = [...bands.values()].filter(b => b.assistKg != null);
  return rows.map(r => r && {
    ...r,
    segments: r.segments.map(s => {
      if ((s.loadKg ?? 0) > 0) return { ...s, loadKg: Math.floor((s.loadKg! * p) / loadStepKg) * loadStepKg };
      if (s.bands.length) {
        // A band without a rating: its help is unknown, so keep it (as warmup.ts:114 does)
        if (s.bands.some(u => bands.get(u.equipmentId)?.assistKg == null)) return s;
        const help = bandAssist(s.bands, bands) ?? Infinity;
        const more = rated.filter(b => b.assistKg! > help).sort((a, b) => a.assistKg! - b.assistKg!)[0];
        return more ? { ...s, bands: [{ equipmentId: more.id, wraps: 1 }] } : s;
      }
      return s;
    }),
  });
};
```

(Check `bandAssist`'s return meaning in `progress/assist.ts:11` — it returns the total help in kg for the uses; match the comparison to it.)

- [ ] **Step 1: Failing tests for `planFixWrites`**: ease in at step 0 on 4 planned sets → 3 (ceil 2.4), loadPct 0.6, noBump, applied step 1; plannedSets 0 with last time 5 → ceil(5 × 0.6) = 3; deload halves 5 → 3; cap of vertical_pull maxSets −3 over two exercises of 3 sets → each kept at 1 (the max with `mine.length`); cap with no matching exercise → nothing applied; addBack adds with last time's count, and skips adding when the exercise is already there; skip marks only matching exercises and leaves the action unapplied when none match; warm-up section exercises untouched.

- [ ] **Step 2: Failing tests for `guardrailRows`**: +20 kg at 0.6 with step 2.5 → +10 (12 rounded down to the step); +20 kg at 0.6 with step 1 → +12. Banded row moves to the next stronger rated band; a row with an unrated band stays as is; undone returns rows as is.

- [ ] **Step 3: Run, expect FAIL. Step 4: Implement as above. Step 5: Run, expect PASS.**

- [ ] **Step 6: Commit** — `feat: Plan guardrail fixes for a workout`

---

### Task 11: Database layer

**Files:**
- Create: `mobile/src/db/guardrails.ts`
- Modify: `mobile/src/db/workoutSession.ts` (`startWorkout` :299-345; add `unskipSessionExercise` after `skipSessionExercise` :761)

- [ ] **Step 1: Loaders and action CRUD** in `db/guardrails.ts`:

```ts
import { and, desc, eq, isNull } from "drizzle-orm";
import { db } from "../../app/_layout";
import { markDataChanged } from "../sync/upload";
import { newId } from "./ids";
import { guardrailActionTable, painTable, workoutExercisesTable, workoutSetsTable } from "./schema";
import type { Fix, GuardrailAction, PainRow } from "../workout/guardrails/types";

/** Every pain row with the exercise it hurt on: through its set, or its skipped exercise */
export const loadGuardrailPain = async (): Promise<PainRow[]> => {
  const rows = await db.select().from(painTable);
  const sets = await db.select({ id: workoutSetsTable.id, weId: workoutSetsTable.workoutExerciseId }).from(workoutSetsTable);
  const wes = await db.select({ id: workoutExercisesTable.id, exerciseId: workoutExercisesTable.exerciseId }).from(workoutExercisesTable);
  const weEx = new Map(wes.map(w => [w.id, w.exerciseId]));
  const setWe = new Map(sets.map(s => [s.id, s.weId]));
  return rows.map(r => ({
    date: r.date, kind: r.kind as PainRow["kind"], part: r.part, side: r.side as PainRow["side"],
    score: r.score, reason: r.reason, workoutId: r.workoutId,
    exerciseId: (r.setId ? weEx.get(setWe.get(r.setId) ?? "") : r.workoutExerciseId ? weEx.get(r.workoutExerciseId) : undefined) ?? null,
  }));
};
```

If loading every set id proves slow on the phone, switch to a `leftJoin` from `painTable` on `workoutSetsTable.id = painTable.setId`.

Then two pure helpers used by every read and write, so the async and the sync paths can't drift: `serializeFix(fix: Fix, warning: Warning | undefined) => JSON.stringify({ ...fix, warning: warning && stripWatched(warning) })` (`stripWatched` drops `state` and `action` from a `Watched`) and `parseAction(row): GuardrailAction` (splits the JSON back into `fix` and `warning`). `loadGuardrailActions(): GuardrailAction[]` maps rows with `parseAction`; `queueFix(warning)` (stores the warning's fix with the warning beside it, `level`, and `until = fix.weekEnd` for a cap); `dismissWarning(key, level)` with `until = now + 7 days`; `recordOverride(key, level)`; `undoAction(id)` (sets `undoneAt`). Each write calls `markDataChanged()`.

- [ ] **Step 2: `applyGuardrailFixes(tx, workoutId)`**: `startWorkout`'s transaction is synchronous (`workoutSession.ts:302-341`), so every read here is `tx.select()…all()`; the async loaders above can't be used inside it. Leave out live actions whose `appliedWorkoutId === workoutId` (already written into this workout; without this, a fix tapped on a start card would halve a deload's sets a second time). Then read the workout's `workout_exercise` rows (joined to `exercisesTable.pattern`), the live actions (`isLive` from Task 10), and last time's working set count per exercise (the latest finished workout's non-warm-up, non-skipped sets per exerciseId: one grouped query). Call `planFixWrites`, then in `tx`: update `plannedSets` + `guardrail` JSON for `updates`; insert `adds` like `addSessionExercise` does (`workoutSession.ts:603-622`: `newId()`, position after the last main exercise, `section: "main"`, `...startTarget(kind)`, `restSec: DEFAULT_REST_SEC`, `status: "added"`) with `guardrail` JSON; for `skips` set status `skipped` and call `replaceSkipPain(tx, { id, workoutId, date }, { reason: "protect", spots: [{ ...spot, score: 0 }] })`; update each `applied` action's `fix` column to `serializeFix(applied.fix, action.warning)` (keeping the saved warning, which watchList needs once the warning stops firing) and `appliedWorkoutId = workoutId`. Parse rows read here with `parseAction`.

- [ ] **Step 3: Call it from `startWorkout`**: inside the transaction, right after `tx.insert(workoutExercisesTable).values(rows).run()` (`workoutSession.ts:340`), add `applyGuardrailFixes(tx, id);` (outside the `if (rows.length)`, so add-back still works on an empty routine).

- [ ] **Step 4: Fix from a start card**: `applyFixNow(workoutId, warning)` = `queueFix(warning)` then `db.transaction(tx => applyGuardrailFixes(tx, workoutId))`, then `markDataChanged()`.

- [ ] **Step 5: Undo**: `undoGuardrailOnExercise(weId)`: read its `guardrail`; if `added` → `removeSessionExercise(weId)`; else if `skipped` → `unskipSessionExercise(weId)`; else set `plannedSets = plannedSetsBefore`; then write `guardrail` with `undone: true`. `undoGuardrailOnWorkout(workoutId, actionId)`: do that for every exercise whose `guardrail.actionIds` includes `actionId`, then `undoAction(actionId)`.

`unskipSessionExercise(id)` in `workoutSession.ts`:

```ts
/** Undo of a skip: the exercise is planned again and its skip spots go */
export const unskipSessionExercise = (id: string) => {
  db.transaction(tx => {
    tx.update(workoutExercisesTable).set({ status: "planned" }).where(eq(workoutExercisesTable.id, id)).run();
    deleteSkipPain(tx, [id]);
  });
  markDataChanged();
};
```

(If the exercise was `added` before it was skipped, `planned` is wrong; guardrail skips only touch template exercises, which start as `planned`, so this holds. Check `planFromTemplate`'s status value and use it.)

Known limits, accepted for now (tell the user in the task report): an ease-in step is used up when a workout starts, even if that workout is later cancelled; a new break makes a new `rampUp:<id>` key, so the old ease-in, if still live, should be undone when its new one is queued — do that in `queueFix` (undo any live action whose fix kind is the same `easeIn`).

- [ ] **Step 6: Type-check** — `npx tsc --noEmit`, no new errors.

- [ ] **Step 7: Commit** — `feat: Store guardrail actions and apply fixes at start`

---

### Task 12: Backup, snapshot and API version 5

Follow commit `1223e5c` ("Back up and sync goals as version 4"), which made exactly this change for goals; mirror each file it touched.

**Files:**
- Modify: `mobile/src/backup/backup.ts` (`BACKUP_VERSION` :17 → 5; `WorkoutData` + `guardrailActions: SelectGuardrailAction[]`; `emptyWorkoutData` :~50; `sourceVersion: 1 | 2 | 3 | 4 | 5`; `parseGuardrailAction` like `parseGoal` :362; version gate :407 accepts 5; `guardrailActions: data.version >= 5 ? listOf(data, "guardrailActions", parseGuardrailAction) : []`; `parseWorkoutExercise`'s `guardrail` from Task 1)
- Modify: `mobile/src/backup/fileBackup.ts` (`TABLES` :101 + `[guardrailActionTable, "guardrailActions"]` last)
- Modify: `mobile/src/sync/localSnapshot.ts` (select and pass `guardrailActions`)
- Modify: `api/src/main/java/com/impulse/api/dto/SnapshotDto.java:11-14` (`@Max(5)`, messages "must be 1, 2, 3, 4 or 5", doc comment v1 to v5)
- Modify: `api/src/main/java/com/impulse/api/service/SnapshotService.java:~102` (`if (snapshot.version() >= 5 && !body.path("guardrailActions").isArray()) throw … "guardrailActions must be an array"`)
- Test: `mobile/src/backup/__tests__/backup.test.ts`, `fileBackup.test.ts`, `api/src/test/java/com/impulse/api/controller/SnapshotControllerTest.java`

- [ ] **Step 1: Failing tests** (copy the v4 goal tests from `1223e5c` and adapt): a v5 backup round-trips its guardrail actions and a workout exercise's `guardrail`; a v4 file parses with `guardrailActions: []` and `guardrail: null`; version 6 is rejected; API accepts a v5 snapshot with `guardrailActions: []` and rejects v5 without it.

- [ ] **Step 2: Run, expect FAIL** — `npx jest src/backup --watchAll=false`; `cd ../api && ./mvnw test -Dtest=SnapshotControllerTest`.

- [ ] **Step 3: Implement** per the file list.

- [ ] **Step 4: Run both, expect PASS.**

- [ ] **Step 5: Commit** — `feat: Back up and sync guardrail actions as version 5`

---

### Task 13: Progress tab "Watch out" and the hook

**Files:**
- Create: `mobile/src/hooks/useGuardrails.ts`
- Create: `mobile/src/components/guardrails/WatchOutCard.tsx`
- Modify: `mobile/app/(tabs)/progress.tsx` (between `RecordCards` and `ProgressTabCard`, :53-59)

- [ ] **Step 1: Hook.** `useGuardrails()` loads on focus (same `useFocusEffect` pattern as `useProgress.ts:33`): `loadProgressSets`, `loadExercises` (mapped as in `useProgress.ts:47-61`), `loadIllness`, `loadGuardrailPain`, `loadGuardrailActions`. Returns `{ input, watched: watchList(allWarnings(input), actions, now), actions, reload }`. Memoise on the loaded data.

- [ ] **Step 2: Card.** `WatchOutCard({ watched, onOpen })`: returns null when empty. Header `Watch out · N` in the section-label style the tab uses (`text-[#8e8e93]` uppercase, as in the mockups). Each row: a 7 px dot (`red #FF453A`, `amber #FF9F0A`, `blue #64D2FF`), title in `Rubik-SemiBold` 15 px, reason in `#a1a1a6` 13 px, and `›` in `#6b6b6e`; queued rows add `· Queued`, active rows `· Easing in` / `· Deload` / `· Lighter`. Card `rounded-[18px] bg-[#222221] p-3`, rows separated like `LatestFeed`. Tapping a row: `router.push({ pathname: "/progress/warning/[key]", params: { key: w.key } })`.

- [ ] **Step 3: Wire into the tab** and call the hook's `reload` alongside `reload` after Log result.

- [ ] **Step 4: Type-check, format, commit** — `feat: Show guardrail warnings on the Progress tab`

---

### Task 14: Warning page and override sheet

**Files:**
- Create: `mobile/app/progress/warning/[key].tsx`
- Create: `mobile/src/components/guardrails/WarningTopCard.tsx`, `WarningData.tsx`, `OverrideSheet.tsx`
- Create: `mobile/src/workout/guardrails/copy.ts` + test `__tests__/copy.test.ts`

- [ ] **Step 1: Copy, test-first.** `copy.ts` exports per-rule strings so the screens stay thin and the wording is tested:

```ts
import type { Watched } from "./index";
export const headline = (w: Watched): string // "Up 45% this week" | "Pain rising: 3 → 4 → 6" | "12 days off" | "Last done 24 days ago" | "5 weeks without a lighter week" | "Readiness 2, 1, 2"
export const why = (w: Watched): string      // the "why it matters" sentence per rule (spec 1.2)
export const fixLabel = (w: Watched, names: Map<string, string>): string | null
// "Cap next pull day at 12 sets" | "Skip elbow exercises next workout 🛡" | "Ease in next workout" | "Add <name> to next workout" | "Make this week a deload" | "Make next workout lighter"; null when fix is null
export const keepLabel = (w: Watched): string // "Train as planned" for rampUp/deload/empty/volume, "Keep" for pain/droppedOut
```

The "why" sentences (from the mockups and spec 1.2):
- volume: "A jump over 30% in one week gives tendons little time to adapt. Spread the extra sets over the next weeks instead."
- pain: "Pain that climbs each session usually means the spot is getting more load than it recovers from. Skipping what loads it for a few sessions lets it settle."
- rampUp: "After time off, tendons and joints lose load tolerance faster than muscles lose strength. Coming back over 3 workouts gives them time."
- droppedOut: "Exercises that drop out of the plan rarely come back on their own."
- deload: "A lighter week every 4–6 weeks lets joints and tendons catch up with your muscles."
- empty: "Three hard or flat workouts in a row is a sign recovery is behind. A lighter day helps it catch up."

Test each `fixLabel` and `headline` with a made-up `Watched` per rule.

- [ ] **Step 2: Page** `app/progress/warning/[key].tsx`: reads `key` param, uses `useGuardrails()`, finds the warning (if gone: one line "This warning has cleared" and the back link). Layout per spec 1.2 and the approved mockup: "‹ Progress" back link (`router.back()`), title = `subject` (28 px Rubik-SemiBold like the tab header), `WarningTopCard` (left border 3 px in the severity colour, headline in that colour, the reason sentence in `#e5e5ea`, `why` in `#a1a1a6`, blue fix button via `RealButton` → `queueFix(warning)` then `reload()`, grey "Dismiss for 7 days" → `dismissWarning(key, level)` then `router.back()`; when `state` is queued: "Queued for next workout · Undo" calling `undoAction`), then `WarningData`.

- [ ] **Step 3: `WarningData`** per rule (spec 1.2): volume → 5-week bar chart (last bar amber, dashed white line at the average; reuse `exerciseWeeks`-style counts filtered to the pattern) + this week's sets per exercise; pain → bars of the last sessions' scores coloured with `painInfo(score).color` from `workout/pain.ts` + "Loads this spot" list with workout counts; rampUp → days off and why (🤒/🤕/none) + "60% → 80% → 100%"; droppedOut → session dots over 12 weeks + last time's sets via `formatSet`; deload → 6-week bars with average line; empty → last 5 workouts' readiness (`Battery`) and RPE. Plain `View`s are enough for bars (no chart library needed).

- [ ] **Step 4: `OverrideSheet({ warning, past, onFix, onAnyway, onClose })`**: bottom sheet like `LogResultSheet` (`components/progress/LogResultSheet.tsx`). With `past.wrong.length`: "⚠ Last time you did this" in amber, `You've <did this> ${past.count} times. ${allWrong ? "Both went wrong:" / "All went wrong:" : `${past.wrong.length} went wrong:`}` and the rows (dot in tone colour, bold date `MMM yyyy`, `before`, outcome in tone colour). Without: "⚠ Risky comeback" (rampUp) or the warning's title, the rule's `why`, "You have no <comebacks> of your own yet to compare with." Buttons: blue "Ease in instead" (the fix label's verb) and red-text "Train at 100% anyway" → `recordOverride(key, level)` then `onAnyway()`. Not used for droppedOut (spec 2.4).

- [ ] **Step 5: Type-check, format, commit** — `feat: Add the guardrail warning page`

---

### Task 15: Workout start cards, applied lines and Undo

**Files:**
- Create: `mobile/src/components/guardrails/GuardrailStartCard.tsx`, `GuardrailLine.tsx`
- Modify: `mobile/app/workout/[id].tsx` (`startByWe` :383-417, `activeBumpByWe` :418-427, readiness block :957-979, exercise card header where the bump line renders — find `bumpByWe` usage)

- [ ] **Step 1: Rows.** In `startByWe`, after `bumpRows`, parse `we.guardrail` (`JSON.parse` guarded; null on bad JSON) and return `rows: guardrailRows(rows, g, loadStepKg, bandInfoById)` and `g`. In `activeBumpByWe` add `&& !(s.g && !s.g.undone && s.g.noBump)`.

- [ ] **Step 2: Start cards.** Above the readiness card, while the workout is active and has no logged working set: `useGuardrails().watched` filtered to `state === "open"` and touching this workout (rampUp, deload, empty: always; volume: an exercise with the pattern; pain: an exercise in `fix.exerciseIds`; droppedOut: never — it lives on the Progress tab, and its fix is queued from there). `GuardrailStartCard`: `rounded-[18px] bg-[#222221] p-3` with a 3 px left border in the severity colour, title, `why` shortened to its first sentence, blue fix button → `applyFixNow(workout.id, warning)` then `reload()`; grey keep button → `OverrideSheet` (or, for pain's "Keep", the sheet too; spec 2.4 table).

- [ ] **Step 3: Applied lines.** A workout-wide fix (easeIn, deload, lighter) shows one `GuardrailLine` at the top: "Easing in · day 1 of 3 · 60%" (step from the action: applied step k → "day k of 3", pct `EASE_STEPS[k-1]`), "Deload week · half the sets", "Lighter day · 70% of sets", with Undo → `undoGuardrailOnWorkout`. Each exercise with a live `guardrail` gets a green line under its header like the bump line: `60% · 2 sets, +12 kg` / `Capped · 2 sets` / `Added back` / `Skipped 🛡 left elbow`, with Undo → `undoGuardrailOnExercise`. Changed kg cells are green the way `bumpedByWe` marks bumped rows: mark a row when `g.loadPct != null && !g.undone`. Add the hero subtitle suffix "· easing in 60%".

- [ ] **Step 4: Type-check, format, commit** — `feat: Show guardrail fixes in the workout`

---

### Task 16: Replay over the real history

**Files:** Create `mobile/scripts/guardrailsReplay.ts`

- [ ] **Step 1:** A node script (run with `npx tsx`, which downloads it once; the rule files import only date-fns and pure modules — check `setTags.ts` and `labels.ts` pull in nothing from React Native, and copy `painSpotLabel` into the script if they do) that reads a backup JSON path from argv (the user exports one from Settings → Backup), builds `GuardrailInput` from it (same shape as the loaders: working sets of finished workouts, sick/injured workouts, pain rows joined to exercises), then for every day from the first workout to today runs `allWarnings` with `now` = that day 20:00 and prints each warning the first day it appears: `2026-03-14  amber  Back after 10 days off`. At the end it prints `comebacks` and `pastTimes` per rule.

- [ ] **Step 2:** Ask the user for a fresh backup file, run `npx tsx scripts/guardrailsReplay.ts <file> > /tmp/...` into the scratchpad, and show the user the list next to their known injuries. Thresholds change only after they've looked at it (spec section 4).

- [ ] **Step 3: Commit** the script — `chore: Add a guardrails replay script`

---

### Task 17: Phone check

- [ ] Check impulse.dev is the app in front (memory: phone dev vs preview), then over adb on the user's phone: open Progress → Watch out shows; open a warning page; tap a fix → "Queued"; start the matching workout → the fix is applied with green lines; Undo on one exercise and on the top line; "Train as planned" → override sheet → "anyway" closes it; dismiss for 7 days hides the row. Screenshot each step and report.
- [ ] Run the full test suite once: `npx jest --watchAll=false` and `npx tsc --noEmit`. Report results with their output.
