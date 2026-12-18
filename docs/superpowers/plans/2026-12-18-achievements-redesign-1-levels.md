# Achievements redesign 1: Levels and catalogue — Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers-extended-cc:subagent-driven-development (if subagents available) or superpowers-extended-cc:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the 10 badge tiers with the 5 exercise levels, fix the library's exercise levels,
and rebuild the catalogue so every skill-ladder step is a badge, as in
`docs/superpowers/specs/2026-12-18-achievements-redesign-design.md` (sections 1, 2, 5, 6, 7).

**Architecture:** A new `src/achievements/levels.ts` owns the level helpers (names, rank, mapping
from old stored tiers). `Badge.tier` becomes `Badge.level`. The old card keeps rendering through a
`LEVEL_LOOK` map from level to an old visual tier in `tiers.ts`; plan 2 replaces the card and
deletes that. The catalogue builds one skill badge per ladder exercise, grouped per ladder.

**Tech Stack:** Expo / React Native, TypeScript, Jest (`npx jest`, run from `mobile/`).

**Conventions:** Run every command from `mobile/`. Typecheck: `npx tsc --noEmit -p .`. Format:
`npx prettier --write <files>`. Commits go through the `commit` skill: subject
`type(scope): Capitalised subject of 3+ words`, last body line `Changelog: <Kind>`, no
Co-authored-by. Stage files by name.

---

### Task P: Park the prototype on its own branch

The materials prototype (`src/components/badges/prototype/`, plus the hunks marked `PROTOTYPE` in
`app/achievements/[id].tsx`) is uncommitted on `main`. Tasks 2 and 4 edit `[id].tsx`, so park it
first. It stays out of `main`, as the prototype rule says.

- [ ] `git switch -c prototype/badge-materials`, then `git add src/components/badges/prototype app/achievements/[id].tsx`.
  Commit: `chore(prototype): Park the badge materials prototype`, with the body "Throwaway: 12 shader
  materials, the feat mark, the level plate and the edge light, switched with ?variant=A–L on the
  badge page. Settled in docs/superpowers/specs/2026-12-18-achievements-redesign-design.md." and
  `Changelog: Chore`.
- [ ] `git switch main`. Check that `git status --short` lists neither the prototype folder nor
  `[id].tsx`, and that `npx tsc --noEmit -p .` passes.

---

## File structure

| File | Change |
|---|---|
| `src/db/seed/exercises.json` | 291 level fixes |
| `src/db/seed/__tests__/levels.test.ts` | New: no null levels, ladders non-decreasing |
| `src/achievements/levels.ts` | New: `LEVELS`, `Level`, `LEVEL_NAME`, `levelRank`, `levelOf`, `levelFromStored`, `ordinal` |
| `src/achievements/__tests__/levels.test.ts` | New |
| `src/achievements/tiers.ts` | Drop `TIER_NAME`, `tierOfLevel`; add `LEVEL_LOOK` |
| `src/achievements/types.ts` | `Badge.tier` → `Badge.level`; add `Badge.ladder` |
| `src/achievements/catalogue.ts` | Level tables; skill badges for every ladder step |
| `src/achievements/goals.ts` | `goalTier` → `goalLevel`; stored tier read via `levelFromStored` |
| `src/achievements/grid.ts` | `byTier` → `byLevel`; `levelOrdinal` |
| `src/achievements/evaluate.ts` | A locked step's progress comes from the steps below it |
| `src/components/badges/BadgeCard.tsx` | Draw `LEVEL_LOOK[badge.level]` |
| `src/components/achievements/UnlockedSection.tsx`, `GoalSheet.tsx` | Level names, `byLevel`, `goalLevel` |
| `app/achievements/[id].tsx` | Level name, step line, "Your 3rd Advanced badge", ladder list for steps |
| Tests in `src/achievements/__tests__/` | Updated to levels |

---

### Task 0: Fix the library levels

**Files:**
- Modify: `src/db/seed/exercises.json`
- Create: `src/db/seed/__tests__/levels.test.ts`
- Read: `../docs/superpowers/specs/2026-12-18-achievements-level-changes.json` (array of `{id, name, from, to, reason}`)

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "@jest/globals";
import library from "../exercises.json";

type Row = { id: string; name: string; level: string | null; progressions?: { of: string; step: number }[] | null };
const rows = library as Row[];
const ORDER = ["beginner", "intermediate", "advanced", "expert", "elite"];
const rank = (id: string) => ORDER.indexOf(rows.find(r => r.id === id)!.level!);

