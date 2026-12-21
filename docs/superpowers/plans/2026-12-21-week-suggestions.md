# Week Card Suggestions Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers-extended-cc:subagent-driven-development (if subagents available) or superpowers-extended-cc:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** When the Progress tab's week card is paged to Last week, each pattern that ended under its range gets a card. The card says why the pattern is short and offers a one-tap, undoable Add of a named exercise to a named routine.

**Architecture:**
- **Pure logic:** a module `workout/progress/weekSuggestions.ts` turns the week's rows, the set history, the exercises and the candidate routines into cards and lines. `weeklyGuide.ts` gets a structured `adviceItems`, so the cards and today's advice lines share one order.
- **Db:** a module `db/weekSuggestions.ts` loads the candidate routines (cached until data changes, fed through `useProgress`) and writes or undoes the Add.
- **UI:** `WeekVolumeCard` renders the cards, a This-week hint and a routine-change sheet. The toast with Undo lives in `app/(tabs)/progress.tsx`.

**Tech Stack:**
- Expo / React Native
- expo-router
- NativeWind
- drizzle on expo-sqlite
- jest-expo, with plain jest tests and no React Native Testing Library

**Spec:** `docs/superpowers/specs/2026-12-21-week-suggestions-design.md`. Read it first; it is the source of truth.

**Conventions:**
- Run every command from `mobile/`.
- Tests: `npx jest <path>`. Types: `npx tsc --noEmit`. Format changed files with `npx prettier --write <files>`.
- There is no eslint config in the project; skip eslint.
- **Do not commit.** The controller commits once at the end, through the user.
- Comments in this codebase explain *why*, in plain sentences. Match the surrounding style.
- The PreToolUse hook asks for the `design-library` skill before UI edits. Invoke it before Task 5 and Task 6.

---

### Task 1: `adviceItems` in weeklyGuide

**Files:**
- Modify: `mobile/src/workout/progress/weeklyGuide.ts` (`weekAdvice`, around lines 52-85)
- Test: `mobile/src/workout/progress/__tests__/weeklyGuide.test.ts`

- [ ] **Step 1: Write the failing test.** Add it to `weeklyGuide.test.ts`, and add `adviceItems` to the import.

```ts
describe("adviceItems", () => {
  it("gives each line's pattern and status, in weekAdvice's order", () => {
    const rows = [row("vertical_pull", 3), row("core", 0), row("legs", 20)];
    expect(adviceItems(rows, 0, 3, true)).toEqual([
      { pattern: "core", status: "under", text: "Core: 0 sets, 4 short of the range" },
      { pattern: "vertical_pull", status: "under", text: expect.stringContaining("3 short of 6") },
      { pattern: "legs", status: "over", text: expect.stringContaining("was above 15") },
    ]);
    expect(adviceItems(rows, 0, 3, true).map(i => i.text)).toEqual(weekAdvice(rows, 0, 3, true));
  });
});
```

Check the core label first: `PATTERN_LABEL.core` in `src/workout/labels.ts`. If it isn't "Core", use `expect.stringContaining("0 sets, 4 short")` instead.

- [ ] **Step 2: Run it and see it fail.** `npx jest src/workout/progress/__tests__/weeklyGuide.test.ts`. Expected: FAIL, because `adviceItems` is not exported.

- [ ] **Step 3: Implement.** Rename the body of `weekAdvice` to an exported `adviceItems` that keeps `pattern` and `status` on each line. Then make `weekAdvice` a wrapper:

```ts
export type AdviceItem = { pattern: string; status: "under" | "over"; text: string };

/**
 * Up to `max` lines on what the week needs: patterns with no sets first, then the furthest under
 * their range, then any over it. `past` words them for a week that's over.
 */
export const adviceItems = (
  rows: PatternRow[],
  push: number,
  pull: number,
  past: boolean,
  max = 3
): AdviceItem[] => {
  const lines: (AdviceItem & { rank: number })[] = [];
  // ...the existing loop, unchanged, but each push is
  // lines.push({ pattern: r.pattern, status: "under", text, rank: ... }) or status: "over"
  return lines
    .sort((a, b) => b.rank - a.rank)
    .slice(0, max)
    .map(({ pattern, status, text }) => ({ pattern, status, text }));
};

export const weekAdvice = (rows: PatternRow[], push: number, pull: number, past: boolean, max = 3) =>
  adviceItems(rows, push, pull, past, max).map(i => i.text);
```

Keep the doc comment on `adviceItems`. Give `weekAdvice` a one-line comment ("The lines' text alone").

- [ ] **Step 4: Run and see it pass.** `npx jest src/workout/progress/__tests__/weeklyGuide.test.ts`. Expected: every test passes, the old `weekAdvice` ones included.

---

### Task 2: The pure `weekSuggestions` module

**Files:**
- Modify: `mobile/src/workout/exerciseSuggestions.ts:26`. Export `SEED_ORDER`: `export const SEED_ORDER = ...`.
- Create: `mobile/src/workout/progress/weekSuggestions.ts`
- Test: `mobile/src/workout/progress/__tests__/weekSuggestions.test.ts`

- [ ] **Step 1: Write the failing tests.**

