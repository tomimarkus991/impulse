# Achievements redesign 2: The card — Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers-extended-cc:subagent-driven-development (if subagents available) or superpowers-extended-cc:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the image-art badge card with one drawn entirely in code: a random material, an
engraved symbol and text, a level plate and, for Expert and Elite, an edge light. Implements
section 3 (and the card half of section 8) of
`docs/superpowers/specs/2026-12-18-achievements-redesign-design.md`.

**Architecture:** Each `Badge` carries a `mark` (symbol plus two text lines), set when the
catalogue is built, in place of today's `art` ids. A pure `materialOf(state)` picks one of 12
materials from the badge id and the earning workout. The Skia shaders and the edge light move
from the prototype branch into `src/components/badges/card/`. `BadgeCard` keeps its props
(`state`, `size`, `width`), so its four callers don't change. The old tier effects, image art and
`tiers.ts` are deleted at the end.

**Tech Stack:** Expo / React Native, TypeScript, `@shopify/react-native-skia` runtime shaders,
`react-native-svg`, Reanimated, Jest (`npx jest`, from `mobile/`).

**Conventions:** Run every command from `mobile/`. Typecheck: `npx tsc --noEmit -p .`. Format:
`npx prettier --write <files>`. Commits: subject `type(scope): Capitalised subject of 3+ words`,
last body line `Changelog: <Kind>`, no Co-authored-by. Stage files by name.

**The prototype** lives on the branch `prototype/badge-materials`, file
`mobile/src/components/badges/prototype/EffectsPrototype.tsx`. Read it with
`git show prototype/badge-materials:mobile/src/components/badges/prototype/EffectsPrototype.tsx`.
Never merge that branch.

---

## Decisions this plan makes (the spec leaves them open)

- **What each card says** (spec 3, "the mark"):

  | Badge | Symbol | Main line | Second line |
  |---|---|---|---|
  | Skill, a step | exercise `pattern` | exercise name | `Step 3 of 7 · Pull-up` |
  | Skill, a ladder's goal | exercise `pattern` | exercise name | `7-step ladder` |
  | Track | exercise `pattern` | `+20 kg` / `25` / `30 s` | the track's `sub` (table in Task 1) |
  | Workouts | `workouts` | `25` | `workouts` |
  | Week streak | `streaks` | `12` | `week streak` |
  | Smart | `smart` | badge name | `Smart training` |
  | Goal | exercise `pattern` | the target (`+30 kg`, `12`, `20 s`) | exercise name (`× 5`, `, no band` as in `goalName`) |

  An exercise whose `pattern` isn't one of `PATTERNS` gets the `arms` symbol (the dumbbell).
- **Per size** (spec 3, "per size"):
  - large: material moving and tilting, symbol, main and second line, plate with the level word
    and 5 pips, edge light, Shiny glints.
  - grid (about 120 px wide): material as one still frame, symbol, main line, plate with pips
    only (the name is printed under the card already), edge light moving. No second line, no
    glints.
  - thumb (32 px): still material and symbol only. A Shiny keeps today's corner ★.
- **Shiny:** the ★ sits on the plate (large, grid). Glints only on large, since they follow the
  tilt and only large cards tilt.
- **Locked:** today's dark gradient slab and a 25% white rim, the symbol and main line in
  `#8e8e93` at half opacity. Large cards show the progress label where the plate goes. Grid
  cards show no label (the grid prints it under the card).
- **Main line** fits in 2 lines (`numberOfLines={2}` with `adjustsFontSizeToFit`), since skill
  names run long ("Assisted neutral grip pull-up").

---

## File structure

