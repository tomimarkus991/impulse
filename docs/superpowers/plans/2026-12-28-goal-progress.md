# Goal Progress Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers-extended-cc:subagent-driven-development (if subagents available) or superpowers-extended-cc:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Goals card on the Progress tab and goal pills on the calendar's week cards, from the number goals
(`goal`) and Plans (`load_plan`), as `docs/superpowers/specs/2026-12-28-goal-progress-design.md` describes.

**Architecture:** One pure module, `mobile/src/workout/goalProgress.ts`, turns goals, plans, sets and workouts into
card rows and pills; it has all the rules and all the tests. Four small DB loaders feed it. Two hooks wire it: the
Progress tab reuses `useProgress`'s sets, the calendar's `WeekPager` loads its own like its other per-event maps.
Two components show it: `GoalsCard` and a pill row inside `WeekEventCard`.

**Tech Stack:** Expo / React Native, TypeScript, drizzle + expo-sqlite, date-fns, Jest (`npx jest`), NativeWind.

**Conventions (read once):**
- Run everything from `mobile/`. Tests: `npx jest <path>`. Types: `npx tsc --noEmit -p .`.
- Commits go through the user's `/commit` skill (conventional `type(scope): Capital subject`, body, last line
  `Changelog: Feature|Fix|Refactor|Chore`). Never add a Co-authored-by line.
- Test files set `process.env.TZ = "Europe/Tallinn";` on line 1, then import from `@jest/globals`.
- Comments say why, in the house style: short, plain sentences.

---

## File structure

| File | Responsibility |
|---|---|
| `mobile/src/achievements/goals.ts` (modify) | New `countsForGoal`: whether a set counts toward a goal made at a time |
| `mobile/src/achievements/evaluate.ts` (modify) | Use `countsForGoal` instead of its inline rule |
| `mobile/src/workout/goalProgress.ts` (create) | Pure: goal amounts as text, `goalRows`, `comingPill`, `gainPills` |
| `mobile/src/workout/__tests__/goalProgress.test.ts` (create) | Tests for all of the above |
| `mobile/src/db/loadPlans.ts` (modify) | `loadAllPlans`, `loadAllPlanEvents` |
| `mobile/src/db/templates.ts` (modify) | `loadPresetExerciseIds` |
| `mobile/src/db/workouts.ts` (modify) | `loadFinishedWorkouts` (id, eventId, times) |
| `mobile/src/hooks/useGoalProgress.ts` (create) | `useGoalRows(progressData)` and `loadGoalPills()` |
| `mobile/src/components/progress/GoalsCard.tsx` (create) | The card and its rows |
| `app/(tabs)/progress.tsx` (modify) | Places the card, opens the sheets |
| `mobile/src/components/calendar/week/WeekPager.tsx`, `WeekPage.tsx`, `WeekEventCard.tsx` (modify) | Load and show the pill |

---

### Task 1: `countsForGoal`, shared by the badge and the card

**Files:**
- Modify: `mobile/src/achievements/goals.ts`
- Modify: `mobile/src/achievements/evaluate.ts:265-280`
- Test: `mobile/src/achievements/__tests__/goals.test.ts`

- [ ] **Step 1: Write the failing test** (append to `goals.test.ts`; keep its existing imports and add
  `countsForGoal` to the `../goals` import. If line 1 doesn't set `process.env.TZ = "Europe/Tallinn";`, add it, so
  the by-day test doesn't depend on the machine)

```ts
describe("countsForGoal", () => {
  const made = "2026-12-20T10:00:00.000Z";
  it("counts a set confirmed after the goal was made", () => {
    expect(
      countsForGoal({ source: "app", startedAt: "2026-12-20T09:00:00.000Z", completedAt: "2026-12-20T10:05:00.000Z" }, made)
    ).toBe(true);
  });
  it("skips a set confirmed before it", () => {
    expect(
      countsForGoal({ source: "app", startedAt: "2026-12-20T09:00:00.000Z", completedAt: "2026-12-20T09:30:00.000Z" }, made)
    ).toBe(false);
  });
  it("counts a logged result by day, since it is saved at noon", () => {
    expect(countsForGoal({ source: "log", startedAt: "2026-12-20T08:00:00.000Z" }, made)).toBe(true);
    expect(countsForGoal({ source: "log", startedAt: "2026-12-19T10:00:00.000Z" }, made)).toBe(false);
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `npx jest src/achievements/__tests__/goals.test.ts -t countsForGoal`
Expected: FAIL, `countsForGoal` is not exported.

- [ ] **Step 3: Implement** (in `goals.ts`, after `goalMet`; add `import { dayKey } from "./weeks";` at the top)

```ts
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
```

- [ ] **Step 4: Use it in `evaluate.ts`** — replace the `case "goal"` body's loop head:

```ts
      case "goal": {
        let best: number | null = null;
        for (const s of byExercise.get(src.exerciseId) ?? []) {
          if (!countsForGoal(s, src.createdAt)) continue;
          const at = s.completedAt ?? s.startedAt;
          const v = goalValue(src, s.segments, bands);
          if (goalMet(src, v))
            return unlocked(badge, at, { workoutId: s.workoutId, setId: s.setId });
          if (v != null && (best == null || v > best)) best = v;
        }
        return locked(badge, (best ?? 0) / goalTarget(src), goalLabel(src, best));
      }
```

  and add `countsForGoal` to its `./goals` import. Remove `dayKey` from the `./weeks` import only if nothing else in
  `evaluate.ts` uses it (line 214 does, so keep it).

- [ ] **Step 5: Run the achievements tests**

Run: `npx jest src/achievements`
Expected: PASS, all suites.

- [ ] **Step 6: Commit** — `/commit` with `refactor(achievements): Share the rule for sets that count toward a goal`,
  `Changelog: Refactor`.

---

### Task 2: Goal rows (the card's data)

**Files:**
- Create: `mobile/src/workout/goalProgress.ts`
- Test: `mobile/src/workout/__tests__/goalProgress.test.ts`

- [ ] **Step 1: Write the failing tests**

```ts
process.env.TZ = "Europe/Tallinn";

import { describe, expect, it } from "@jest/globals";
import type { GoalSpec } from "../../achievements/types";
import type { ProgressSet } from "../progress/types";
import { amountText, goalRows, type GoalInput } from "../goalProgress";

const local = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h);
// 2026-12-28 is a Monday
const now = local(2026, 12, 30);

let n = 1;
const set = (exerciseId: string, at: Date, seg: Partial<ProgressSet["segments"][number]>): ProgressSet => ({
  setId: `s${n}`,
  workoutId: `w${n++}`,
  exerciseId,
  startedAt: at.toISOString(),
  completedAt: at.toISOString(),
  source: "app",
  segments: [{ kind: "full", side: "both", reps: null, seconds: null, loadKg: null, bands: [], ...seg }],
});
const loadGoal: GoalSpec = { metric: "load", value: 20, minReps: 5, time: false, external: false };
const goal = (spec: GoalSpec, createdAt = local(2026, 9, 1)): GoalInput => ({
  kind: "goal",
  id: "g1",
  exerciseId: "pu",
  spec,
  createdAt: createdAt.toISOString(),
});
const names = new Map([["pu", { name: "Weighted pull-up", external: false }]]);
const bands = new Map();