```ts
import { describe, expect, it } from "@jest/globals";
import type { ProgressExercise, ProgressSet } from "../types";
import type { PatternRow } from "../weeklyVolume";
import {
  actionText,
  streakText,
  weekSuggestions,
  whyText,
  type Suggestion,
  type SuggestionRoutine,
} from "../weekSuggestions";

const ex = (id: string, pattern: string, extra: Partial<ProgressExercise> = {}): ProgressExercise => ({
  id, name: id, pattern, kind: "reps", perSide: false, loadStyle: "bodyweight", ...extra,
});
const set = (exerciseId: string, startedAt: string, source = "app"): ProgressSet =>
  ({ setId: `${exerciseId}${startedAt}`, workoutId: "w", exerciseId, startedAt, source, segments: [] }) as ProgressSet;
const row = (pattern: string, thisWeek: number, avg = 0, weeks = [0, 0, 0, 0]): PatternRow => ({
  pattern, thisWeek, avg, weeks,
});
const routine = (
  id: number,
  title: string,
  rows: SuggestionRoutine["rows"] = [],
  trainedAt: string | null = null
): SuggestionRoutine => ({ id, title, color: "#fff", trainedAt, rows });
const r = (exerciseId: string, sets: number, section = "main", groupId: string | null = null) => ({
  exerciseId, section, sets, groupId,
});

const exercises = new Map(
  [
    ex("ringrow", "horizontal_pull"),
    ex("oldrow", "horizontal_pull"),
    ex("pullup", "vertical_pull"),
    ex("pushup", "horizontal_push"),
    ex("hollow", "core"),
    ex("gone", "core", { archived: true }),
  ].map(e => [e.id, e])
);
const seedOrder = new Map([["hollow", 0], ["gone", 1]]);
const base = { push: 0, pull: 0, exercises, seedOrder, picked: new Map<string, number>() };
const cards = (items: ReturnType<typeof weekSuggestions>) =>
  items.flatMap(i => (i.kind === "card" ? [i.card] : []));

describe("weekSuggestions", () => {
  const routines = [routine(1, "Pull", [r("pullup", 6)]), routine(2, "Push", [r("pushup", 9)])];

  it("names the most recently logged exercise of the pattern and the best-fitting routine", () => {
    const sets = [set("oldrow", "2026-12-01T10:00:00Z"), set("ringrow", "2026-12-12T10:00:00Z")];
    const [card] = cards(weekSuggestions({ ...base, rows: [row("horizontal_pull", 2, 8)], sets, routines }));
    expect(card).toMatchObject({
      pattern: "horizontal_pull", sets: 2, gap: 4, n: 4, avg: 8,
      exercise: { id: "ringrow", name: "ringrow", lastDone: "2026-12-12T10:00:00Z" },
      routine: { id: 1, title: "Pull" },
      inRoutine: false,
    });
  });

  it("ignores log results when finding the recent exercise", () => {
    const sets = [set("oldrow", "2026-12-01T10:00:00Z"), set("ringrow", "2026-12-12T10:00:00Z", "log")];
    const [card] = cards(weekSuggestions({ ...base, rows: [row("horizontal_pull", 2)], sets, routines }));
    expect(card.exercise?.id).toBe("oldrow");
  });

  it("falls back to the first non-archived library exercise in seed order, with no date", () => {
    const [card] = cards(weekSuggestions({ ...base, rows: [row("core", 0)], sets: [], routines }));
    expect(card.exercise).toEqual({ id: "hollow", name: "hollow", lastDone: null });
  });

  it("has no exercise when the pattern has none at all", () => {
    const [card] = cards(weekSuggestions({ ...base, rows: [row("wrist_forearm", 0)], sets: [], routines }));
    expect(card.exercise).toBeNull();
  });

  it("caps the sets at 4 and gives at least 1", () => {
    const [a] = cards(weekSuggestions({ ...base, rows: [row("legs", 0)], sets: [], routines }));
    expect([a.gap, a.n]).toEqual([8, 4]);
    const [b] = cards(weekSuggestions({ ...base, rows: [row("legs", 7.5)], sets: [], routines }));
    expect([b.gap, b.n]).toEqual([1, 1]);
  });

  it("keeps weekAdvice's order and limit, with over lines as text", () => {
    const rows = [row("vertical_pull", 3), row("core", 0), row("legs", 20), row("horizontal_push", 1)];
    const items = weekSuggestions({ ...base, rows, sets: [], routines });
    expect(items.map(i => (i.kind === "card" ? i.card.pattern : "line"))).toEqual([
      "core", "horizontal_push", "vertical_pull",
    ]);
    const withOver = weekSuggestions({ ...base, rows: [row("core", 0), row("legs", 20)], sets: [], routines });
    expect(withOver[1]).toEqual({ kind: "line", text: expect.stringContaining("above 15") });
  });

  it("counts the weeks before that were under the minimum", () => {
    const [card] = cards(
      weekSuggestions({ ...base, rows: [row("core", 1, 2, [0, 5, 2, 3])], sets: [], routines })
    );
    expect(card.underWeeks).toBe(3);
  });

  describe("routine", () => {
    it("picks the routine with the most sets of the pattern's family, warm-up rows left out", () => {
      const list = [
        routine(1, "Upper", [r("pullup", 3), r("ringrow", 10, "warmup")]),
        routine(2, "Back", [r("oldrow", 4)]),
      ];
      const [card] = cards(weekSuggestions({ ...base, rows: [row("horizontal_pull", 0)], sets: [], routines: list }));
      expect(card.routine?.id).toBe(2);
    });

    it("breaks a tie by a matching title, then by the latest training, then by the lowest id", () => {
      const tie = [routine(5, "Monday"), routine(3, "Core")];
      const [a] = cards(weekSuggestions({ ...base, rows: [row("core", 0)], sets: [], routines: tie }));
      expect(a.routine?.id).toBe(3);
      const recent = [routine(5, "A", [], "2026-12-01"), routine(3, "B", [], "2026-12-10")];
      const [b] = cards(weekSuggestions({ ...base, rows: [row("core", 0)], sets: [], routines: recent }));
      expect(b.routine?.id).toBe(3);
      const none = [routine(5, "A"), routine(3, "B")];
      const [c] = cards(weekSuggestions({ ...base, rows: [row("core", 0)], sets: [], routines: none }));
      expect(c.routine?.id).toBe(3);
    });

    it("uses the routine the user picked for that pattern", () => {
      const [card] = cards(
        weekSuggestions({
          ...base, picked: new Map([["horizontal_pull", 2]]), rows: [row("horizontal_pull", 0)], sets: [], routines,
        })
      );
      expect(card.routine?.id).toBe(2);
    });

    it("has no routine when there are no candidates", () => {
      const [card] = cards(weekSuggestions({ ...base, rows: [row("core", 0)], sets: [], routines: [] }));
      expect(card.routine).toBeNull();
    });

    it("counts only a plain, non-warm-up row as in the routine", () => {
      const sets = [set("ringrow", "2026-12-12T10:00:00Z")];
      const at = (rows: SuggestionRoutine["rows"]) =>
        cards(weekSuggestions({ ...base, rows: [row("horizontal_pull", 2)], sets, routines: [routine(1, "Pull", rows)] }))[0]
          .inRoutine;
      expect(at([r("ringrow", 3)])).toBe(true);
      expect(at([r("ringrow", 3, "warmup")])).toBe(false);
      expect(at([r("ringrow", 3, "main", "g1")])).toBe(false);
    });
  });
});

describe("texts", () => {
  const card = (over: Partial<Suggestion>): Suggestion => ({
    pattern: "horizontal_pull", sets: 2, gap: 4, avg: 8, underWeeks: 0, range: "6–10", n: 4,
    exercise: { id: "ringrow", name: "Ring row", lastDone: null }, routine: { id: 1, title: "Pull" },
    inRoutine: false, ...over,
  });

  it("explains against the usual and the range", () => {
    expect(whyText(card({}))).toBe("Your usual is 8 a week (last 4 weeks) and the range is 6–10.");
    expect(whyText(card({ avg: 4.25 }))).toBe("Your usual is 4.3 a week (last 4 weeks) and the range is 6–10.");
    expect(whyText(card({ avg: 0 }))).toMatch(/^You had no .* sets in the 4 weeks before either\. The range is 6–10\.$/);
  });

  it("adds a streak line only for 3 or 4 weeks under", () => {
    expect(streakText(card({ underWeeks: 2 }))).toBeNull();
    expect(streakText(card({ underWeeks: 3 }))).toBe("Under the range 3 of the last 4 weeks.");
  });

  it("words the action for a new row and for more sets", () => {
    expect(actionText(card({}))).toBe("Add 4 × Ring row to Pull");
    expect(actionText(card({ inRoutine: true }))).toBe("Add 4 sets to Ring row in Pull");
    expect(actionText(card({ inRoutine: true, n: 1 }))).toBe("Add 1 set to Ring row in Pull");
  });
});
```