| File | Change |
|---|---|
| `src/achievements/types.ts` | `Glyph`, `Badge.mark`; drop `Badge.art` |
| `src/achievements/mark.ts` | New: `glyphOf(pattern)`, `numberLine(metric, value)` |
| `src/achievements/catalogue.ts` | Every badge gets a `mark`; `Track.sub` |
| `src/achievements/goals.ts` | Goal badges get a `mark` |
| `src/achievements/material.ts` | New: the 12 materials' colours, `materialOf(state)` |
| `src/components/badges/card/shaders.ts` | New: the SkSL sources from the prototype |
| `src/components/badges/card/layers.tsx` | New: `MaterialLayer`, `GlintLayer`, `EdgeLight` |
| `src/components/badges/card/glyphs.ts` | New: the 14 symbols' shapes |
| `src/components/badges/card/GlyphMark.tsx` | New: a symbol drawn engraved |
| `src/components/badges/card/Plate.tsx` | New: the level plate |
| `src/components/badges/BadgeCard.tsx` | Rewritten on the new parts |
| `src/achievements/art.ts`, `tiers.ts`, `__tests__/tiers.test.ts`, `src/components/badges/effects/*` except `useCardMotion.ts` and `useTilt.ts`, `assets/badges/`, `docs/badge-art-prompts.md` | Deleted |

---

### Task 1: Every badge carries its mark

**Files:**
- Create: `src/achievements/mark.ts`, `src/achievements/__tests__/mark.test.ts`
- Modify: `src/achievements/types.ts`, `src/achievements/catalogue.ts`, `src/achievements/goals.ts`
- Test: `src/achievements/__tests__/catalogue.test.ts`, `src/achievements/__tests__/goals.test.ts`,
  `src/achievements/__tests__/grid.test.ts:20`, `src/achievements/__tests__/context.test.ts:13`
  (their `Badge` fixtures have `art: []`; replace it with `mark: { glyph: "smart", main: "", sub: "" }`,
  since `tsc` checks tests too)

- [ ] **Step 1: Write the failing tests**

`mark.test.ts`:

```ts
import { describe, expect, it } from "@jest/globals";
import { glyphOf, numberLine } from "../mark";

describe("mark", () => {
  it("draws an exercise by its pattern, and an unknown pattern as the dumbbell", () => {
    expect(glyphOf("vertical_pull")).toBe("vertical_pull");
    expect(glyphOf("other")).toBe("arms");
    expect(glyphOf(undefined)).toBe("arms");
  });
  it("writes a track's number", () => {
    expect(numberLine("load", 20)).toBe("+20 kg");
    expect(numberLine("reps", 25)).toBe("25");
    expect(numberLine("hold", 30)).toBe("30 s");
  });
});
```

In `catalogue.test.ts` (the `ex` fixture has no `pattern`; pass one where a test needs it):

```ts
it("marks each kind of badge (plan 2 table)", () => {
  const goal = ex({ id: "g", name: "Front lever", pattern: "straight_arm" });
  const step = ex({ id: "s", name: "Tuck lever", pattern: "straight_arm", progressions: JSON.stringify([{ of: "g", step: 1 }]) });
  const pull = ex({ id: LIB.pullUp, name: "Pull-up", pattern: "vertical_pull" });
  const all = buildCatalogue([goal, step, pull]);
  const mark = (id: string) => all.find(b => b.id === id)!.mark;
  expect(mark("skill-s")).toEqual({ glyph: "straight_arm", main: "Tuck lever", sub: "Step 1 of 2 · Front lever" });
  expect(mark("skill-g")).toEqual({ glyph: "straight_arm", main: "Front lever", sub: "2-step ladder" });
  expect(mark("pull-up-kg-20")).toEqual({ glyph: "vertical_pull", main: "+20 kg", sub: "Weighted pull-up" });
  expect(mark("pull-up-reps-10")).toEqual({ glyph: "vertical_pull", main: "10", sub: "Pull-ups" });
  expect(mark("workouts-25")).toEqual({ glyph: "workouts", main: "25", sub: "workouts" });
  expect(mark("no-gap-12")).toEqual({ glyph: "streaks", main: "12", sub: "week streak" });
  expect(mark("balanced-month")).toEqual({ glyph: "smart", main: "Balanced month", sub: "Smart training" });
});
```