describe("amountText", () => {
  it("words each metric the way the badge does", () => {
    expect(amountText(loadGoal, 15)).toBe("+15 kg × 5");
    expect(amountText({ ...loadGoal, external: true, minReps: 1 }, 60)).toBe("60 kg");
    expect(amountText({ metric: "reps", value: 12, minReps: null, time: false, external: false }, 8)).toBe("8 reps");
    expect(amountText({ metric: "hold", value: 30, minReps: null, time: true, external: false }, 20)).toBe("20 s");
    expect(amountText({ metric: "no_band", value: 0, minReps: 12, time: false, external: false }, 8)).toBe("8 reps, no band");
    expect(amountText({ metric: "no_band", value: 0, minReps: 30, time: true, external: false }, 20)).toBe("20 s, no band");
  });
});

describe("goalRows", () => {
  it("takes now from the last 28 days and shows an older, higher best ever with its date", () => {
    const sets = [
      set("pu", local(2026, 10, 5), { reps: 5, loadKg: 15 }),
      set("pu", local(2026, 12, 14), { reps: 5, loadKg: 10 }),
    ];
    const [row] = goalRows([goal(loadGoal)], names, sets, bands, now);
    expect(row.now).toBe("+10 kg × 5");
    expect(row.target).toBe("+20 kg × 5");
    expect(row.best).toEqual({ text: "+15 kg × 5", value: 15, date: "5 Oct 2026" });
    expect(row.fraction).toBeCloseTo(0.5);
  });

  it("hides best ever once now has reached it", () => {
    const sets = [
      set("pu", local(2026, 10, 5), { reps: 5, loadKg: 15 }),
      set("pu", local(2026, 12, 20), { reps: 5, loadKg: 15 }),
    ];
    expect(goalRows([goal(loadGoal)], names, sets, bands, now)[0].best).toBeNull();
  });

  it("says none when nothing was logged in 28 days, and keeps best ever", () => {
    const sets = [set("pu", local(2026, 10, 5), { reps: 5, loadKg: 15 })];
    const [row] = goalRows([goal(loadGoal)], names, sets, bands, now);
    expect(row.now).toBeNull();
    expect(row.fraction).toBe(0);
    expect(row.best?.text).toBe("+15 kg × 5");
  });

  it("marks the four Monday weeks ending with this one", () => {
    const sets = [
      set("pu", local(2026, 12, 7), { reps: 5, loadKg: 10 }), // 3 weeks back
      set("pu", local(2026, 12, 27), { reps: 5, loadKg: 10 }), // Sunday, last week
      set("pu", local(2026, 12, 28), { reps: 5, loadKg: 10 }), // Monday, this week
    ];
    expect(goalRows([goal(loadGoal)], names, sets, bands, now)[0].weeks).toEqual([true, false, true, true]);
  });

  it("shows a goal reached in the last 7 days, and drops one reached earlier", () => {
    const recent = [set("pu", local(2026, 12, 27), { reps: 5, loadKg: 20 })];
    const [row] = goalRows([goal(loadGoal)], names, recent, bands, now);
    expect(row.reachedAt).toBe("27 Dec 2026");
    const old = [set("pu", local(2026, 12, 20), { reps: 5, loadKg: 20 })];
    expect(goalRows([goal(loadGoal)], names, old, bands, now)).toEqual([]);
  });

  it("only counts sets after the goal was made toward reaching it", () => {
    const sets = [set("pu", local(2026, 12, 27), { reps: 5, loadKg: 20 })];
    const [row] = goalRows([goal(loadGoal, local(2026, 12, 29))], names, sets, bands, now);
    expect(row.reachedAt).toBeNull();
  });

  it("reads a plan's now from its step and its target from targetKg", () => {
    const plan: GoalInput = {
      kind: "plan",
      id: "p1",
      exerciseId: "pu",
      loadKg: 10,
      targetKg: 25,
      archivedAt: null,
      events: [],
    };
    const sets = [set("pu", local(2026, 11, 2), { reps: 5, loadKg: 12.5 })];
    const [row] = goalRows([plan], names, sets, bands, now);
    expect([row.now, row.target, row.best?.text]).toEqual(["+10 kg", "+25 kg", "+12.5 kg"]);
    expect(row.fraction).toBeCloseTo(0.4);
  });

  it("keeps a reached plan for 7 days and leaves out a stopped one", () => {
    const base = { kind: "plan" as const, exerciseId: "pu", loadKg: 25, targetKg: 25 };
    const reached: GoalInput = {
      ...base,
      id: "p1",
      archivedAt: local(2026, 12, 29).toISOString(),
      events: [{ id: "e1", date: "2026-12-29", kind: "reached", loadKg: 25 }],
    };
    const stopped: GoalInput = {
      ...base,
      id: "p2",
      loadKg: 15,
      archivedAt: local(2026, 12, 29).toISOString(),
      events: [{ id: "e2", date: "2026-12-29", kind: "stopped", loadKg: null }],
    };
    const rows = goalRows([reached, stopped], names, [], bands, now);
    expect(rows.map(r => [r.key, r.reachedAt])).toEqual([["plan-p1", "29 Dec 2026"]]);
  });

  it("puts reached first, then the closest to done, then by name", () => {
    const names2 = new Map([
      ["a", { name: "B lift", external: true }],
      ["b", { name: "A lift", external: true }],
      ["c", { name: "C lift", external: true }],
    ]);
    const spec: GoalSpec = { metric: "load", value: 100, minReps: 1, time: false, external: true };
    const g = (id: string, exerciseId: string): GoalInput => ({
      kind: "goal", id, exerciseId, spec, createdAt: local(2026, 9, 1).toISOString(),
    });
    const sets = [
      set("a", local(2026, 12, 20), { reps: 1, loadKg: 50 }),
      set("b", local(2026, 12, 20), { reps: 1, loadKg: 50 }),
      set("c", local(2026, 12, 29), { reps: 1, loadKg: 100 }),
    ];
    expect(goalRows([g("1", "a"), g("2", "b"), g("3", "c")], names2, sets, bands, now).map(r => r.name)).toEqual([
      "C lift",
      "A lift",
      "B lift",
    ]);
  });
});
```

- [ ] **Step 2: Run to see it fail**

Run: `npx jest src/workout/__tests__/goalProgress.test.ts`
Expected: FAIL, cannot find module `../goalProgress`.

- [ ] **Step 3: Implement `goalProgress.ts` (rows part)**

```ts
/**
 * Goal progress (roadmap 29, spec 2026-12-28-goal-progress-design): the Goals card's rows and the
 * calendar's goal pills, from number goals and Plans. Pure, so every rule is tested here.
 */