- [ ] **Step 2: Run them and see them fail.** `npx jest src/workout/progress/__tests__/weekSuggestions.test.ts`. Expected: FAIL, because the module isn't found.

- [ ] **Step 3: Implement** `mobile/src/workout/progress/weekSuggestions.ts`:

```ts
import { isWarmup } from "../../db/seed/library";
import type { Pattern } from "../../db/types";
import { suggestedPatterns } from "../exerciseSuggestions";
import { PATTERN_LABEL } from "../labels";
import type { ProgressExercise, ProgressSet } from "./types";
import { adviceItems, rangeText, targetOf } from "./weeklyGuide";
import type { PatternRow } from "./weeklyVolume";

/** A routine Add can write to (not archived, not Rest, not a warm-up routine), with its rows. */
export type SuggestionRoutine = {
  id: number;
  title: string;
  color: string;
  /** Its latest finished workout's start, ISO; null if never trained */
  trainedAt: string | null;
  rows: { exerciseId: string; section: string; sets: number; groupId: string | null }[];
};

/** One short pattern of the week, and what to add for it (spec §2, §3). */
export type Suggestion = {
  pattern: string;
  /** The week's working sets */
  sets: number;
  /** Sets short of the range's minimum, rounded up */
  gap: number;
  /** The mean of the 4 weeks before */
  avg: number;
  /** How many of the 4 weeks before were also under the minimum */
  underWeeks: number;
  range: string;
  /** Sets to add: the gap, at most 4 */
  n: number;
  exercise: { id: string; name: string; lastDone: string | null } | null;
  routine: { id: number; title: string } | null;
  /** The exercise is already a plain row of the routine, so Add raises its sets */
  inRoutine: boolean;
};

export type WeekItem = { kind: "card"; card: Suggestion } | { kind: "line"; text: string };

const MAX_SETS = 4;

// Patterns that train the same thing, so a routine full of pull-ups is the place for rows
const FAMILY: Partial<Record<Pattern, string>> = {
  vertical_pull: "pull",
  horizontal_pull: "pull",
  straight_arm: "pull",
  vertical_push: "push",
  horizontal_push: "push",
  legs: "legs",
  core: "core",
  wrist_forearm: "wrist",
  mobility: "mobility",
};
const familyOf = (pattern: string | undefined) => (pattern ? FAMILY[pattern as Pattern] : undefined);

const num = (n: number) => (Number.isInteger(n) ? `${n}` : n.toFixed(1));
const label = (p: string) => PATTERN_LABEL[p as Pattern] ?? p;

/** The exercise of the pattern logged last (log results don't count), else the library's first. */
const pickExercise = (
  pattern: string,
  sets: ProgressSet[],
  exercises: Map<string, ProgressExercise>,
  seedOrder: ReadonlyMap<string, number>
): Suggestion["exercise"] => {
  let latest: ProgressSet | null = null;
  for (const s of sets) {
    if (s.source === "log") continue;
    const e = exercises.get(s.exerciseId);
    if (!e || e.archived || e.pattern !== pattern) continue;
    if (!latest || s.startedAt > latest.startedAt) latest = s;
  }
  if (latest) {
    const e = exercises.get(latest.exerciseId)!;
    return { id: e.id, name: e.name, lastDone: latest.startedAt };
  }
  const [first] = [...exercises.values()]
    .filter(e => !e.archived && e.pattern === pattern && seedOrder.has(e.id) && !isWarmup(e.id))
    .sort((a, b) => seedOrder.get(a.id)! - seedOrder.get(b.id)!);
  return first ? { id: first.id, name: first.name, lastDone: null } : null;
};

/** The routine with the most sets of the pattern's family, then a matching title, then the latest trained. */
const pickRoutine = (
  pattern: string,
  routines: SuggestionRoutine[],
  exercises: Map<string, ProgressExercise>
) => {
  const family = familyOf(pattern);
  const score = (r: SuggestionRoutine) =>
    r.rows
      .filter(x => x.section !== "warmup" && familyOf(exercises.get(x.exerciseId)?.pattern) === family)
      .reduce((n, x) => n + x.sets, 0);
  const named = (r: SuggestionRoutine) =>
    suggestedPatterns(r.title)?.includes(pattern as Pattern) ? 1 : 0;
  return (
    [...routines].sort(
      (a, b) =>
        score(b) - score(a) ||
        named(b) - named(a) ||
        (b.trainedAt ?? "").localeCompare(a.trainedAt ?? "") ||
        a.id - b.id
    )[0] ?? null
  );
};

/**
 * Last week's suggestion cards (spec §1-3): a card per pattern under its range, in weekAdvice's
 * order, with the over-range lines as text; at most 3 items. `picked` holds the routine the user
 * chose with "change", by pattern.
 */
export const weekSuggestions = ({
  rows,
  push,
  pull,
  sets,
  exercises,
  routines,
  seedOrder,
  picked,
}: {
  rows: PatternRow[];
  push: number;
  pull: number;
  sets: ProgressSet[];
  exercises: Map<string, ProgressExercise>;
  routines: SuggestionRoutine[];
  seedOrder: ReadonlyMap<string, number>;
  picked: ReadonlyMap<string, number>;
}): WeekItem[] =>
  adviceItems(rows, push, pull, true).map(item => {
    if (item.status === "over") return { kind: "line", text: item.text };
    const row = rows.find(r => r.pattern === item.pattern)!;
    const t = targetOf(item.pattern)!;
    const gap = Math.ceil(t.min - row.thisWeek);
    const exercise = pickExercise(item.pattern, sets, exercises, seedOrder);
    const chosen = routines.find(r => r.id === picked.get(item.pattern));
    const routine = chosen ?? pickRoutine(item.pattern, routines, exercises);
    const inRoutine =
      !!exercise &&
      !!routine &&
      routine.rows.some(x => x.exerciseId === exercise.id && x.section !== "warmup" && !x.groupId);
    return {
      kind: "card",
      card: {
        pattern: item.pattern,
        sets: row.thisWeek,
        gap,
        avg: row.avg,
        underWeeks: row.weeks.filter(w => w < t.min).length,
        range: rangeText(t),
        n: Math.min(gap, MAX_SETS),
        exercise,
        routine: routine && { id: routine.id, title: routine.title },
        inRoutine,
      },
    };
  });

export const whyText = (c: Suggestion) =>
  c.avg > 0
    ? `Your usual is ${num(c.avg)} a week (last 4 weeks) and the range is ${c.range}.`
    : `You had no ${label(c.pattern).toLowerCase()} sets in the 4 weeks before either. The range is ${c.range}.`;

export const streakText = (c: Suggestion) =>
  c.underWeeks >= 3 ? `Under the range ${c.underWeeks} of the last 4 weeks.` : null;

/** Only for a card with an exercise and a routine. */
export const actionText = (c: Suggestion) => {
  const ex = c.exercise?.name ?? "";
  const to = c.routine?.title ?? "";
  return c.inRoutine
    ? `Add ${c.n} ${c.n === 1 ? "set" : "sets"} to ${ex} in ${to}`
    : `Add ${c.n} × ${ex} to ${to}`;
};
```