describe("library levels", () => {
  it("gives every exercise a level", () => {
    expect(rows.filter(r => !ORDER.includes(r.level ?? "")).map(r => r.name)).toEqual([]);
  });
  it("never gets easier along a ladder, and no step is above its goal", () => {
    const ladders = new Map<string, { step: number; id: string }[]>();
    for (const r of rows)
      for (const p of r.progressions ?? [])
        ladders.set(p.of, [...(ladders.get(p.of) ?? []), { step: p.step, id: r.id }]);
    const bad: string[] = [];
    for (const [goal, steps] of ladders) {
      const ids = [...steps.sort((a, b) => a.step - b.step).map(s => s.id), goal];
      ids.slice(1).forEach((id, i) => {
        if (rank(ids[i]) > rank(id)) bad.push(`${rows.find(r => r.id === goal)!.name}: ${ids[i]} > ${id}`);
      });
    }
    expect(bad).toEqual([]);
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `npx jest src/db/seed/__tests__/levels.test.ts`
Expected: FAIL, the first test lists the 67 exercises with no level.

- [ ] **Step 3: Apply the changes**

Write a one-off script in the session scratchpad (not the repo) and run it:

```python
import json
path = "src/db/seed/exercises.json"
rows = json.load(open(path))
changes = {c["id"]: c for c in json.load(open("../docs/superpowers/specs/2026-12-18-achievements-level-changes.json"))}
for r in rows:
    c = changes.get(r["id"])
    if c:
        assert r["level"] == c["from"], (r["name"], r["level"], c["from"])
        r["level"] = c["to"]
json.dump(rows, open(path, "w"), ensure_ascii=False, indent=2)
open(path, "a").write("\n")
print(len(changes))
```

Then check that only `level` lines changed: `git diff --stat src/db/seed/exercises.json` shows about
291 changed lines, and `git diff src/db/seed/exercises.json | grep '^[-+] ' | grep -v '"level"'`
prints nothing. If the formatting differs (indent, key order), match the file's existing format
instead of rewriting it.

- [ ] **Step 4: Run the test again**

Run: `npx jest src/db/seed/__tests__/levels.test.ts`
Expected: PASS.

- [ ] **Step 5: Run the whole suite**

Run: `npx jest`
Expected: PASS. A test that asserted an old level (e.g. a filter test) is updated to the new level, not reverted.

- [ ] **Step 6: Commit**

`fix(library): Correct exercise difficulty levels` — body: 291 levels reviewed against one rubric;
no exercise without a level; ladders never get easier toward their goal. `Changelog: Fix`

---

### Task 1: Level helpers

**Files:**
- Create: `src/achievements/levels.ts`
- Test: `src/achievements/__tests__/levels.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "@jest/globals";
import { LEVEL_NAME, levelFromStored, levelOf, levelRank, ordinal } from "../levels";

describe("levels", () => {
  it("ranks and names the five levels", () => {
    expect(levelRank("beginner")).toBe(0);
    expect(levelRank("elite")).toBe(4);
    expect(LEVEL_NAME.expert).toBe("Expert");
  });
  it("treats a missing or unknown exercise level as Beginner", () => {
    expect(levelOf(null)).toBe("beginner");
    expect(levelOf("mythic")).toBe("beginner");
    expect(levelOf("advanced")).toBe("advanced");
  });
  it.each([
    ["chalk", "beginner"], ["grip", "beginner"], ["iron", "intermediate"], ["holo", "intermediate"],
    ["steel", "advanced"], ["foil", "advanced"], ["mural", "expert"], ["living_mural", "expert"],
    ["gold", "expert"], ["prism", "elite"], ["expert", "expert"], ["mythic", "intermediate"],
  ])("reads a stored %s as %s", (stored, level) => {
    expect(levelFromStored(stored)).toBe(level);
  });
  it("writes ordinals", () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23].map(ordinal)).toEqual(
      ["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd", "23rd"]
    );
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `npx jest src/achievements/__tests__/levels.test.ts` — Expected: FAIL, module not found.

- [ ] **Step 3: Implement**

```ts
import { LEVELS, type Level } from "../workout/exerciseFilter";

export { LEVELS, type Level };

/** Spec 1: the badge levels are the exercise filter's levels. */
export const LEVEL_NAME: Record<Level, string> = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
  expert: "Expert",
  elite: "Elite",
};

export const levelRank = (level: Level) => LEVELS.indexOf(level);

const isLevel = (s: string | null | undefined): s is Level =>
  (LEVELS as readonly (string | null | undefined)[]).includes(s);

/** An exercise's level; one with none counts as Beginner (spec 2.1). */
export const levelOf = (level: string | null | undefined): Level =>
  isLevel(level) ? level : "beginner";

/** The 10 old tiers that goals and backups may still hold (spec 6). */
const OLD_TIER: Record<string, Level> = {
  chalk: "beginner",
  grip: "beginner",
  iron: "intermediate",
  holo: "intermediate",
  steel: "advanced",
  foil: "advanced",
  mural: "expert",
  living_mural: "expert",
  gold: "expert",
  prism: "elite",
};

/** A goal's stored `tier` column: a level, an old tier, or anything else (Intermediate). */
export const levelFromStored = (stored: string): Level =>
  isLevel(stored) ? stored : (OLD_TIER[stored] ?? "intermediate");

/** 1 → "1st", 12 → "12th", 22 → "22nd". */
export const ordinal = (n: number) => {
  const teen = n % 100 >= 11 && n % 100 <= 13;
  const suffix = teen ? "th" : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th";
  return `${n}${suffix}`;
};
```

- [ ] **Step 4: Run the test** — Expected: PASS.

- [ ] **Step 5: Commit** — `feat(achievements): Add badge level helpers`, `Changelog: Feature`.

---

### Task 2: Badges carry a level instead of a tier

One atomic change, since the type is used everywhere. The old card keeps its look through
`LEVEL_LOOK`.

**Files:**
- Modify: `src/achievements/types.ts:2,46`, `src/achievements/tiers.ts:16-27,45-55`,
  `src/achievements/catalogue.ts`, `src/achievements/goals.ts:6,109-120,173,189`,
  `src/achievements/grid.ts:1,53-55`, `src/components/badges/BadgeCard.tsx:57,101`,
  `src/components/achievements/UnlockedSection.tsx:12-14,42,107,116,137`,
  `src/components/achievements/GoalSheet.tsx:12,197`, `app/achievements/[id].tsx:7,91`
- Test: `src/achievements/__tests__/{catalogue,goals,grid,context,evaluate}.test.ts`

- [ ] **Step 1: Update the tests first**

- `catalogue.test.ts`:
  - The skill test expects `level: "elite"` for a goal with `level: "elite"` (no `tier`).
  - The counts test expects workouts
    `["beginner","beginner","intermediate","advanced","expert","elite"]`, no-gap
    `["beginner","intermediate","advanced","expert","elite"]`, Balanced month `intermediate`,
    Honest effort `beginner`, Deload taken `beginner`, Came back steady `intermediate`.
  - Add one test for the strength steps. Build the catalogue from all of `LIB`'s exercises
    (`buildCatalogue(Object.values(LIB).map(id => ex({ id, name: id })))`). For each track, expect
    `all.filter(b => b.group === "<track>").map(b => b.level)` to equal the levels in the table
    below (B/I/A/X/E = beginner, intermediate, advanced, expert, elite):

| Track | Levels in step order |
|---|---|
| `pull-up-kg` | I I A X E E |
| `dip-kg` | I I I A X E |
| `pull-up-reps` | I I A X E |
| `push-up-reps` | I I A A |
| `dip-reps` | I A X |
| `l-sit-hold` | A A X E |
| `handstand-hold` | A X E |
| `pistol-reps` | A A X |

- `goals.test.ts`:
  - Rename `goalTier` to `goalLevel`. Targets 110/125/150/151 over a best of 100 give
    beginner/intermediate/advanced/expert.
  - No best gives `expert`, and `no_band` gives `advanced`.
  - The goal row with `tier: "mythic"` gives `level: "intermediate"`. Add rows with `tier: "gold"`
    (expert) and `tier: "advanced"` (advanced).
- `grid.test.ts`, `context.test.ts`: change the badge fixture `tier: …` to `level: …` (`grip` →
  `beginner`, `iron` → `intermediate`). Leave `evaluate.test.ts:282,363` and
  `goals.test.ts:164` alone: those are goal DB rows (`SelectGoal`), and their column stays `tier`.
- `goals.test.ts:177`: the expected badge has `level: "intermediate"` instead of `tier: "iron"`.
- Add a test to `catalogue.test.ts` (spec 2.2) for each track in `TRACKS`. Every step's level must
  rank at or above the library level of `t.exerciseId`. Read the library level from
  `src/db/seed/exercises.json` by id, and run it after Task 0's level fixes.
- `evaluate.test.ts:74`: the Front lever fixture is `level: "expert"`, so expect `s.badge.level`
  to be `"expert"`. Check the fixture's level first and use the matching value.

- [ ] **Step 2: Run them to see them fail**

Run: `npx jest src/achievements` — Expected: FAIL (type errors and wrong values).

- [ ] **Step 3: Implement**

`types.ts`: replace `import type { Tier } from "./tiers";` with
`import type { Level } from "./levels";` and the `tier: Tier;` field with:

```ts
  /** Spec 1: Beginner … Elite */
  level: Level;
```

`tiers.ts`: delete `TIER_NAME`, `LEVEL_TIER` and `tierOfLevel`. Add, after `tierRank`:

```ts
/** Until the new card (plan 2): the old look each level is drawn with. */
export const LEVEL_LOOK: Record<Level, Tier> = {
  beginner: "chalk",
  intermediate: "iron",
  advanced: "steel",
  expert: "gold",
  elite: "prism",
};
```

(import `type Level` from `./levels`).

`catalogue.ts`:
- `Track.steps` becomes `[number, Level][]`, and the track steps use the table above.
- `WORKOUTS`: `[10,"beginner"],[25,"beginner"],[50,"intermediate"],[100,"advanced"],[250,"expert"],[500,"elite"]`.
- `NO_GAP`: `[4,"beginner"],[8,"intermediate"],[12,"advanced"],[26,"expert"],[52,"elite"]`.
- Smart badges: Balanced month `intermediate`, Honest effort `beginner`, Deload taken
  `beginner`, Came back steady `intermediate`.
- Skill badges: `level: levelOf(exerciseInfo(e).level)` (Task 3 rewrites this function).
- Rename every `tier` key to `level`.

`goals.ts`:

```ts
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
```

In `goalBadges`: delete `isTier`, and use `level: levelFromStored(goal.tier)`. The DB column stays
`tier` (spec 6).

`grid.ts`:

```ts
/** Highest level first. */
export const byLevel = (states: BadgeState[]) =>
  [...states].sort((a, b) => levelRank(b.badge.level) - levelRank(a.badge.level));
```

`BadgeCard.tsx:57` and `:101`: `visualTier(LEVEL_LOOK[badge.level], …)`.

`UnlockedSection.tsx`:
- `byTier` becomes `byLevel`.
- The flip condition becomes `levelRank(top.badge.level) >= levelRank("advanced")`.
- `TIER_NAME[x.badge.tier]` becomes `LEVEL_NAME[x.badge.level]`.

`GoalSheet.tsx:197`: `tier: goalLevel(spec, best)`. The column is still called `tier`, and it now
stores a level.

`app/achievements/[id].tsx:91`: `LEVEL_NAME[badge.level]`.

- [ ] **Step 4: Typecheck and test**

Run: `npx tsc --noEmit -p . && npx jest` — Expected: both pass. `grep -rn "TIER_NAME\|tierOfLevel\|badge\.tier\|goalTier\|byTier" src app` prints nothing.

- [ ] **Step 5: Commit** — `refactor(achievements): Give badges five levels instead of tiers`, body: levels named like the exercise filter; old tiers stored on goals map to levels on read; the current card draws each level with an old tier's look until the new card lands. `Changelog: Refactor`

---

### Task 3: A badge for every ladder step

**Files:**
- Modify: `src/achievements/types.ts` (add `ladder`), `src/achievements/catalogue.ts` (`skillBadges`), `src/achievements/evaluate.ts:163-180`
- Test: `src/achievements/__tests__/catalogue.test.ts`, `src/achievements/__tests__/evaluate.test.ts`

- [ ] **Step 1: Write the failing tests**

In `catalogue.test.ts`, replace the "every ladder goal" test with:

```ts
it("makes a skill badge for every ladder exercise, easiest first, grouped per ladder", () => {
  const goal = ex({ id: "g", name: "Front lever", level: "expert" });
  const a = ex({ id: "a", name: "Tuck", level: "intermediate", progressions: JSON.stringify([{ of: "g", step: 1 }]) });
  const b = ex({ id: "b", name: "Straddle", level: "advanced", progressions: JSON.stringify([{ of: "g", step: 2 }]) });
  const skills = buildCatalogue([goal, b, a]).filter(x => x.kind === "skill");
  expect(skills.map(s => [s.id, s.level, s.group, s.ladder])).toEqual([
    ["skill-a", "intermediate", "ladder-g", { goalId: "g", goalName: "Front lever", step: 1, of: 3 }],
    ["skill-b", "advanced", "ladder-g", { goalId: "g", goalName: "Front lever", step: 2, of: 3 }],
    ["skill-g", "expert", "ladder-g", { goalId: "g", goalName: "Front lever", step: 3, of: 3 }],
  ]);
});
it("puts a step on several ladders on its first one only", () => {
  const hspu = ex({ id: "h", name: "HSPU" });
  const oap = ex({ id: "o", name: "One-arm push-up" });
  const push = ex({
    id: "p",
    name: "Push-up",
    progressions: JSON.stringify([{ of: "h", step: 1 }, { of: "o", step: 1 }]),
  });
  const skills = buildCatalogue([hspu, oap, push]).filter(x => x.kind === "skill");
  expect(skills.filter(s => s.id === "skill-p")).toHaveLength(1);
  expect(skills.find(s => s.id === "skill-p")!.group).toBe("ladder-h");
});
it("gives an exercise with no level the Beginner level", () => {
  const goal = ex({ id: "g", name: "Goal" });
  const step = ex({ id: "s", name: "Step", progressions: JSON.stringify([{ of: "g", step: 1 }]) });
  expect(buildCatalogue([goal, step]).find(b => b.id === "skill-s")!.level).toBe("beginner");
});
```

Keep the test that leaves out an archived goal. Extend it so its step is left out too, because it
has no ladder left.

In `evaluate.test.ts`, add a test next to "shows a locked skill's highest step". The fixture ladder
is `tuck` → `adv` → `fl` (`evaluate.test.ts:36-46`). A locked step's progress counts the steps
below it on its own ladder, so with only `tuck` logged, `skill-adv` has progress `1/2` and label
"Tuck lever". Today's code gives 0 and "Not started", so the test fails first.

- [ ] **Step 2: Run them to see them fail** — `npx jest src/achievements` — FAIL.

- [ ] **Step 3: Implement**

`types.ts`, on `Badge`:

```ts
  /** Skills only: the ladder the exercise belongs to (its first, spec 2.1) and its place on it */
  ladder?: { goalId: string; goalName: string; step: number; of: number };
```

`catalogue.ts`:

```ts
/** Spec 2.1: one badge per exercise on a ladder, on its first ladder, easiest first per ladder. */
const skillBadges = (exercises: SelectExercise[]): Badge[] => {
  const live = exercises.filter(e => !e.archived);
  const seen = new Set<string>();
  const out: Badge[] = [];
  const goalIds = new Set(live.flatMap(e => progressionsOf(e).map(p => p.of)));
  for (const goal of live.filter(e => goalIds.has(e.id))) {
    const ladder = laddersFor(goal, live)[0];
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
        art: [artIdOf(e.name)],
        group: `ladder-${goal.id}`,
        ladder: { goalId: goal.id, goalName: goal.name, step: i + 1, of: ladder.steps.length },
        source: { type: "skill", exerciseId: e.id },
      });
    });
  }
  return out;
};
```

(import `laddersFor` from `../workout/progressions` and `levelOf` from `./levels`).

A goal that is itself a step on a harder ladder, like Front lever under One-arm front lever, keeps
its own ladder. `laddersFor` returns that ladder first (`progressions.ts:43-49`).

`evaluate.ts` `case "skill"`: when the exercise has no hits, read its ladder from `badge.ladder`.
That way progress uses the same ladder as the catalogue, even after a user archives a goal:

```ts
const goal = badge.ladder ? exercises.find(e => e.id === badge.ladder!.goalId) : undefined;
const ladder = goal ? laddersFor(goal, exercises).find(l => l.goal.id === goal.id) : undefined;
const steps = ladder ? ladder.steps.slice(0, badge.ladder!.step - 1) : [];
```

The rest of the case is unchanged.

- [ ] **Step 4: Typecheck and test** — `npx tsc --noEmit -p . && npx jest` — PASS.

- [ ] **Step 5: Check the real library**

Add a test to `src/db/seed/__tests__/levels.test.ts` that builds the catalogue from the library and
counts the skill badges:

```ts
import { buildCatalogue } from "../../../achievements/catalogue";
import type { SelectExercise } from "../../types";
it("makes 78 skill badges from the library", () => {
  const exercises = rows.map(r => ({ ...r, archived: false, progressions: null, level: null }) as unknown as SelectExercise);
  expect(buildCatalogue(exercises).filter(b => b.kind === "skill")).toHaveLength(78);
});
```

`progressions: null` makes `progressionsOf` fall back to the library (`progressions.ts:8`). This
works when the test runs in Jest's module system. If it needs a DB mock, mirror how
`catalogue.test.ts` builds exercises.

- [ ] **Step 6: Commit** — `feat(achievements): Make every skill ladder step a badge`, body: 78 skill badges instead of 25; each sits on its first ladder, grouped so the grid shows a ladder's unlocked steps and the next. `Changelog: Feature`

---

### Task 4: The detail page's level lines

**Files:**
- Modify: `src/achievements/grid.ts` (add `levelOrdinal`), `app/achievements/[id].tsx`
- Test: `src/achievements/__tests__/grid.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
describe("levelOrdinal", () => {
  it("counts the unlocked badges of the same level up to this one", () => {
    const s = (id: string, level: Level, unlockedAt: string | null) => state({ id, level }, unlockedAt);
    const all = [
      s("a", "advanced", "2026-01-01"),
      s("b", "beginner", "2026-01-02"),
      s("c", "advanced", "2026-01-03"),
      s("d", "advanced", null),
    ];
    expect(levelOrdinal(all, all[2])).toBe(2);
    expect(levelOrdinal(all, all[3])).toBeNull();
  });
});
```

Use or extend the file's existing state fixture helper, adjusting the call to its signature.

- [ ] **Step 2: Run it to see it fail** — FAIL.

- [ ] **Step 3: Implement**

```ts
/** "Your 3rd Advanced badge" (spec 5): its place among unlocked badges of its level; null while locked. */
export const levelOrdinal = (states: BadgeState[], s: BadgeState) =>
  s.unlockedAt == null
    ? null
    : states.filter(
        x => x.badge.level === s.badge.level && x.unlockedAt != null && x.unlockedAt <= s.unlockedAt!
      ).length;