import { addDays, addWeeks, differenceInCalendarDays, format, startOfDay } from "date-fns";
import { bestFor, countsForGoal, goalMet, goalTarget, goalValue } from "../achievements/goals";
import type { GoalSpec } from "../achievements/types";
import { weekStartOf } from "../utils/week";
import { fromYmd } from "./guardrails/history";
import { kgText, type PlanEventRow } from "./loadPlan";
import type { BandInfo, ProgressSet } from "./progress/types";

/** "Now" is the best of these last days, today included */
export const NOW_DAYS = 28;
/** A reached goal stays on the card this many days */
export const REACHED_DAYS = 7;

export type GoalInput =
  | { kind: "goal"; id: string; exerciseId: string; spec: GoalSpec; createdAt: string }
  | {
      kind: "plan";
      id: string;
      exerciseId: string;
      loadKg: number;
      targetKg: number;
      archivedAt: string | null;
      /** This plan's events (load_plan_event with its planId) */
      events: PlanEventRow[];
    };

/** What the card and the pills need of an exercise */
export type GoalExercise = { name: string; external: boolean };

export type GoalRow = {
  /** "goal-<id>" (the badge id, so the achievement page opens by it) or "plan-<id>" */
  key: string;
  kind: "goal" | "plan";
  goalId: string;
  exerciseId: string;
  name: string;
  target: string;
  /** Null: no set in the last NOW_DAYS days */
  now: string | null;
  /** The 4 Monday weeks ending with this one, oldest first: a set of the exercise that week */
  weeks: boolean[];
  /** Shown only when above now; the date as "5 Oct 2026" */
  best: { text: string; value: number; date: string } | null;
  nowValue: number | null;
  targetValue: number;
  /** nowValue / targetValue, 0–1 */
  fraction: number;
  /** "27 Dec 2026", or null when not reached */
  reachedAt: string | null;
  /** The same day as a Date, for the 7 day window */
  reachedOn: Date | null;
  /** For the pills: "+10 → +20 kg", "8 → 12", "20 → 30 s"; "→ 12" with no now */
  range: string;
};

const dateText = (d: Date) => format(d, "d MMM yyyy");
const kgAmount = (kg: number, external: boolean) => `${external ? "" : "+"}${kgText(kg)} kg`;

/** A value of the goal's metric in its words: "+15 kg × 5", "60 kg", "8 reps", "20 s, no band" */
export const amountText = (g: GoalSpec, v: number) => {
  switch (g.metric) {
    case "load": {
      const reps = g.minReps ?? 1;
      return `${kgAmount(v, g.external)}${reps > 1 ? ` × ${reps}` : ""}`;
    }
    case "reps":
      return `${v} reps`;
    case "hold":
      return `${v} s`;
    case "no_band":
      return g.time ? `${v} s, no band` : `${v} reps, no band`;
  }
};

/** The pill's short "now → target" */
const rangeText = (unit: "kg" | "reps" | "s", now: number | null, target: number, external: boolean) => {
  const num = (v: number) => (unit === "kg" ? `${external ? "" : "+"}${kgText(v)}` : `${v}`);
  const tail = unit === "kg" ? " kg" : unit === "s" ? " s" : "";
  return `${now == null ? "" : `${num(now)} `}→ ${num(target)}${tail}`;
};

const unitOf = (g: GoalSpec): "kg" | "reps" | "s" =>
  g.metric === "load" ? "kg" : g.metric === "hold" || (g.metric === "no_band" && g.time) ? "s" : "reps";

/** The first day of NOW_DAYS ending `day` */
const windowStart = (day: Date) => addDays(startOfDay(day), -(NOW_DAYS - 1));

const weeksTrained = (sets: ProgressSet[], now: Date) => {
  const thisWeek = weekStartOf(now);
  return [3, 2, 1, 0].map(back => {
    const from = addWeeks(thisWeek, -back).getTime();
    const to = addWeeks(thisWeek, -back + 1).getTime();
    return sets.some(s => {
      const t = Date.parse(s.startedAt);
      return t >= from && t < to;
    });
  });
};

/** The highest `value(set)` and the day of the first set that gave it */
const bestWithDate = (sets: ProgressSet[], value: (s: ProgressSet) => number | null) => {
  let best: { value: number; at: string } | null = null;
  for (const s of sets) {
    const v = value(s);
    if (v != null && (best == null || v > best.value)) best = { value: v, at: s.startedAt };
  }
  return best;
};

const heaviestKg = (s: ProgressSet) => {
  const kgs = s.segments.filter(g => g.kind === "full").map(g => g.loadKg ?? 0);
  const most = Math.max(0, ...kgs);
  return most > 0 ? most : null;
};

const goalRow = (
  input: Extract<GoalInput, { kind: "goal" }>,
  e: GoalExercise,
  own: ProgressSet[],
  bands: Map<string, BandInfo>,
  now: Date
): GoalRow => {
  const g = input.spec;
  const recent = own.filter(s => Date.parse(s.startedAt) >= windowStart(now).getTime());
  const nowValue = bestFor(g, recent, bands);
  const ever = bestWithDate(own, s => goalValue(g, s.segments, bands));
  const target = goalTarget(g);
  const reached = own.find(
    s => countsForGoal(s, input.createdAt) && goalMet(g, goalValue(g, s.segments, bands))
  );
  return {
    key: `goal-${input.id}`,
    kind: "goal",
    goalId: input.id,
    exerciseId: input.exerciseId,
    name: e.name,
    target: amountText(g, target),
    now: nowValue == null ? null : amountText(g, nowValue),
    weeks: weeksTrained(own, now),
    best:
      ever && (nowValue == null || ever.value > nowValue)
        ? { text: amountText(g, ever.value), value: ever.value, date: dateText(new Date(ever.at)) }
        : null,
    nowValue,
    targetValue: target,
    fraction: nowValue == null || target <= 0 ? 0 : Math.min(1, nowValue / target),
    reachedAt: reached ? dateText(new Date(reached.completedAt ?? reached.startedAt)) : null,
    reachedOn: reached ? new Date(reached.completedAt ?? reached.startedAt) : null,
    range: rangeText(unitOf(g), nowValue, target, g.external),
  };
};