- [ ] **Step 4: Run and see them pass.** `npx jest src/workout/progress/__tests__/weekSuggestions.test.ts`. Expected: PASS. If the `avg: 4.25` case fails because `toFixed(1)` gives "4.3" or "4.2" from float rounding, change the test value to `4.3` and expect "4.3". Don't change `num`; it matches weeklyGuide's.

- [ ] **Step 5:** `npx jest src/workout/__tests__/exerciseSuggestions.test.ts` still passes after the `SEED_ORDER` export. Skip this step if the test file doesn't exist.

---

### Task 3: Load the candidate routines into `useProgress`

**Files:**
- Create: `mobile/src/db/weekSuggestions.ts`
- Modify: `mobile/src/db/historyCache.ts`. Add `cachedSuggestionRoutines`.
- Modify: `mobile/src/hooks/useProgress.ts`. Load it, and put `routines` on `Raw`.
- Test: `mobile/src/db/__tests__/weekSuggestionsDb.test.ts`

- [ ] **Step 1: Write the failing test.** It uses the in-memory db, like `src/db/__tests__/createExerciseDb.test.ts`.

```ts
import { describe, expect, it, jest } from "@jest/globals";
import { db } from "../../../app/_layout";
import { loadSuggestionRoutines } from "../weekSuggestions";
import { presetsTable, templateItemsTable, workoutsTable } from "../schema";

jest.mock("../../../app/_layout", () => ({ db: require("../testing/memoryDb").memoryDb() }));
jest.mock("../../sync/upload", () => ({ markDataChanged: () => {} }));
jest.mock("expo-crypto", () => ({ randomUUID: () => require("crypto").randomUUID() }));

const preset = (id: number, title: string, archived = false) =>
  db.insert(presetsTable).values({ id, title, color: "#123456", archived }).run();
const item = (presetId: number, exerciseId: string, sets: number, extra = {}) =>
  db.insert(templateItemsTable)
    .values({ id: `${presetId}-${exerciseId}`, presetId, exerciseId, position: 0, section: "main", sets, ...extra })
    .run();

describe("loadSuggestionRoutines", () => {
  it("returns live routines with their rows and last training, without Rest, warm-ups or archived", async () => {
    preset(101, "Pull");
    preset(102, "Rest");
    preset(103, "Warm-up");
    preset(104, "Old", true);
    item(101, "ex-a", 3);
    item(101, "ex-b", 2, { section: "warmup", groupId: "g" });
    db.insert(workoutsTable)
      .values({ id: "w1", presetId: 101, status: "finished", startedAt: "2026-12-10T10:00:00Z" })
      .run();
    const got = await loadSuggestionRoutines();
    const pull = got.find(r => r.id === 101);
    expect(got.map(r => r.id)).not.toEqual(expect.arrayContaining([102]));
    expect(got.map(r => r.id)).not.toEqual(expect.arrayContaining([103]));
    expect(got.map(r => r.id)).not.toEqual(expect.arrayContaining([104]));
    expect(pull).toEqual({
      id: 101,
      title: "Pull",
      color: "#123456",
      trainedAt: "2026-12-10T10:00:00Z",
      rows: expect.arrayContaining([
        { exerciseId: "ex-a", section: "main", sets: 3, groupId: null },
        { exerciseId: "ex-b", section: "warmup", sets: 2, groupId: "g" },
      ]),
    });
  });
});
```