Check the real ids first (`pull-up-reps-10` must be a step of that track; pick one that exists).
Replace the tests that check `art` ("keeps a skill's name, rule and art", "gives a track its own
art first") with the same checks on `mark`, or drop the art half of them.

In `goals.test.ts`, next to the test that checks a goal badge, expect its `mark`. Use the
fixture's exercise; for a load goal of +30 kg × 5 on an exercise with pattern `vertical_pull`
named "Pull-up": `{ glyph: "vertical_pull", main: "+30 kg", sub: "Pull-up × 5" }`. For no_band
reps 12: `{ main: "12", sub: "Pull-up, no band" }`. Adapt names to the fixture.

- [ ] **Step 2: Run them to see them fail**

Run: `npx jest src/achievements` — Expected: FAIL (module `../mark` not found, `mark` undefined).

- [ ] **Step 3: Implement**

`types.ts`: import `type Pattern` from `../db/types`, add

```ts
/** A card's symbol (plan 2): an exercise's pattern, or one per counting badge */
export type Glyph = Pattern | "workouts" | "streaks" | "smart";

/** What the card shows in its centre (spec 3, "the mark") */
export type Mark = { glyph: Glyph; main: string; sub: string };
```

and on `Badge` replace `art: string[];` (and its comment) with

```ts
  /** The card's symbol and two lines */
  mark: Mark;
```

`mark.ts`:

```ts
import { PATTERNS, type Pattern } from "../db/types";
import type { Glyph } from "./types";

/** An exercise's symbol; one with an unknown pattern gets the dumbbell. */
export const glyphOf = (pattern: string | null | undefined): Glyph =>
  (PATTERNS as readonly string[]).includes(pattern ?? "") ? (pattern as Pattern) : "arms";

/** The big number on a track's card. */
export const numberLine = (metric: "load" | "reps" | "hold", value: number) =>
  metric === "load" ? `+${value} kg` : metric === "hold" ? `${value} s` : `${value}`;
```

`catalogue.ts`:
- Remove `art` from `Track` and every track; add `sub: string` with:
  `pull-up-kg` "Weighted pull-up", `dip-kg` "Weighted dip", `pull-up-reps` "Pull-ups",
  `push-up-reps` "Push-ups", `dip-reps` "Dips", `l-sit-hold` "L-sit",
  `handstand-hold` "Handstand", `pistol-reps` "Pistol squats a side".
- `skillBadges`: replace `art` with
  `mark: { glyph: glyphOf(e.pattern), main: e.name, sub: i + 1 < ladder.steps.length ? \`Step ${i + 1} of ${ladder.steps.length} · ${goal.name}\` : \`${ladder.steps.length}-step ladder\` }`.
- `trackBadges`: look the exercise up (`const byId = new Map(exercises.filter(e => !e.archived).map(e => [e.id, e]))`,
  keep only tracks whose exercise is in it), and set
  `mark: { glyph: glyphOf(byId.get(t.exerciseId)!.pattern), main: numberLine(t.metric, value), sub: t.sub }`.
- Workouts: `mark: { glyph: "workouts", main: \`${value}\`, sub: "workouts" }`.
- Streaks: `mark: { glyph: "streaks", main: \`${value}\`, sub: "week streak" }`.
- The four smart badges: `mark: { glyph: "smart", main: <its name>, sub: "Smart training" }`.
- Drop the `artIdOf` import.

`goals.ts` `goalBadges`: replace `art` with `mark: goalMark(g, e)`, where

```ts
/** A goal card's lines: the target big, the exercise under it (as `goalName` words it). */
const goalMark = (g: GoalSpec, e: SelectExercise): Mark => {
  const t = goalTarget(g);
  const reps = g.minReps ?? 1;
  switch (g.metric) {
    case "load":
      return { glyph: glyphOf(e.pattern), main: `${kg(g, t)} kg`, sub: reps > 1 ? `${e.name} × ${reps}` : e.name };
    case "reps":
      return { glyph: glyphOf(e.pattern), main: `${t}`, sub: e.name };
    case "hold":
      return { glyph: glyphOf(e.pattern), main: `${t} s`, sub: e.name };
    case "no_band":
      return { glyph: glyphOf(e.pattern), main: g.time ? `${t} s` : `${t}`, sub: `${e.name}, no band` };
  }
};
```

Drop the `artIdOf` import; add `import { glyphOf } from "./mark"` and `Mark` to the `./types`
import. `art.ts` itself stays until Task 5 (`BadgeCard` still imports it);
change the old `BadgeCard` to pass `[]` where it read `badge.art`, so it typechecks and shows
the kind's fallback icon until Task 4 replaces it.

- [ ] **Step 4: Typecheck and test**

Run: `npx tsc --noEmit -p . && npx jest` — Expected: both pass. `grep -rnE "\bart:|\.art\b" src app`
finds nothing.

- [ ] **Step 5: Commit** — `feat(achievements): Give every badge a symbol and two lines`, body: the
  new card draws these in place of image art; skills by exercise pattern, counts and streaks
  with their own symbol. `Changelog: Feature`

---

### Task 2: The material picker

**Files:**
- Create: `src/achievements/material.ts`, `src/achievements/__tests__/material.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "@jest/globals";
import { MATERIALS, materialOf } from "../material";
import type { BadgeState } from "../types";

const state = (id: string, unlockedAt: string | null, workoutId: string | null): BadgeState =>
  ({
    badge: { id } as BadgeState["badge"],
    unlockedAt,
    earnedBy: workoutId ? { workoutId } : null,
    progress: unlockedAt ? 1 : 0,
    label: "",
    shinyAt: null,
    shinyBy: null,
  }) as BadgeState;

describe("materialOf", () => {
  it("has twelve materials", () => {
    expect(MATERIALS.map(m => m.name)).toEqual([
      "Chalk", "Steel", "Glass", "Flames", "Gold", "Titanium",
      "Marble", "Carbon", "Ice", "Aurora", "Pool", "Damascus",
    ]);
  });
  it("gives a locked badge no material", () => {
    expect(materialOf(state("a", null, null))).toBeNull();
  });
  it("keeps a badge's material for the same workout, and reads the unlock time without one", () => {
    const a = materialOf(state("pull-up-kg-20", "2026-01-01T10:00:00Z", "w1"));
    expect(materialOf(state("pull-up-kg-20", "2026-05-05T10:00:00Z", "w1"))).toBe(a);
    const b = materialOf(state("no-gap-4", "2026-01-01T10:00:00Z", null));
    expect(materialOf(state("no-gap-4", "2026-01-01T10:00:00Z", null))).toBe(b);
  });
  it("spreads badges over all twelve", () => {
    const seen = new Set(
      Array.from({ length: 300 }, (_, i) => materialOf(state(`b${i}`, "2026-01-01", `w${i % 7}`))!.name)
    );
    expect(seen.size).toBe(12);
  });
});
```

- [ ] **Step 2: Run it to see it fail** — `npx jest src/achievements/__tests__/material.test.ts` — FAIL.

- [ ] **Step 3: Implement**

`material.ts`. The colours come from the prototype's `MATERIAL` table
(`EffectsPrototype.tsx:425-457`); `shader` names the SkSL source in Task 3.

```ts
import type { BadgeState } from "./types";

export type MaterialName =
  | "Chalk" | "Steel" | "Glass" | "Flames" | "Gold" | "Titanium"
  | "Marble" | "Carbon" | "Ice" | "Aurora" | "Pool" | "Damascus";

export type Material = {
  name: MaterialName;
  /** The symbol's and text's colour */
  ink: string;
  /** The engraving's light edge, drawn 1.5 px under the ink */
  light: string;
  /** The level plate's fill */
  plate: string;
  /** A glow behind the mark, for materials that go both light and dark (Gold) */
  halo?: string;
};

/** Spec 3: the 12 materials, in the prototype's order. */
export const MATERIALS: Material[] = [
  { name: "Chalk", ink: "#E8E6E1", light: "#00000000", plate: "#00000055" },
  { name: "Steel", ink: "#2A2D31", light: "#FFFFFF66", plate: "#FFFFFF40" },
  { name: "Glass", ink: "#FFFFFF", light: "#00000000", plate: "#00000040" },
  { name: "Flames", ink: "#FFF4E0", light: "#00000099", plate: "#00000066" },
  { name: "Gold", ink: "#3D2504", light: "#FFF3C4", plate: "#FFF3C455", halo: "#FFE9A8" },
  { name: "Titanium", ink: "#FFFFFF", light: "#00000000", plate: "#00000040" },
  { name: "Marble", ink: "#F2EBDD", light: "#00000099", plate: "#00000066" },
  { name: "Carbon", ink: "#E6E9EE", light: "#00000099", plate: "#00000066" },
  { name: "Ice", ink: "#16344A", light: "#FFFFFF88", plate: "#FFFFFF40" },
  { name: "Aurora", ink: "#FFFFFF", light: "#00000066", plate: "#00000055" },
  { name: "Pool", ink: "#FFFFFF", light: "#00305066", plate: "#00203055" },
  { name: "Damascus", ink: "#1E2024", light: "#FFFFFF55", plate: "#FFFFFF33" },
];

/** FNV-1a: a small, stable string hash. */
const hash = (s: string) => {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
};

/**
 * Spec 3: random but fixed. The badge id with the earning workout's id (in the backup, different
 * per user), or with the unlock time for badges no workout earns. Locked badges have none.
 */
export const materialOf = (s: BadgeState): Material | null => {
  if (s.unlockedAt == null) return null;
  const seed = `${s.badge.id}|${s.earnedBy?.workoutId ?? s.unlockedAt}`;
  return MATERIALS[hash(seed) % MATERIALS.length];
};
```

- [ ] **Step 4: Run the test** — PASS. If "spreads over all twelve" fails, the hash is wrong; don't
  loosen the test.

- [ ] **Step 5: Commit** — `feat(achievements): Pick a fixed random material per badge`, `Changelog: Feature`

---

### Task 3: The card's parts

No unit tests for Skia drawing (Jest has no Skia); `tsc` and the phone check in Task 6 cover it.
One Jest test covers the symbol data.

**Files:**
- Create: `src/components/badges/card/shaders.ts`, `layers.tsx`, `glyphs.ts`, `GlyphMark.tsx`,
  `Plate.tsx`, `src/components/badges/card/__tests__/glyphs.test.ts`

- [ ] **Step 1: `shaders.ts`**

Copy from the prototype, unchanged: `HEAD` (`:26-48`), the 12 materials `CHALK` … `DAMASCUS`
(`:50-283`), `GLINTS` (`:285-298`) and `EDGE` (`:360-378`). Export one map keyed by material name,
so it lines up with `MaterialName`:

```ts
import type { MaterialName } from "../../../achievements/material";
import { LOOP } from "../effects/useCardMotion";
// HEAD, CHALK … DAMASCUS, GLINTS, EDGE as in the prototype
export const MATERIAL_SHADER: Record<MaterialName, string> = {
  Chalk: CHALK, Steel: STEEL, Glass: GLASS, Flames: FLAMES, Gold: GOLD, Titanium: TITANIUM,
  Marble: MARBLE, Carbon: CARBON, Ice: ICE, Aurora: AURORA, Pool: POOL, Damascus: DAMASCUS,
};
export { GLINTS, EDGE };
```

Rewrite the prototype's doc comments ("A, common: …", "E's extra") to name the material only, as
the letters and rarities are gone.

- [ ] **Step 2: `layers.tsx`**

From the prototype's `effectOf`, `Layer` (`:315-353`) and `EdgeLight` (`:380-412`), with these
changes:
- `effectOf(name: string, source: string)` caches compiled effects by name and warns
  `Badge shader ${name} failed to compile` on failure.
- `MaterialLayer({ material, width, height, m, still })`: draws `MATERIAL_SHADER[material]`.
  With `still`, its uniforms are `time: 0, tilt: [0, 0]` (the grid and thumb's one still frame);
  otherwise they read `m.t`, `m.tx`, `m.ty` as in the prototype.
- `GlintLayer({ width, height, m })`: `GLINTS` with `blendMode="plus"`.
- `EdgeLight({ level, width, height, radius, m })`: as the prototype, `level` 1 (Expert) or 2
  (Elite), using the shared `effectOf`.

- [ ] **Step 3: `glyphs.ts` and its test**

The 14 symbols the user approved (64×64 grid; round caps and joins; no fill):

```ts
import type { Glyph } from "../../../achievements/types";

export type Shape = { paths: string[]; circles?: [number, number, number][]; rects?: [number, number, number, number, number][] };

export const GLYPHS: Record<Glyph, Shape> = {
  vertical_pull: { paths: ["M8 10H56", "M18 10L22 28L28 30H36L42 28L46 10", "M32 30V46M32 46L27 60M32 46L37 60"], circles: [[32, 22, 5]] },
  horizontal_pull: { paths: ["M30 14H58", "M6 56L42 36", "M42 36L34 26L38 14", "M4 58H18"], circles: [[49, 31, 5]] },
  vertical_push: { paths: ["M8 58H56", "M20 57L32 40L44 57", "M32 40V22M32 22L28 6M32 22L36 6"], circles: [[32, 51, 5]] },
  horizontal_push: { paths: ["M4 57H60", "M8 52L44 40", "M44 40V57"], circles: [[51, 37.5, 5]] },
  straight_arm: { paths: ["M10 8H54", "M26 8L32 30", "M32 30L60 26"], circles: [[24, 32, 5]] },
  arms: { paths: ["M20 32H44", "M14 24V40M20 19V45M44 19V45M50 24V40"] },
  legs: { paths: ["M31 19L22 40L40 38L36 56H46", "M30 22L48 25", "M10 58H54"], circles: [[33, 12, 5]] },
  core: { paths: ["M24 21V44H58", "M24 24L17 52", "M8 54H30"], circles: [[24, 15, 5]] },
  wrist_forearm: { paths: ["M27 12V22M36 12V22", "M18 24H30", "M24 36L22 58M40 36L42 58"], rects: [[18, 12, 28, 24, 8]] },
  mobility: { paths: ["M6 54H58", "M32 54V31", "M32 33L20 22M32 33L44 22"], circles: [[32, 23, 5]] },
  cardio: { paths: ["M32 54L14 36C6 28 10 14 22 14C27 14 30 17 32 20C34 17 37 14 42 14C54 14 58 28 50 36Z", "M10 34H22L27 26L33 42L37 34H54"] },
  workouts: { paths: ["M10 24H54M22 8V18M42 8V18", "M23 39L29 45L41 33"], rects: [[10, 14, 44, 40, 6]] },
  streaks: { paths: ["M32 58C20 58 14 50 14 40C14 30 22 24 24 12C30 18 32 24 32 30C34 26 38 22 38 17C46 25 50 33 50 42C50 52 43 58 32 58Z", "M32 52C27 52 24 48 24 44C24 39 28 36 30 32C34 36 40 40 40 45C40 49 36 52 32 52Z"] },
  smart: { paths: ["M32 14V54M22 54H42M10 20H54", "M10 20L5 34M10 20L15 34M54 20L49 34M54 20L59 34", "M3 34Q10 42 17 34M47 34Q54 42 61 34"], circles: [[32, 11, 3]] },
};
```

`__tests__/glyphs.test.ts`: every key of `[...PATTERNS, "workouts", "streaks", "smart"]` has a
shape with at least one path, and every number in every path stays within 0–64.

- [ ] **Step 4: `GlyphMark.tsx`**

`GlyphMark({ glyph, size, ink, light, halo })`: an `Svg` of `size`×`size`, `viewBox="0 0 64 64"`,
drawing the shape three times as in the prototype's `PullUpGlyph` (`:467-491`): the `halo` at
stroke 9 if given, the `light` shifted down 1.5, then the `ink`. A `bold` prop (thumbs) draws
stroke 4.5 instead of 3.5. `stroke-linecap` and `-linejoin` round, `fill="none"`.

- [ ] **Step 5: `Plate.tsx`**

From the prototype's plate (`:563-591`): `Plate({ level, material, word, shiny })`. The level word
is `LEVEL_NAME[level]` in uppercase, shown only when `word`; then 5 pips, `levelRank(level) + 1`
filled; then a `★` (`Icon name="star"`, size 12) when `shiny`.

- [ ] **Step 6: Typecheck and test** — `npx tsc --noEmit -p . && npx jest src/components/badges` — PASS.

- [ ] **Step 7: Commit** — `feat(badges): Add the materials, symbols and plate of the new card`,
  body: moved from the materials prototype; nothing draws them yet. `Changelog: Feature`

---

### Task 4: The new BadgeCard

**Files:**
- Modify: `src/components/badges/BadgeCard.tsx` (rewrite)

Keep the export, its props and `BadgeSize` (define it here as `"thumb" | "grid" | "large"`; today
it comes from `tiers.ts`, which Task 5 deletes), so `app/achievements/index.tsx:79`,
`app/achievements/[id].tsx:87`, `UnlockedSection.tsx:111,133` and `ProgressTabCard.tsx:24`
don't change.

- [ ] **Step 1: Rewrite**

- `RATIO = 1434 / 1024`; corner radius 22 large, 14 grid, 6 thumb.
- `BadgeCard` picks `materialOf(state)`. Null means locked, otherwise unlocked. Each is its own
  component, so hooks stay unconditional.
- **Unlocked** (`UnlockedCard`):
  - `edge = level === "elite" ? 2 : level === "expert" ? 1 : 0`.
  - `m = useCardMotion({ animate: size === "large" || (size === "grid" && edge > 0), tilt: size === "large" })`.
    `useCardMotion` already freezes everything under reduced motion and off-focus.
  - One `Canvas` (`pointerEvents="none"`), clipped to the rounded rect: `MaterialLayer`
    (`still={size !== "large"}`), then `GlintLayer` when Shiny and large, then `EdgeLight` when
    `edge > 0` and not thumb. Over it, the prototype's 25% white rim (`RoundedRect` stroke 1.5).
  - The mark over the canvas, centred, colours from the material:
    - `GlyphMark` at `width * 0.27` (large, grid) or `width * 0.75` with `bold` (thumb, where the
      symbol is the only content).
    - Large and grid: the main line, `Rubik-Black`, font size `width * 0.18`, `numberOfLines={2}`,
      `adjustsFontSizeToFit`, engraved like the prototype's text (`textShadow…` from `light`, or
      the `halo` glow for Gold).
    - Large only: the second line, `Rubik-Bold`, `width * 0.07`.
  - Large: `Plate` with `word` at `bottom-4`. Grid: `Plate` without `word` at `bottom-2`.
    Thumb: no plate, and a Shiny gets today's corner `ShinyStar` (thumb size).
  - `{m.tiltSource}` after the canvas, as today.
- **Locked** (`LockedCard`): no Skia. `LinearGradient` `["#2c2c2b", "#121212"]`, the rim as a 1 px
  `#FFFFFF40` border, `GlyphMark` with ink `#8e8e93`, light transparent, at 50% opacity. Large and
  grid also show the main line in `#8e8e93` at 50% opacity. Large shows `state.label` in a dark
  pill where the plate goes.
- Keep the accessibility label: name, ", locked", ", Shiny".

- [ ] **Step 2: Typecheck and test** — `npx tsc --noEmit -p . && npx jest` — PASS.

- [ ] **Step 3: Commit** — `feat(badges): Draw badges as material cards`, body: every card is now
  drawn in code: a fixed random material, an engraved symbol and lines, the level plate and the
  Expert and Elite edge light. `Changelog: Feature`

---

### Task 5: Delete the old card

**Files:**
- Delete: `src/achievements/art.ts`, `src/achievements/tiers.ts`,
  `src/achievements/__tests__/tiers.test.ts`, `src/components/badges/effects/{EffectCard,Foil,Frame,Holo,Light,Prism,ShinyBurst,Sparks}.tsx`,
  `src/components/badges/effects/{images,shaders}.ts`, `assets/badges/` (whole folder),
  `../docs/badge-art-prompts.md`
- Keep: `src/components/badges/effects/useCardMotion.ts`, `useTilt.ts`

- [ ] **Step 1: Delete** with `git rm` (by path, as listed).

- [ ] **Step 2: Check nothing still uses them**

Run: `grep -rn "achievements/art\|achievements/tiers\|effects/\(EffectCard\|images\|shaders\|Foil\|Frame\|Holo\|Light\|Prism\|ShinyBurst\|Sparks\)\|assets/badges\|LEVEL_LOOK\|badge-art-prompts" src app ../docs/superpowers/specs/2026-12-02-roadmap.md`
Expected: nothing in `src` or `app`. The roadmap line is fixed in Task 7.

- [ ] **Step 3: Typecheck and test** — `npx tsc --noEmit -p . && npx jest` — PASS.

- [ ] **Step 4: Commit** — `refactor(badges): Delete the image art and old tier effects`, body: the
  new card replaced them; frees 1.5 MB of images. `Changelog: Refactor`

Don't delete the `prototype/badge-materials` branch: the controller asks the user first.

---

### Task 6: Phone check (controller, not a subagent)

Drive the dev app over adb yourself (`com.tomimarkus991.impulse.dev`; check it's on top with
`adb shell dumpsys activity activities | grep topResumedActivity` first; Metro must serve this
checkout).

- [ ] Clear logcat (`adb logcat -c`), open `project-impulse-dev://achievements`, scroll the whole
  grid, then `adb logcat -d | grep "failed to compile"`. Expected: nothing.
- [ ] Screenshot the grid: unlocked cards show still materials with symbol, main line and pips;
  locked cards are dark; Expert and Elite edges move (two screenshots a second apart differ at
  the edge).
- [ ] Open a large card each for a Beginner, an Expert and an Elite badge, and a Shiny one.
  Screenshot each: symbol, both lines, plate with the word and pips, ★ on the Shiny plate.
- [ ] Check the Progress tab card's thumbs and a finish page's list.
- [ ] Turn on Settings → Accessibility → Remove animations; the large card and the grid's edge
  lights freeze. Turn it back off.
- [ ] Note whether grid scrolling stutters, and whether the large card's motion looks smooth. If it does, report it to the user with the
  screenshots; don't optimise in this plan.

---

### Task 7: Docs

- [ ] Spec `docs/superpowers/specs/2026-12-18-achievements-redesign-design.md`:
  - Section 3: add the decisions at the top of this plan (the mark table, per size, Shiny,
    locked) and the 14 symbols' names. The symbols are on a 64×64 grid, not "the app's 32×32
    icon grid": correct that line.
  - Build order: mark plan 2 as built.
- [ ] Roadmap `docs/superpowers/specs/2026-12-02-roadmap.md`: on the achievements row, plan 2
  built; replace "generate the missing badge art from `docs/badge-art-prompts.md`" in the next
  steps with plan 3 (celebrating).
- [ ] Tick this plan's tasks in `docs/superpowers/plans/2026-12-18-achievements-redesign-2-card.md.tasks.json`.
- [ ] Commit: `docs(achievements): Mark the new badge card as built`, `Changelog: Docs`.