const planRow = (
  input: Extract<GoalInput, { kind: "plan" }>,
  e: GoalExercise,
  own: ProgressSet[],
  now: Date
): GoalRow => {
  const ever = bestWithDate(own, heaviestKg);
  const reached = input.events.find(ev => ev.kind === "reached");
  return {
    key: `plan-${input.id}`,
    kind: "plan",
    goalId: input.id,
    exerciseId: input.exerciseId,
    name: e.name,
    target: kgAmount(input.targetKg, e.external),
    now: kgAmount(input.loadKg, e.external),
    weeks: weeksTrained(own, now),
    best:
      ever && ever.value > input.loadKg
        ? { text: kgAmount(ever.value, e.external), value: ever.value, date: dateText(new Date(ever.at)) }
        : null,
    nowValue: input.loadKg,
    targetValue: input.targetKg,
    fraction: input.targetKg <= 0 ? 0 : Math.min(1, input.loadKg / input.targetKg),
    reachedAt: reached ? dateText(fromYmd(reached.date)) : null,
    reachedOn: reached ? fromYmd(reached.date) : null,
    range: rangeText("kg", input.loadKg, input.targetKg, e.external),
  };
};

/**
 * The Goals card's rows. A goal or active plan always shows; a reached one only for REACHED_DAYS
 * days; an archived plan that didn't reach its target not at all. Reached first, then the
 * closest to done, then by name.
 */
export const goalRows = (
  inputs: GoalInput[],
  exercises: Map<string, GoalExercise>,
  sets: ProgressSet[],
  bands: Map<string, BandInfo>,
  now: Date
): GoalRow[] => {
  const byExercise = new Map<string, ProgressSet[]>();
  for (const s of sets) byExercise.set(s.exerciseId, [...(byExercise.get(s.exerciseId) ?? []), s]);
  const rows = inputs.flatMap(input => {
    const e = exercises.get(input.exerciseId);
    if (!e) return [];
    const own = byExercise.get(input.exerciseId) ?? [];
    if (input.kind === "plan") {
      const row = planRow(input, e, own, now);
      if (input.archivedAt != null && row.reachedAt == null) return [];
      return [row];
    }
    return [goalRow(input, e, own, bands, now)];
  });
  return rows
    .filter(r => r.reachedOn == null || differenceInCalendarDays(now, r.reachedOn) < REACHED_DAYS)
    .sort(
      (a, b) =>
        Number(b.reachedAt != null) - Number(a.reachedAt != null) ||
        b.fraction - a.fraction ||
        a.name.localeCompare(b.name)
    );
};
```

- [ ] **Step 4: Run the tests**

Run: `npx jest src/workout/__tests__/goalProgress.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit** — `/commit` with `feat(progress): Work out goal rows for the Goals card`, `Changelog: Feature`.

---

### Task 3: Goal pills (coming and gained)

**Files:**
- Modify: `mobile/src/workout/goalProgress.ts`
- Test: `mobile/src/workout/__tests__/goalProgress.test.ts`

- [ ] **Step 1: Write the failing tests** (append; add `comingPill, gainPills` to the import)

```ts
describe("comingPill", () => {
  const rows = (fractions: number[]) =>
    goalRows(
      fractions.map((f, i) => ({
        kind: "plan" as const, id: `p${i}`, exerciseId: `e${i}`, loadKg: f * 10, targetKg: 10, archivedAt: null, events: [],
      })),
      new Map(fractions.map((_, i) => [`e${i}`, { name: `Lift ${i}`, external: true }])),
      [],
      bands,
      now
    );

  it("names the goal closest to done among the routine's exercises, and counts the rest", () => {
    const pill = comingPill(rows([0.2, 0.8, 0.5]), new Set(["e0", "e1", "e2"]));
    expect(pill).toEqual({ kind: "next", name: "Lift 1", value: "8 → 10 kg", more: 2 });
  });
  it("is null when the routine has no goal's exercise", () => {
    expect(comingPill(rows([0.2]), new Set(["other"]))).toBeNull();
  });
});

describe("gainPills", () => {
  const w = (id: string, at: Date) => ({ id, startedAt: at.toISOString(), finishedAt: at.toISOString() });

  it("marks a workout that beat the 28 day best before it", () => {
    const sets = [
      { ...set("pu", local(2026, 12, 14), { reps: 5, loadKg: 10 }), workoutId: "a" },
      { ...set("pu", local(2026, 12, 28), { reps: 5, loadKg: 12.5 }), workoutId: "b" },
    ];
    const pills = gainPills([goal(loadGoal)], names, sets, [w("a", local(2026, 12, 14)), w("b", local(2026, 12, 28))], bands);
    expect(pills.get("b")).toEqual({ kind: "gain", name: "Weighted pull-up", value: "+12.5 kg × 5", more: 0 });
    expect(pills.has("a")).toBe(true); // the first set ever is a gain too
    expect(pills.get("a")?.value).toBe("first +10 kg × 5");
  });

  it("gives no pill to a workout that only matched the best", () => {
    const sets = [
      { ...set("pu", local(2026, 12, 14), { reps: 5, loadKg: 10 }), workoutId: "a" },
      { ...set("pu", local(2026, 12, 28), { reps: 5, loadKg: 10 }), workoutId: "b" },
    ];
    const pills = gainPills([goal(loadGoal)], names, sets, [w("a", local(2026, 12, 14)), w("b", local(2026, 12, 28))], bands);
    expect(pills.has("b")).toBe(false);
  });

  it("skips workouts before the goal was made", () => {
    const sets = [{ ...set("pu", local(2026, 12, 14), { reps: 5, loadKg: 10 }), workoutId: "a" }];
    const pills = gainPills([goal(loadGoal, local(2026, 12, 20))], names, sets, [w("a", local(2026, 12, 14))], bands);
    expect(pills.size).toBe(0);
  });

  it("puts a plan's step on that day's workout with the exercise, else the last finished", () => {
    const plan: GoalInput = {
      kind: "plan", id: "p1", exerciseId: "pu", loadKg: 12.5, targetKg: 25, archivedAt: null,
      events: [{ id: "e1", date: "2026-12-28", kind: "stepped", loadKg: 12.5 }],
    };
    const day = local(2026, 12, 28, 9);
    const later = local(2026, 12, 28, 18);
    const withEx = [{ ...set("pu", day, { reps: 5, loadKg: 12.5 }), workoutId: "a" }];
    const both = [w("a", day), w("b", later)];
    expect(gainPills([plan], names, withEx, both, bands).get("a")).toEqual({
      kind: "gain", name: "Weighted pull-up", value: "+12.5 kg", more: 0,
    });
    expect(gainPills([plan], names, [], both, bands).has("b")).toBe(true);
  });

  it("names the biggest gain when one workout moved two goals", () => {
    const names2 = new Map([
      ["x", { name: "X", external: true }],
      ["y", { name: "Y", external: true }],
    ]);
    const spec: GoalSpec = { metric: "load", value: 100, minReps: 1, time: false, external: true };
    const g = (id: string, exerciseId: string): GoalInput => ({
      kind: "goal", id, exerciseId, spec, createdAt: local(2026, 9, 1).toISOString(),
    });
    const sets = [
      { ...set("x", local(2026, 12, 14), { reps: 1, loadKg: 50 }), workoutId: "a" },
      { ...set("y", local(2026, 12, 14), { reps: 1, loadKg: 50 }), workoutId: "a" },
      { ...set("x", local(2026, 12, 28), { reps: 1, loadKg: 55 }), workoutId: "b" },
      { ...set("y", local(2026, 12, 28), { reps: 1, loadKg: 60 }), workoutId: "b" },
    ];
    const pills = gainPills([g("1", "x"), g("2", "y")], names2, sets, [w("a", local(2026, 12, 14)), w("b", local(2026, 12, 28))], bands);
    expect(pills.get("b")).toEqual({ kind: "gain", name: "Y", value: "60 kg", more: 1 });
  });

  it("counts a step that reached the target once, not as stepped and reached", () => {
    const plan: GoalInput = {
      kind: "plan", id: "p1", exerciseId: "pu", loadKg: 25, targetKg: 25, archivedAt: null,
      events: [
        { id: "e0", date: "2026-12-01", kind: "started", loadKg: 22.5 },
        { id: "e1", date: "2026-12-28", kind: "stepped", loadKg: 25 },
        { id: "e2", date: "2026-12-28", kind: "reached", loadKg: 25 },
      ],
    };
    const day = local(2026, 12, 28, 9);
    const sets = [{ ...set("pu", day, { reps: 5, loadKg: 25 }), workoutId: "a" }];
    expect(gainPills([plan], names, sets, [w("a", day)], bands).get("a")).toEqual({
      kind: "gain", name: "Weighted pull-up", value: "+25 kg", more: 0,
    });
  });
});
```