The memory db may already seed presets (a Rest preset, for example). That's why the test uses ids from 101 and checks membership, not exact lists. If an insert fails on a NOT NULL column, add that column's value; check `src/db/schema.ts`.

- [ ] **Step 2: Run it and see it fail.** `npx jest src/db/__tests__/weekSuggestionsDb.test.ts`. Expected: FAIL, because the module isn't found.

- [ ] **Step 3: Implement** `loadSuggestionRoutines` in `mobile/src/db/weekSuggestions.ts`:

```ts
import { and, eq, inArray, max } from "drizzle-orm";
import { db } from "../../app/_layout";
import { isRestPreset } from "../utils/presets";
import type { SuggestionRoutine } from "../workout/progress/weekSuggestions";
import { isWarmupName } from "../workout/warmupRoutine";
import { presetsTable, templateItemsTable, workoutsTable } from "./schema";

/** The routines a week suggestion can add to (spec 28 §3): not archived, not Rest, not a warm-up. */
export const loadSuggestionRoutines = async (): Promise<SuggestionRoutine[]> => {
  const presets = db
    .select()
    .from(presetsTable)
    .where(eq(presetsTable.archived, false))
    .all()
    .filter(p => !isRestPreset(p) && !isWarmupName(p.title));
  if (!presets.length) return [];
  const ids = presets.map(p => p.id);
  const rows = db
    .select({
      presetId: templateItemsTable.presetId,
      exerciseId: templateItemsTable.exerciseId,
      section: templateItemsTable.section,
      sets: templateItemsTable.sets,
      groupId: templateItemsTable.groupId,
    })
    .from(templateItemsTable)
    .where(inArray(templateItemsTable.presetId, ids))
    .all();
  // Same query as loadRoutineSetups' trained map, for every candidate
  const trained = new Map(
    db
      .select({ presetId: workoutsTable.presetId, at: max(workoutsTable.startedAt) })
      .from(workoutsTable)
      .where(and(eq(workoutsTable.status, "finished"), inArray(workoutsTable.presetId, ids)))
      .groupBy(workoutsTable.presetId)
      .all()
      .map(r => [r.presetId, r.at])
  );
  return presets.map(p => ({
    id: p.id,
    title: p.title,
    color: p.color,
    trainedAt: trained.get(p.id) ?? null,
    rows: rows.filter(r => r.presetId === p.id).map(({ presetId: _, ...r }) => r),
  }));
};
```

- [ ] **Step 4: Run and see it pass.** `npx jest src/db/__tests__/weekSuggestionsDb.test.ts`.

- [ ] **Step 5: Cache it and load it.**
  - In `src/db/historyCache.ts`: import `loadSuggestionRoutines` and add `export const cachedSuggestionRoutines = cachedUntilChange(loadSuggestionRoutines);`.
  - In `src/hooks/useProgress.ts`:
    - add `cachedSuggestionRoutines()` as the last entry of the `Promise.all` list;
    - add `routines` to the destructuring;
    - add `/** Routines a Last week suggestion can add to */ routines: SuggestionRoutine[];` to `Raw`;
    - pass `routines` into `setRaw`.
  - The every-result-identical check keeps working, because the cached loader returns the same object until data changes.

- [ ] **Step 6:** `npx tsc --noEmit`. Expected: clean.

---

### Task 4: Add and undo the suggested sets

**Files:**
- Modify: `mobile/src/db/weekSuggestions.ts`
- Test: `mobile/src/db/__tests__/weekSuggestionsDb.test.ts`

- [ ] **Step 1: Write the failing tests.** Append them to the db test file. Add `addSuggestedSets` and `undoSuggestedSets` to the import, and import `createExercise` and `type ExerciseInput` from `../exercises`. Also import `eq` from `drizzle-orm`.