```

`app/achievements/[id].tsx`:
- Under the `KIND · LEVEL` line, add one line with the same style as the rule (`text-[13px] text-[#8e8e93] text-center mt-1`), built from the parts that apply and joined with ` · `:
  - `Your ${ordinal(n)} ${LEVEL_NAME[level]} badge` when `levelOrdinal` returns a number
  - `Step ${ladder.step} of ${ladder.of} on the ${ladder.goalName} ladder` when the badge is not
    its ladder's goal (`ladder.step < ladder.of`)
- Steps list: take the ladder from `badge.ladder.goalId` instead of
  `laddersFor(exercise, …).find(l => l.goal.id === exercise.id)`, so a step's page lists its whole
  ladder:
  `const goal = data.exercises.find(e => e.id === badge.ladder?.goalId); const ladder = goal ? laddersFor(goal, data.exercises).find(l => l.goal.id === goal.id) : undefined;`
- Don't touch the `PROTOTYPE` lines.

- [ ] **Step 4: Typecheck and test** — `npx tsc --noEmit -p . && npx jest` — PASS.

- [ ] **Step 5: Check on the phone**

With the dev server running, open
`project-impulse-dev://achievements/skill-<Pull-up id from LIB.pullUp>` and the page of one step,
such as Dead hang. Confirm the level name, the ordinal line, the step line and the full ladder
list. Before driving the phone over adb, ask the user whether the phone is free.

- [ ] **Step 6: Commit** — `feat(achievements): Show level place and ladder step on badges`, `Changelog: Feature`

---

### Task 5: Docs

- [ ] Mark plan 1 as built in the redesign spec's Build order and on the roadmap's achievements row
  (`docs/superpowers/specs/2026-12-02-roadmap.md`). Tick this plan's tasks in
  `docs/superpowers/plans/2026-12-18-achievements-redesign-1-levels.md.tasks.json`.
- [ ] Commit: `docs(achievements): Mark levels and catalogue as built`, `Changelog: Docs`.