- [ ] **Step 2: Run to see them fail**

Run: `npx jest src/workout/__tests__/goalProgress.test.ts -t "Pill"`
Expected: FAIL, `comingPill` / `gainPills` not exported.

- [ ] **Step 3: Implement** (append to `goalProgress.ts`)

```ts
/** `name` shrinks with an ellipsis, `value` always shows: "Wall HSPU" + "8 → 12" */
export type GoalPill = { kind: "next" | "gain"; name: string; value: string; more: number };

/** A finished workout, for placing gains on calendar sessions */
export type GoalWorkout = { id: string; startedAt: string; finishedAt: string | null };

/**
 * A coming session's pill: of the rows not reached whose exercise the routine has, the one closest
 * to done, "Lift 8 → 10 kg", and how many more there are.
 */
export const comingPill = (rows: GoalRow[], exerciseIds: Set<string>): GoalPill | null => {
  const open = rows
    .filter(r => r.reachedAt == null && exerciseIds.has(r.exerciseId))
    .sort((a, b) => b.fraction - a.fraction || a.name.localeCompare(b.name));
  if (!open.length) return null;
  return { kind: "next", name: open[0].name, value: open[0].range, more: open.length - 1 };
};

type Gain = { workoutId: string; name: string; value: string; size: number };

const goalGains = (
  input: Extract<GoalInput, { kind: "goal" }>,
  e: GoalExercise,
  own: ProgressSet[],
  bands: Map<string, BandInfo>
): Gain[] => {
  const g = input.spec;
  const target = goalTarget(g);
  const byWorkout = new Map<string, ProgressSet[]>();
  for (const s of own) byWorkout.set(s.workoutId, [...(byWorkout.get(s.workoutId) ?? []), s]);
  return [...byWorkout].flatMap(([workoutId, ws]) => {
    if (!countsForGoal(ws[0], input.createdAt)) return [];
    const v = bestFor(g, ws, bands);
    if (v == null) return [];
    // The 28 days before the workout's day
    const day = startOfDay(new Date(ws[0].startedAt));
    const from = windowStart(addDays(day, -1)).getTime();
    const before = own.filter(s => {
      const t = Date.parse(s.startedAt);
      return t >= from && t < day.getTime();
    });
    const prior = bestFor(g, before, bands);
    if (prior != null && v <= prior) return [];
    const value = `${prior == null ? "first " : ""}${amountText(g, v)}`;
    return [{ workoutId, name: e.name, value, size: target > 0 ? (v - (prior ?? 0)) / target : 0 }];
  });
};

const planGains = (
  input: Extract<GoalInput, { kind: "plan" }>,
  e: GoalExercise,
  own: ProgressSet[],
  workouts: GoalWorkout[]
): Gain[] => {
  // The load before each step: the last started, restarted or stepped kg before it
  let previousKg = 0;
  // A step that meets the target writes "stepped" and "reached" on the same day: one gain a day
  const seen = new Set<string>();
  return [...input.events].sort((a, b) => a.date.localeCompare(b.date)).flatMap(ev => {
    const before = previousKg;
    if (ev.loadKg != null && ["started", "restarted", "stepped", "reached"].includes(ev.kind))
      previousKg = ev.loadKg;
    if ((ev.kind !== "stepped" && ev.kind !== "reached") || ev.loadKg == null) return [];
    if (seen.has(ev.date)) return [];
    seen.add(ev.date);
    const sameDay = workouts.filter(w => format(new Date(w.startedAt), "yyyy-MM-dd") === ev.date);
    const withExercise = sameDay.find(w => own.some(s => s.workoutId === w.id));
    const last = [...sameDay].sort((a, b) =>
      (a.finishedAt ?? a.startedAt).localeCompare(b.finishedAt ?? b.startedAt)
    ).at(-1);
    const w = withExercise ?? last;
    if (!w) return [];
    const size = input.targetKg > 0 ? (ev.loadKg - before) / input.targetKg : 0;
    return [{ workoutId: w.id, name: e.name, value: kgAmount(ev.loadKg, e.external), size }];
  });
};

/**
 * Done sessions' pills by workout id: each workout that beat a goal's 28 day best from before it
 * (or logged its first value), or where a plan stepped up. With several, the biggest gain as a
 * share of its target, and how many more.
 */
export const gainPills = (
  inputs: GoalInput[],
  exercises: Map<string, GoalExercise>,
  sets: ProgressSet[],
  workouts: GoalWorkout[],
  bands: Map<string, BandInfo>
): Map<string, GoalPill> => {
  const gains = inputs.flatMap(input => {
    const e = exercises.get(input.exerciseId);
    if (!e) return [];
    const own = sets.filter(s => s.exerciseId === input.exerciseId);
    return input.kind === "goal" ? goalGains(input, e, own, bands) : planGains(input, e, own, workouts);
  });
  const byWorkout = new Map<string, Gain[]>();
  for (const g of gains) byWorkout.set(g.workoutId, [...(byWorkout.get(g.workoutId) ?? []), g]);
  return new Map(
    [...byWorkout].map(([id, gs]) => {
      const top = [...gs].sort((a, b) => b.size - a.size)[0];
      return [id, { kind: "gain" as const, name: top.name, value: top.value, more: gs.length - 1 }];
    })
  );
};
```

- [ ] **Step 4: Run the tests**