```ts
// Typed, not `as const`: a readonly [] doesn't fit ExerciseInput's arrays and tsc stops (TS4104)
const input: ExerciseInput = {
  name: "Ring row zz", kind: "reps", perSide: false, loadStyle: "bodyweight", pattern: "horizontal_pull",
  areas: [], muscles: { primary: [], secondary: [] }, gluteParts: [], equipment: null, level: null,
};
const rowsOf = (presetId: number) =>
  db.select().from(templateItemsTable).where(eq(templateItemsTable.presetId, presetId)).all();

describe("addSuggestedSets", () => {
  it("adds a main row at the end with the start setup and n sets, and undo takes it out", async () => {
    const ex = await createExercise({ ...input });
    preset(201, "Pull");
    item(201, "other", 3); // position 0, main
    const undo = await addSuggestedSets(201, ex.id, 4);
    const added = rowsOf(201).find(r => r.exerciseId === ex.id)!;
    expect(added).toMatchObject({ section: "main", position: 1, sets: 4, supersetGroup: null, note: null, timed: false });
    // No history and no other routine: startSetup's 8-12 default
    expect([added.targetMin, added.targetMax]).toEqual([8, 12]);
    expect(undo).toEqual({ kind: "added", id: added.id });
    undoSuggestedSets(undo);
    expect(rowsOf(201).some(r => r.exerciseId === ex.id)).toBe(false);
  });

  it("raises the sets of a plain row, and undo puts the old count back", async () => {
    const ex = await createExercise({ ...input });
    preset(202, "Pull");
    item(202, ex.id, 3);
    const undo = await addSuggestedSets(202, ex.id, 2);
    expect(rowsOf(202)).toHaveLength(1);
    expect(rowsOf(202)[0].sets).toBe(5);
    undoSuggestedSets(undo);
    expect(rowsOf(202)[0].sets).toBe(3);
  });

  it("adds a new row when the exercise is only in a group or the warm-up", async () => {
    const ex = await createExercise({ ...input });
    preset(203, "Pull");
    db.insert(templateItemsTable)
      .values({ id: "g-row", presetId: 203, exerciseId: ex.id, position: 0, section: "main", sets: 3, groupId: "g1" })
      .run();
    db.insert(templateItemsTable)
      .values({ id: "w-row", presetId: 203, exerciseId: ex.id, position: 0, section: "warmup", sets: 1 })
      .run();
    await addSuggestedSets(203, ex.id, 2);
    const rows = rowsOf(203);
    expect(rows.find(r => r.id === "g-row")?.sets).toBe(3);
    expect(rows.find(r => r.id === "w-row")?.sets).toBe(1);
    expect(rows.filter(r => r.exerciseId === ex.id && !r.groupId && r.section === "main")).toHaveLength(1);
  });
});
```

If the memory db lacks what `lastEntry` needs and the first test throws, read `src/db/workoutSession.ts` `loadHistory` and mock only what's missing. Do not mock `lastEntry` itself. Check `startSetup`'s fallback in `src/workout/addSetup.ts` for the default target. If it isn't 8-12, use what the code says.

- [ ] **Step 2: Run them and see them fail.** `npx jest src/db/__tests__/weekSuggestionsDb.test.ts`. Expected: FAIL, because `addSuggestedSets` is not exported.

- [ ] **Step 3: Implement.** Append this to `mobile/src/db/weekSuggestions.ts`, and extend the imports:

```ts
/** What Undo needs: the row Add made, or the row it raised with its old set count. */
export type SuggestedUndo = { kind: "added"; id: string } | { kind: "bumped"; id: string; sets: number };

/**
 * A week suggestion's Add (spec 28 §4): more sets on the exercise's plain row in the routine, else a
 * new row at the end of Main set up like the routine page's add, with `n` sets. Group rows are
 * synced copies (db/exerciseGroups) whose sets a group edit rewrites, so they're never raised.
 */
export const addSuggestedSets = async (
  presetId: number,
  exerciseId: string,
  n: number
): Promise<SuggestedUndo> => {
  const items = await loadTemplate(presetId);
  const plain = items.find(i => i.exerciseId === exerciseId && i.section !== "warmup" && !i.groupId);
  if (plain) {
    db.update(templateItemsTable)
      .set({ sets: plain.sets + n })
      .where(eq(templateItemsTable.id, plain.id))
      .run();
    markDataChanged();
    return { kind: "bumped", id: plain.id, sets: plain.sets };
  }
  const exercise = db
    .select({ kind: exercisesTable.kind })
    .from(exercisesTable)
    .where(eq(exercisesTable.id, exerciseId))
    .get();
  // A Warm-up row's setup (1 set, no target, no rest) would make a poor Main row
  const routines = loadRoutineSetups(exerciseId).filter(r => r.section !== "warmup");
  const last = await lastEntry(exerciseId, presetId);
  const setup = startSetup({
    kind: (exercise?.kind ?? "reps") as ExerciseKind,
    presetId,
    section: "main",
    routines,
    last,
  });
  const [id] = insertTemplateItems([
    {
      presetId,
      exerciseId,
      section: "main",
      position: nextPosition(items, "main"),
      supersetGroup: null,
      note: null,
      timed: false,
      ...setup,
      sets: n,
    },
  ]);
  return { kind: "added", id };
};

export const undoSuggestedSets = (undo: SuggestedUndo) => {
  if (undo.kind === "added") return removeTemplateItems([undo.id]);
  db.update(templateItemsTable)
    .set({ sets: undo.sets })
    .where(eq(templateItemsTable.id, undo.id))
    .run();
  markDataChanged();
};
```

Imports to add:
- `exercisesTable` from `./schema`;
- `insertTemplateItems`, `loadRoutineSetups`, `loadTemplate` and `removeTemplateItems` from `./templates`;
- `lastEntry` from `./workoutSession`;
- `markDataChanged` from `../sync/upload`;
- `startSetup` from `../workout/addSetup`;
- `nextPosition` from `../workout/templateLayout`;
- `type ExerciseKind` from `./types`.

If `TemplateItemInput` asks for more fields, `tsc` names them. Fill them the way `app/presets/[id].tsx`'s add flow does (around lines 444-458).

- [ ] **Step 4: Run and see them pass.** `npx jest src/db/__tests__/weekSuggestionsDb.test.ts`. Then `npx tsc --noEmit`.

---

### Task 5: Cards in `WeekVolumeCard`

Invoke the `design-library` skill first, because the hook requires it.

**Files:**
- Create: `mobile/src/components/progress/ExerciseThumb.tsx`
- Create: `mobile/src/components/progress/SuggestionCard.tsx`
- Modify: `mobile/src/components/progress/WeekVolumeCard.tsx`

There is no RNTL, so there are no component tests. The logic is covered by Task 2. Check this task with `tsc` and on the phone (Task 6).

- [ ] **Step 1: `ExerciseThumb.tsx`.** A 28px square thumbnail with no photo credits (spec §2):

```tsx
import React, { useMemo } from "react";
import { Image, StyleSheet, View } from "react-native";
import { exerciseImageUri } from "../../db/exerciseImages";
import { useLibraryPhotos } from "../../db/libraryPhotos";
import type { Pattern, SelectExercise } from "../../db/types";
import { PATTERN_COLOR } from "../../workout/labels";
import { P } from "../P";

/**
 * A small square of the exercise: the user's photo, else the library's first photo, else its
 * pattern colour with its first letter. Unlike Picture it has no credit: too small to read, and the
 * exercise's own page shows it.
 */
export const ExerciseThumb = ({
  exercise,
  size = 28,
}: {
  exercise: Pick<SelectExercise, "id" | "name" | "pattern" | "image">;
  size?: number;
}) => {
  const own = useMemo(() => exerciseImageUri(exercise), [exercise.image]);
  const photos = useLibraryPhotos(exercise.id);
  const uri = own ?? photos?.uris[0] ?? null;
  const color = PATTERN_COLOR[exercise.pattern as Pattern] ?? "#3a3a39";
  const letter = Math.round(size * 0.5);
  return (
    <View
      className="items-center justify-center overflow-hidden rounded-md"
      style={{ width: size, height: size, backgroundColor: `${color}99` }}
    >
      {uri ? (
        <Image source={{ uri }} resizeMode="cover" style={StyleSheet.absoluteFill} accessibilityIgnoresInvertColors />
      ) : (
        <P
          fontFamily="Rubik-Bold"
          importantForAccessibility="no"
          style={{ color: "#fff", opacity: 0.6, fontSize: letter, lineHeight: letter, includeFontPadding: false }}
        >
          {exercise.name.charAt(0).toUpperCase() || "?"}
        </P>
      )}
    </View>
  );
};
```

Check that `useLibraryPhotos` returns an object with `uris` (`src/db/libraryPhotos.ts:43`; `Picture` reads `photos.uris`). `ProgressExercise` has no `image` typed as `SelectExercise["image"]`; pass `{ id, name, pattern, image: e.image ?? null }`.

- [ ] **Step 2: `SuggestionCard.tsx`.** It follows the layout in spec §2:

```tsx
import { format } from "date-fns";
import React from "react";
import { Pressable, View } from "react-native";
import type { Pattern } from "../../db/types";
import { PATTERN_LABEL } from "../../workout/labels";
import type { ProgressExercise } from "../../workout/progress/types";
import { actionText, streakText, whyText, type Suggestion } from "../../workout/progress/weekSuggestions";
import { P } from "../P";
import { Icon } from "../ui/Icon";
import { RealButton } from "../ui/RealButton";
import { ExerciseThumb } from "./ExerciseThumb";

const num = (n: number) => (Number.isInteger(n) ? `${n}` : n.toFixed(1));

/** One short pattern of last week: why it's short, and an Add of a named exercise to a routine. */
export const SuggestionCard = ({
  card,
  exercise,
  added,
  onAdd,
  onChange,
}: {
  card: Suggestion;
  exercise: ProgressExercise | undefined;
  added: boolean;
  onAdd: () => void;
  onChange: () => void;
}) => {
  const streak = streakText(card);
  const name = PATTERN_LABEL[card.pattern as Pattern] ?? card.pattern;
  return (
    <View className="rounded-xl bg-[#232322] p-2.5">
      <View className="flex-row justify-between">
        <P className="text-[14px] text-[#f2f2f7]" fontFamily="Rubik-Medium">
          {name} · {num(card.sets)} {card.sets === 1 ? "set" : "sets"}
        </P>
        <P className="text-[14px] text-[#FF9F0A]" fontFamily="Rubik-Medium">−{card.gap}</P>
      </View>
      <P className="text-[12px] text-[#a1a1a6] mt-0.5">{whyText(card)}</P>
      {streak && <P className="text-[12px] text-[#a1a1a6]">{streak}</P>}
      {card.exercise && card.routine && (
        <View className="flex-row items-center gap-2 mt-2 rounded-lg bg-[#2f2f2e] p-2">
          {exercise && (
            <ExerciseThumb exercise={{ id: exercise.id, name: exercise.name, pattern: exercise.pattern, image: exercise.image ?? null }} />
          )}
          <View className="flex-1">
            <P className="text-[13px] text-[#f2f2f7]" fontFamily="Rubik-Medium">{actionText(card)}</P>
            <View className="flex-row items-center">
              {card.exercise.lastDone && (
                <P className="text-[12px] text-[#8e8e93]">
                  you did it {format(new Date(card.exercise.lastDone), "d MMM")} ·{" "}
                </P>
              )}
              <Pressable onPress={onChange} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Change routine for ${name}`}>
                <P className="text-[12px] text-[#64D2FF]">change</P>
              </Pressable>
            </View>
          </View>
          {added ? (
            <View className="flex-row items-center gap-1">
              <Icon name="check" size={14} color="#30D158" />
              <P className="text-[13px] text-[#30D158]">Added</P>
            </View>
          ) : (
            <RealButton title="Add" size="pillSm" onPress={onAdd} accessibilityLabel={actionText(card)} />
          )}
        </View>
      )}
    </View>
  );
};
```

Check that the icon name `check` exists in `src/components/ui/Icon.tsx`. If it doesn't, use the name the app uses for a tick; grep `name="check`. If the `pillSm` size looks wrong for the row, try `pill`.