Run: `npx jest src/workout/__tests__/goalProgress.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit** — `/commit` with `feat(calendar): Work out goal pills for sessions`, `Changelog: Feature`.

---

### Task 4: DB loaders

**Files:**
- Modify: `mobile/src/db/loadPlans.ts`, `mobile/src/db/templates.ts`, `mobile/src/db/workouts.ts`

- [ ] **Step 1: `loadPlans.ts`** — add after `loadReachedPlans`:

```ts
/** Every plan, stopped and reached ones too, oldest first: goal progress keeps their history */
export const loadAllPlans = (): Promise<SelectLoadPlan[]> =>
  db.select().from(loadPlanTable).orderBy(asc(loadPlanTable.createdAt));

/** Every plan event, oldest first, for the calendar's step pills (loadPlanEvents reads one exercise) */
export const loadAllPlanEvents = (): Promise<SelectLoadPlanEvent[]> =>
  db.select().from(loadPlanEventTable).orderBy(asc(loadPlanEventTable.date));
```

- [ ] **Step 2: `templates.ts`** — add after `loadTemplateCounts`:

```ts
/** Each routine's exercise ids, for the calendar's goal pills */
export const loadPresetExerciseIds = async () => {
  const rows = await db
    .select({ presetId: templateItemsTable.presetId, exerciseId: templateItemsTable.exerciseId })
    .from(templateItemsTable);
  const map = new Map<number, Set<string>>();
  for (const r of rows) map.set(r.presetId, (map.get(r.presetId) ?? new Set()).add(r.exerciseId));
  return map;
};
```

- [ ] **Step 3: `workouts.ts`** — add after `loadOutcomeNotes`:

```ts
/** Finished workouts on a calendar event: where each session's goal pill goes */
export const loadFinishedWorkouts = () =>
  db
    .select({
      id: workoutsTable.id,
      eventId: workoutsTable.eventId,
      startedAt: workoutsTable.startedAt,
      finishedAt: workoutsTable.finishedAt,
    })
    .from(workoutsTable)
    .where(and(eq(workoutsTable.status, "finished"), isNotNull(workoutsTable.eventId)));
```

  (Add `eq` to its drizzle import if it isn't there.)

- [ ] **Step 4: Typecheck** — `npx tsc --noEmit -p .` → no output.

- [ ] **Step 5: Commit** — `/commit` with `feat(db): Load what goal progress needs`, `Changelog: Feature`.

---

### Task 5: Hooks

**Files:**
- Create: `mobile/src/hooks/useGoalProgress.ts`

- [ ] **Step 1: Write it**

```ts
import { useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { cachedEquipment, cachedExercises, cachedProgressSets } from "../db/historyCache";
import { loadGoals } from "../db/goals";
import { goalSpec } from "../achievements/goals";
import { loadAllPlanEvents, loadAllPlans } from "../db/loadPlans";
import { loadPresetExerciseIds } from "../db/templates";
import type { SelectExercise, SelectGoal, SelectLoadPlan, SelectLoadPlanEvent } from "../db/types";
import { loadFinishedWorkouts } from "../db/workouts";
import {
  comingPill,
  gainPills,
  goalRows,
  type GoalExercise,
  type GoalInput,
  type GoalPill,
  type GoalRow,
} from "../workout/goalProgress";
import type { BandInfo, ProgressSet } from "../workout/progress/types";
import { useEvent } from "./EventContext";

const exerciseInfo = (rows: SelectExercise[]) =>
  new Map<string, GoalExercise>(
    rows.map(e => [e.id, { name: e.name, external: e.loadStyle === "external" }])
  );

/** Goals and plans as goalProgress reads them */
export const goalInputs = (
  goals: SelectGoal[],
  plans: SelectLoadPlan[],
  events: SelectLoadPlanEvent[],
  exercises: SelectExercise[]
): GoalInput[] => {
  const byId = new Map(exercises.map(e => [e.id, e]));
  return [
    ...goals.flatMap(g => {
      const e = byId.get(g.exerciseId);
      return e
        ? [{ kind: "goal" as const, id: g.id, exerciseId: g.exerciseId, spec: goalSpec(g, e), createdAt: g.createdAt }]
        : [];
    }),
    ...plans.map(p => ({
      kind: "plan" as const,
      id: p.id,
      exerciseId: p.exerciseId,
      loadKg: p.loadKg,
      targetKg: p.targetKg,
      archivedAt: p.archivedAt,
      events: events.filter(ev => ev.planId === p.id),
    })),
  ];
};

/**
 * The Goals card's rows. Sets, exercises and bands come from the Progress tab's own data; goals and
 * plans load on focus and when the database changes.
 */
export const useGoalRows = (
  data: { sets: ProgressSet[]; exerciseRows: SelectExercise[]; bands: Map<string, BandInfo> } | null,
  now: Date
) => {
  const { dataVersion } = useEvent();
  const [loaded, setLoaded] = useState<{
    goals: SelectGoal[];
    plans: SelectLoadPlan[];
    events: SelectLoadPlanEvent[];
  } | null>(null);
  const [tick, setTick] = useState(0);
  useFocusEffect(
    useCallback(() => {
      let live = true;
      Promise.all([loadGoals(), loadAllPlans(), loadAllPlanEvents()])
        .then(([goals, plans, events]) => live && setLoaded({ goals, plans, events }))
        .catch(e => console.warn("Failed to load goals", e));
      return () => {
        live = false;
      };
    }, [dataVersion, tick])
  );
  const rows = useMemo<GoalRow[] | null>(() => {
    if (!data || !loaded) return null;
    const inputs = goalInputs(loaded.goals, loaded.plans, loaded.events, data.exerciseRows);
    return goalRows(inputs, exerciseInfo(data.exerciseRows), data.sets, data.bands, now);
  }, [data, loaded, now]);
  return { rows, reload: () => setTick(t => t + 1) };
};

/**
 * The calendar's pills: coming sessions by routine id, done ones by event id. Loaded the way the
 * week view loads its other per-event maps (WeekPager).
 */
export const loadGoalPills = async (now: Date) => {
  const [goals, plans, events, sets, exercises, equipment, presetExercises, workouts] = await Promise.all([
    loadGoals(),
    loadAllPlans(),
    loadAllPlanEvents(),
    cachedProgressSets(),
    cachedExercises(),
    cachedEquipment(),
    loadPresetExerciseIds(),
    loadFinishedWorkouts(),
  ]);
  const bands = new Map<string, BandInfo>(
    equipment.map(b => [b.id, { id: b.id, name: b.name, assistKg: b.assistKg, strength: b.strength }])
  );
  const info = exerciseInfo(exercises);
  const inputs = goalInputs(goals, plans, events, exercises);
  const withGoal = new Set(inputs.map(i => i.exerciseId));
  const own = sets.filter(s => withGoal.has(s.exerciseId));
  const rows = goalRows(inputs, info, own, bands, now);
  const coming = new Map<number, GoalPill>();
  for (const [presetId, ids] of presetExercises) {
    const pill = comingPill(rows, ids);
    if (pill) coming.set(presetId, pill);
  }
  const byWorkout = gainPills(inputs, info, own, workouts, bands);
  const done = new Map<number, GoalPill>();
  for (const w of workouts) {
    const pill = byWorkout.get(w.id);
    if (pill && w.eventId != null) done.set(w.eventId, pill);
  }
  return { coming, done };
};
```

- [ ] **Step 2: Typecheck** — `npx tsc --noEmit -p .` → no output. (`cachedProgressSets` sets are not
  bodyweight-filled; goals don't need it.)

- [ ] **Step 3: Commit** — `/commit` with `feat(progress): Hooks for goal rows and pills`, `Changelog: Feature`.

---

### Task 6: The Goals card on the Progress tab

**Files:**
- Create: `mobile/src/components/progress/GoalsCard.tsx`
- Modify: `app/(tabs)/progress.tsx`

- [ ] **Step 1: Write `GoalsCard.tsx`**

```tsx
import React from "react";
import { Pressable, View } from "react-native";
import type { GoalRow } from "../../workout/goalProgress";
import { P } from "../P";
import { Chevron } from "./parts";

const YELLOW = "#FFD60A";
const GREY = "#8e8e93";
const GREEN = "#30D158";
const BLUE = "#0A84FF";

const weeksText = (weeks: boolean[]) => {
  const n = weeks.filter(Boolean).length;
  return n === 4 ? "every week for 4 weeks" : n === 0 ? "not in the last 4 weeks" : `${n} of the last 4 weeks`;
};

const Row = ({ row, onPress }: { row: GoalRow; onPress: () => void }) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={`${row.name}, ${row.reachedAt ? `reached ${row.reachedAt}` : `now ${row.now ?? "none"}, goal ${row.target}`}`}
    onPress={onPress}
    className="flex-row items-center gap-2 py-2 active:opacity-60"
  >
    <View className="flex-1">
      <P className="text-[15px]" fontFamily="Rubik-SemiBold" numberOfLines={1}>
        {row.name}
      </P>
      {row.reachedAt ? (
        <P className="text-[13px] mt-0.5" style={{ color: GREEN }} fontFamily="Rubik-Medium">
          ✓ Reached {row.reachedAt} · {row.target}
        </P>
      ) : (
        <P className="text-[13px] mt-0.5" style={{ color: "#d1d1d6" }}>
          {row.now ? (
            <>
              now{" "}
              <P className="text-[13px]" style={{ color: YELLOW }} fontFamily="Rubik-SemiBold">
                {row.now}
              </P>
            </>
          ) : (
            "now: none in 4 weeks"
          )}
          {` · goal ${row.target}`}
        </P>
      )}
      {row.best && !row.reachedAt && (
        <P className="text-[12px] mt-0.5" style={{ color: GREY }}>
          best ever {row.best.text} · {row.best.date}
        </P>
      )}
      <View className="h-1.5 mt-2 rounded-full bg-[#3a3a39]">
        <View
          className="h-full rounded-full"
          style={{ width: `${(row.reachedAt ? 1 : row.fraction) * 100}%`, backgroundColor: row.reachedAt ? GREEN : BLUE }}
        />
        {row.best && !row.reachedAt && (
          <View
            accessible={false}
            style={{
              position: "absolute",
              top: -3,
              width: 2,
              height: 12,
              borderRadius: 1,
              backgroundColor: GREY,
              left: `${Math.min(1, row.best.value / row.targetValue) * 100}%`,
            }}
          />
        )}
      </View>
      <View className="flex-row items-center gap-1 mt-1.5">
        {row.weeks.map((on, i) => (
          <View key={i} style={{ width: 7, height: 7, borderRadius: 2, backgroundColor: on ? GREEN : "#3a3a39" }} />
        ))}
        <P className="text-[11px] ml-1" style={{ color: GREY }}>
          {weeksText(row.weeks)}
        </P>
      </View>
    </View>
    <Chevron />
  </Pressable>
);

/** Spec 2026-12-28 A: every goal and plan, now against the target, with how often it's trained. */
export const GoalsCard = ({
  rows,
  onOpen,
  onAdd,
}: {
  rows: GoalRow[];
  onOpen: (row: GoalRow) => void;
  onAdd: () => void;
}) => (
  <View className="bg-[#2c2c2b] rounded-xl px-3 py-2.5">
    <View className="flex-row items-center justify-between min-h-[32px]">
      <P className="text-[13px] tracking-widest" style={{ color: GREY }} fontFamily="Rubik-Medium">
        {rows.length ? `GOALS · ${rows.length}` : "GOALS"}
      </P>
      <Pressable accessibilityRole="button" accessibilityLabel="Add a goal" hitSlop={8} onPress={onAdd}>
        <P className="text-[15px]" style={{ color: BLUE }} fontFamily="Rubik-Medium">
          + Goal
        </P>
      </Pressable>
    </View>
    {rows.length ? (
      rows.map((r, i) => (
        <View key={r.key} className={i ? "border-t border-[#3a3a39]" : undefined}>
          <Row row={r} onPress={() => onOpen(r)} />
        </View>
      ))
    ) : (
      <Pressable accessibilityRole="button" onPress={onAdd} className="py-2 active:opacity-60">
        <P className="text-[15px]">Set a goal</P>
      </Pressable>
    )}
  </View>
);
```

- [ ] **Step 2: Wire it into `app/(tabs)/progress.tsx`**

  Imports:

```tsx
import { GoalsCard } from "../../src/components/progress/GoalsCard";
import { GoalSheet as AchievementGoalSheet } from "../../src/components/achievements/GoalSheet";
import { TendonPlanSheet } from "../../src/components/workout/TendonPlanSheet";
import { useGoalRows } from "../../src/hooks/useGoalProgress";
import { useLoadPlans } from "../../src/hooks/useLoadPlans";
import { libraryLoadStep } from "../../src/db/seed/library";
import { loadStepFor } from "../../src/workout/loadCard";
import { lastWorkoutKg } from "../../src/workout/loadPlan";
import type { GoalRow } from "../../src/workout/goalProgress";
```

  In the component, after `now`:

```tsx
  const goals = useGoalRows(data, now);
  const plans = useLoadPlans();
  const [addingGoal, setAddingGoal] = useState(false);
  // The exercise whose plan sheet is open
  const [planFor, setPlanFor] = useState<string | null>(null);
  const openGoal = useCallback((row: GoalRow) => {
    if (row.kind === "goal") router.push({ pathname: "/achievements/[id]", params: { id: row.key } });
    // A reached plan is archived, so its sheet would offer a new one: its history is on the exercise's page
    else if (row.reachedAt) open(row.exerciseId);
    else setPlanFor(row.exerciseId);
  }, [open]); // `open` is a plain function, so this rebuilds each render: harmless
  const planExercise = planFor ? data?.exerciseRows.find(e => e.id === planFor) : undefined;
  const planSets = planFor && data ? data.sets.filter(s => s.exerciseId === planFor) : [];