- [ ] **Step 3: Wire up `WeekVolumeCard`.**
  - **New props:**
    - `routines: SuggestionRoutine[]`;
    - `onAdd: (card: Suggestion, onUndone: () => void) => void`. It writes, shows the toast, and calls `onUndone` when the user taps Undo.
  - **State.** Every new `useState` goes next to the existing `offset` state, **above** the early `if (!first) return null`, so the hook order never changes.
    - `const [picked, setPicked] = useState<Map<string, number>>(new Map())`. Add `const page = (to: number) => { setOffset(to); setPicked(new Map()); };`, and use `page(offset - 1)` and `page(offset + 1)` in the arrow handlers in place of `setOffset`.
    - `const [added, setAdded] = useState<Set<string>>(new Set())`. The key is `${pattern}:${routineId}`, and it is never reset by paging.
    - `const [changing, setChanging] = useState<string | null>(null)`, the pattern whose routine is being changed.
  - **Cards on Last week only:**
    ```ts
    const items =
      offset === -1
        ? weekSuggestions({
            rows: withTargets(week.rows), push, pull, sets, exercises, routines,
            seedOrder: SEED_ORDER, picked,
          })
        : null;
    ```
    When `items` is set, render it in place of the `advice` block: same divider, `mt-3 pt-3 border-t`, `gap-2`. Each `card` item becomes a `SuggestionCard`, and each `line` item becomes the existing orange-dot line. Use `exercise={exercises.get(card.exercise?.id ?? "")}` and `added={!!card.routine && added.has(`${card.pattern}:${card.routine.id}`)}`. `onAdd` adds the key to `added`, then calls `props.onAdd(card, () => remove the key)`. `onChange` calls `setChanging(card.pattern)`.
  - **This week hint:** when `offset === 0 && oldest <= -1`, render this under the advice block, or in its place when there's no advice:
    `<Pressable onPress={() => page(-1)}><P className="text-[12px] text-[#8e8e93] mt-2">Suggestions for next week are on Last week</P></Pressable>`
  - **Routine sheet:** `<Sheet visible={changing !== null} onClose={() => setChanging(null)}>`, with the title "Add to which routine?" and one `Pressable` row per routine: a 10px colour dot and the title. A tap sets `picked` for `changing` and closes the sheet. Read `src/components/ui/Sheet.tsx`'s props, and copy a simple list sheet already in the app for padding and fonts. `AskSheet.tsx` or a picker in `app/presets/[id].tsx` are good models.
  - **Early return:** the card now has to render on Last week even when that week had no sets. The early `return null` only bails when there is no set ever, which stays as it is. The chart part keeps `rows` (empty for an empty week) and its "No sets that week" text. Only the cards use `withTargets(week.rows)`.
  - If the file grows past ~300 lines, move the routine sheet into `RoutinePickSheet.tsx` in the same folder.

- [ ] **Step 4:** `npx tsc --noEmit`. It fails in `app/(tabs)/progress.tsx` on the missing props; Task 6 fixes that. Everything else must be clean.

---

### Task 6: The toast in the Progress screen, then a full check

Invoke the `design-library` skill first.

**Files:**
- Modify: `mobile/app/(tabs)/progress.tsx`
- Modify: `docs/superpowers/specs/2026-12-02-roadmap.md` (row 28 status, at the end)

- [ ] **Step 1: Toast state and the add handler.** Model this on `withUndo` in `app/presets/[id].tsx` (around lines 634-659) and its `<WorkoutToast>` (around line 711):

```tsx
const [toast, setToast] = useState<Toast | null>(null);
const toastId = useRef(0);
// Stable, so the memoised cards below don't rebuild when a toast shows
const addSuggestion = useCallback(async (card: Suggestion, onUndone: () => void) => {
  if (!card.exercise || !card.routine) return;
  const undo = await addSuggestedSets(card.routine.id, card.exercise.id, card.n);
  const id = toastId.current++;
  setToast({
    id,
    title: `Added ${card.n} × ${card.exercise.name}`,
    detail: `to ${card.routine.title}`,
    ms: UNDO_MS,
    action: {
      label: "Undo",
      onPress: () => {
        undoSuggestedSets(undo);
        onUndone();
        setToast({ id: toastId.current++, title: "Undone", detail: "Back as it was" });
      },
    },
  });
}, []);
```

New imports in `progress.tsx`:
- `WorkoutToast`, `UNDO_MS` and `type Toast` from `../../src/components/workout/WorkoutToast`;
- `addSuggestedSets` and `undoSuggestedSets` from `../../src/db/weekSuggestions`;
- `type Suggestion` from `../../src/workout/progress/weekSuggestions`.

Wrap the `await addSuggestedSets(...)` in `try/catch`. If it throws, catch the error, call `onUndone()` so the button comes back, and show `setToast({ id, title: "Couldn't add", detail: "Try again" })`.

- [ ] **Step 2: Pass the props and render the toast.**
  - Give `<WeekVolumeCard>` `routines={data.routines}` and `onAdd={addSuggestion}`.
  - Add `addSuggestion` to the `below` memo's dependency list. It is stable, so that changes nothing at runtime.
  - Render the toast as the last child of `SafeAreaView`, outside the `ScrollView`:
    `{toast && <WorkoutToast key={toast.id} toast={toast} onDone={() => setToast(t => (t?.id === toast.id ? null : t))} />}`
  - Look at how other screens pass `bottom` to `WorkoutToast`, and decide whether it should drop in from the top (the default) or sit above the tab bar. Pick the default unless it covers the header badly.

- [ ] **Step 3: Full check.**
  - `npx tsc --noEmit`: clean.
  - `npx jest`: everything passes.
  - `npx prettier --write` on every created or modified file.

- [ ] **Step 4: Roadmap.** Leave row 28 as `In progress`. The controller marks it Done after the phone check.

---

## After all tasks (controller)

1. One final review agent over the whole diff against the spec. No per-task reviews; the user prefers one review at the end.
2. A phone check over adb:
   - Before **every** tap, check that `topResumedActivity` is `com.tomimarkus991.impulse.dev`.
   - Restart Metro first; the earlier run stopped.
   - Never tap the floating workout bubble.
   - Check: page to Last week, see the cards, Add, open the routine and see the row, Undo, change the routine, and the This-week hint.
3. Report to the user. Commit only when asked, through the `commit` skill.