```

  Put the same block in both branches, right after `<BodyweightRow />`: the no-sets branch (line 245, so a new
  user can set a goal before the first workout, and sees the "Set a goal" row) and the ScrollView (line 266,
  above `{watchOut}`):

```tsx
          {goals.rows && (
            <GoalsCard rows={goals.rows} onOpen={openGoal} onAdd={() => setAddingGoal(true)} />
          )}
```

  Before the closing `</SafeAreaView>` (next to the toast):

```tsx
      {addingGoal && data && (
        <AchievementGoalSheet
          exercises={data.exerciseRows}
          sets={data.sets}
          bands={data.bands}
          onClose={() => setAddingGoal(false)}
          onAdded={() => {
            setAddingGoal(false);
            goals.reload();
          }}
        />
      )}
      {planExercise && data && (
        <TendonPlanSheet
          exercise={planExercise}
          plan={plans.plans.get(planExercise.id)}
          startLoadKg={lastWorkoutKg(planSets)}
          defaultStepKg={loadStepFor(planExercise.loadStepKg, libraryLoadStep(planExercise.id))}
          history={planSets}
          bands={data.bands}
          onClose={() => setPlanFor(null)}
          onSaved={() => {
            setPlanFor(null);
            plans.reload();
            goals.reload();
          }}
        />
      )}
```

  If `TendonPlanSheet`'s props differ from `TendonPlanBlock.tsx:138`'s call, copy that call exactly.

- [ ] **Step 3: Typecheck and test** — `npx tsc --noEmit -p .` → no output; `npx jest src/workout src/achievements` → PASS.

- [ ] **Step 4: Commit** — `/commit` with `feat(progress): Show goals and plans on a Goals card`, `Changelog: Feature`.

---

### Task 7: The goal pill on the week view's cards

**Files:**
- Modify: `mobile/src/components/calendar/week/WeekPager.tsx`
- Modify: `mobile/src/components/calendar/week/WeekPage.tsx`
- Modify: `mobile/src/components/calendar/week/WeekEventCard.tsx`

- [ ] **Step 1: `WeekPager.tsx`** — load the pills with the other maps:

```tsx
import { loadGoalPills } from "../../../hooks/useGoalProgress";
import type { GoalPill } from "../../../workout/goalProgress";
// …
  const [goalPills, setGoalPills] = useState<{ coming: Map<number, GoalPill>; done: Map<number, GoalPill> }>({
    coming: new Map(),
    done: new Map(),
  });
// inside the useFocusEffect callback, after loadOutcomeNotes():
      loadGoalPills(new Date())
        .then(setGoalPills)
        .catch(e => console.warn("Failed to load goal pills", e));
```

  and pass `goalPills={goalPills}` to `<WeekPage>`.

- [ ] **Step 2: `WeekPage.tsx`** — add `import type { GoalPill } from "../../../workout/goalProgress";` (also in
  `WeekEventCard.tsx`), then the prop to `Props` and the destructuring:

```tsx
  /** Goal pills: coming sessions by routine id, done ones by event id */
  goalPills: { coming: Map<number, GoalPill>; done: Map<number, GoalPill> };
```

  and pass `goalPills={goalPills}` to each `<WeekEventCard>`.

- [ ] **Step 3: `WeekEventCard.tsx`** — add the prop, pick the pill, and draw it under the subline:

```tsx
  /** Goal pills: coming sessions by routine id, done ones by event id */
  goalPills?: { coming: Map<number, GoalPill>; done: Map<number, GoalPill> };
// after `missed` is computed:
  const rest = isRestPreset(preset ?? event);
  const goalPill =
    status === "finished"
      ? goalPills?.done.get(event.id)
      : status === undefined && !missed && !rest && !event.trip && preset
        ? goalPills?.coming.get(preset.id)
        : undefined;
// inside <View className="flex-1">, after the subline block:
            {goalPill && (
              <View
                className="flex-row items-center gap-1 mt-1.5"
                accessibilityLabel={`Goal: ${goalPill.name} ${goalPill.value}`}
              >
                <View
                  className="flex-row items-center"
                  style={{
                    backgroundColor: goalPill.kind === "gain" ? "rgba(48,209,88,0.22)" : "rgba(255,214,10,0.2)",
                    borderRadius: 6,
                    paddingHorizontal: 6,
                    paddingVertical: 2,
                    flexShrink: 1,
                    gap: 4,
                  }}
                >
                  {/* The name shrinks; the numbers always show */}
                  <P
                    className="text-[12px] flex-shrink"
                    fontFamily="Rubik-SemiBold"
                    numberOfLines={1}
                    style={{ color: goalPill.kind === "gain" ? "#30D158" : "#FFD60A" }}
                  >
                    {goalPill.kind === "gain" ? "▲ " : "🎯 "}
                    {goalPill.name}
                  </P>
                  <P
                    className="text-[12px]"
                    fontFamily="Rubik-SemiBold"
                    style={{ color: goalPill.kind === "gain" ? "#30D158" : "#FFD60A" }}
                  >
                    {goalPill.value}
                  </P>
                </View>
                {goalPill.more > 0 && (
                  <View style={{ backgroundColor: "rgba(0,0,0,0.35)", borderRadius: 6, paddingHorizontal: 5, paddingVertical: 2 }}>
                    <P className="text-[12px] text-white" fontFamily="Rubik-SemiBold">
                      +{goalPill.more}
                    </P>
                  </View>
                )}
              </View>
            )}
```

  Check the real finished status string in `EventContext.tsx` (`workoutStatus` values); use it instead of
  `"finished"` if it differs.

- [ ] **Step 4: Typecheck** — `npx tsc --noEmit -p .` → no output.

- [ ] **Step 5: Commit** — `/commit` with `feat(calendar): Show goal pills on week sessions`, `Changelog: Feature`.

---

### Task 8: Full check and the emulator test

- [ ] **Step 1:** `npx tsc --noEmit -p .` → no output; `npx jest` → all suites pass.
- [ ] **Step 2:** Run the app with the `run-impulse` skill (Metro may already run on 8082 from the main checkout).
- [ ] **Step 3:** On the emulator, check and screenshot:
  - Progress tab: the Goals card under Bodyweight shows the Calf raise goal and the Pull-up plan, with now, goal,
    the bar, the week squares and (where it applies) the grey best-ever line and tick.
  - Tap the Calf raise row → its achievement page. Back. Tap the Pull-up row → the Plan sheet. Close.
  - `+ Goal` → the goal sheet opens. Close without adding.
  - Calendar, week view: a coming Pull session shows 🎯 with the Pull-up plan. A done session that moved a goal
    shows ▲.
  - Don't start or change workouts in the emulator's data; report anything the test added.
- [ ] **Step 4:** Update `ROADMAP.md` row 29: "Built: … goal progress lines (Goals card, calendar pills)". Commit
  with `/commit`, `docs(roadmap): …`, `Changelog: Chore`.
