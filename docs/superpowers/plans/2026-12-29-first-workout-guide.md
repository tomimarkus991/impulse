# First Workout Guide Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers-extended-cc:subagent-driven-development (if subagents available) or superpowers-extended-cc:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A new user's empty preset explains its three sections with guide cards. Once the preset has exercises, its
empty sections show slim add rows until the first Start. The item editor says what each section means. The first
Start workout gets a coach mark. The Training tab has a note while every workout is empty.

**Architecture:** A pure `guideState(preset, items, guideDone)` (`workout/guideState.ts`) decides between `"cards"`,
`"slim"` and nothing. Two presentational components draw the cards and slim rows (`components/presets/SectionGuide.tsx`).
`app/presets/[id].tsx` wires them into its section list. The guide is done when piece ②'s `firstStart` hint is seen
(`isHintSeen("firstStart")`), so it needs no key of its own. The section lines live in `SECTION_HELP` next to
`SECTION_LABEL`, and a small `SectionHelpLine` draws them under the item editor's tabs.

**Tech Stack:** Expo / React Native, TypeScript, NativeWind, Reanimated, `expo-sqlite/kv-store` (through piece ②),
Jest (`jest-expo`) with `test-renderer` for the two component tests.

Spec: `docs/superpowers/specs/2026-12-28-first-workout-guide-design.md`. Depends on piece ②
(`docs/superpowers/specs/2026-12-28-feature-hints-design.md`): its `CoachMark`, `useHint`, `hintSlot`, `hintsSeen`
(`isHintSeen`, `markHintSeen`) and `workout/hints.ts` are used as that spec names them, not built here.

Commands run from `mobile/`: tests `npx jest <path>`, typecheck `npx tsc --noEmit -p .`. Commits: stage the files,
then commit with the `commit` skill (never a hand-written `git commit -m`). The messages in the steps are the intended
messages: `type(scope): Capitalised subject` (3+ words), a short body, last line `Changelog: …`. No Co-authored-by
line. Don't push.

Line numbers are from the code before this plan. Earlier tasks shift them, so find the quoted code.

**Order.** Tasks 1–6 don't need piece ②. Task 7 (slim rows) reads `isHintSeen` from ②'s `hintsSeen.ts`, and Task 8
(first Start) uses ②'s `CoachMark` and `useHint`. Before Task 7, check that ② is in:
`ls src/settings/hintsSeen.ts src/components/hints/CoachMark.tsx src/components/hints/useHint.ts src/workout/hints.ts`
lists all four.

## Spec deviations

1. **"Workouts tab"**: the tab bar calls it **Training** (`src/components/ui/ChalkTabBar.tsx:20`), and the preset list
   is its "Presets" part (`app/(tabs)/presets.tsx:232`). The note goes above that list.
2. **Component test of `TemplateItemCard`**: Jest can't load the card. Its imports reach `app/_layout.tsx` through
   `PresetPlanSection` → `db/historyCache` → `db/equipment.ts:2`, which pulls in `global.css` ("SyntaxError: Invalid or
   unexpected token" at `@tailwind base;`). Reanimated also fails to start (`loadUnpackersWithCode`). Both errors came
   from a trial render. So the line is its own component, `SectionHelpLine`, which the card renders under its tabs, and
   the component test covers it. The card is controlled (`item.section` comes from the page), so "changes when the tab
   changes" is tested by rendering it again with the new section.
3. **Test renderer**: the repo has no component tests yet. The plan adds `test-renderer` (already installed as part
   of `jest-expo`, version 1.3.0) as a direct devDependency, plus a tiny `src/test/render.ts` helper. A trial run
   showed it renders `P` and `Pressable`, and that a Pressable's host view answers `onClick`.
4. **Training note with only Rest left**: the spec's "every visible preset other than Rest has no exercises" is also
   true when Rest is the only preset. The note would then point at nothing, so `allWorkoutsEmpty` returns false there.

The spec's `file:line` references all match the current code (`[id].tsx:1258-1262, 1269, 1109-1110, 1117-1127,
725-739, 1403`; `TemplateItemCard.tsx:944, 950`; and the behaviour references behind the section lines).

---

## File structure

- Modify `mobile/src/workout/labels.ts`: add `SECTION_HELP`.
- Create `mobile/src/workout/__tests__/labels.test.ts`.
- Modify `mobile/package.json` / `mobile/package-lock.json`: `test-renderer` devDependency.
- Create `mobile/src/test/render.ts`: `render`, `textOf`, `press` for component tests.
- Create `mobile/src/components/templates/SectionHelpLine.tsx` and
  `mobile/src/components/templates/__tests__/SectionHelpLine.test.tsx`.
- Modify `mobile/src/components/templates/TemplateItemCard.tsx`: the line under the section tabs.
- Create `mobile/src/components/presets/SectionGuide.tsx` (`GUIDE_CARD`, `SectionGuide`, `SlimAddRow`) and
  `mobile/src/components/presets/__tests__/SectionGuide.test.tsx`.
- Create `mobile/src/workout/guideState.ts` (`guideState`, later `allWorkoutsEmpty`) and
  `mobile/src/workout/__tests__/guideState.test.ts`.
- Modify `mobile/app/presets/[id].tsx`: cards, slim rows, Accessory suggestions, the first-Start coach mark.
- Modify `mobile/app/(tabs)/presets.tsx`: the note.

---

### Task 1: Section help lines

**Files:**
- Modify: `mobile/src/workout/labels.ts:76-81`
- Test: `mobile/src/workout/__tests__/labels.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "@jest/globals";
import { SECTION_HELP, SECTIONS } from "../labels";

describe("SECTION_HELP", () => {
  it("has a line for every section", () => {
    for (const section of SECTIONS) expect(SECTION_HELP[section]).toMatch(/\S/);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx jest src/workout/__tests__/labels.test.ts`
Expected: FAIL with "TypeError: Cannot read properties of undefined (reading 'warmup')".

- [ ] **Step 3: Add `SECTION_HELP` under `SECTION_LABEL` in `labels.ts`**

After the `SECTION_LABEL` block (ends at line 81), add:

```ts
/**
 * What a section changes, under the item editor's section tabs. Each line follows the code:
 * Warm-ups drop their rest and stay out of volume and the effort guess (still in sets and time);
 * record cards are Main only; the ready warm-up weighs Main double.
 */
export const SECTION_HELP: Record<Section, string> = {
  warmup: "Easy sets to get warm, no rest between them. They stay out of your volume and effort.",
  main: "A move you're building. Its records show on Progress, and the ready warm-up is picked mostly for these.",
  accessory: "Extra work after Main, like core, grip or arms. No record cards on Progress.",
};
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx jest src/workout/__tests__/labels.test.ts`
Expected: PASS (1 test).

- [ ] **Step 5: Commit**

```bash
git add mobile/src/workout/labels.ts mobile/src/workout/__tests__/labels.test.ts
```

Commit with the `commit` skill. Intended message:

```
feat(templates): Add a help line per section

What Warm-up, Main and Accessory each change, for the item editor.

Changelog: Feature
```

---

### Task 2: The line under the item editor's section tabs

**Files:**
- Modify: `mobile/package.json`, `mobile/package-lock.json`
- Create: `mobile/src/test/render.ts`
- Create: `mobile/src/components/templates/SectionHelpLine.tsx`
- Modify: `mobile/src/components/templates/TemplateItemCard.tsx:944-953`
- Test: `mobile/src/components/templates/__tests__/SectionHelpLine.test.tsx`

- [ ] **Step 1: Add `test-renderer` as a devDependency**

Run: `npm install --save-dev test-renderer@1.3.0`
Expected: `package.json` devDependencies gain `"test-renderer": "^1.3.0"`. It is already in `node_modules` through
`jest-expo`, so nothing new downloads.

- [ ] **Step 2: Create the test helper `mobile/src/test/render.ts`**

```ts
import { act, type ReactElement } from "react";
import { createRoot, type Root, type TestNode } from "test-renderer";

/** Renders a component the way a test can read it: host views and text, no native code */
export const render = async (element: ReactElement) => {
  const root = createRoot();
  await act(async () => root.render(element));
  return root;
};

/** All the text under a node, nested Text joined */
export const textOf = (node: TestNode): string =>
  typeof node === "string" ? node : node.children.map(textOf).join("");

/** Taps the control with this accessibility label: a Pressable's host view answers onClick */
export const press = async (root: Root, label: string) => {
  const [control] = root.container.queryAll(n => n.props.accessibilityLabel === label);
  if (!control) throw new Error(`No control labelled "${label}"`);
  await act(async () => control.props.onClick({}));
};
```

- [ ] **Step 3: Write the failing test**

`mobile/src/components/templates/__tests__/SectionHelpLine.test.tsx`:

```tsx
import { describe, expect, it } from "@jest/globals";
import React, { act } from "react";
import { render, textOf } from "../../../test/render";
import { SECTION_HELP } from "../../../workout/labels";
import { SectionHelpLine } from "../SectionHelpLine";

describe("SectionHelpLine", () => {
  it("says what the picked section means", async () => {
    const root = await render(<SectionHelpLine section="main" />);
    expect(textOf(root.container)).toBe(SECTION_HELP.main);
  });

  it("follows the tabs to a new section", async () => {
    const root = await render(<SectionHelpLine section="main" />);
    await act(async () => root.render(<SectionHelpLine section="warmup" />));
    expect(textOf(root.container)).toBe(SECTION_HELP.warmup);
    await act(async () => root.render(<SectionHelpLine section="accessory" />));
    expect(textOf(root.container)).toBe(SECTION_HELP.accessory);
  });
});
```

- [ ] **Step 4: Run test to verify it fails**

Run: `npx jest src/components/templates/__tests__/SectionHelpLine.test.tsx`
Expected: FAIL with "Cannot find module '../SectionHelpLine'".

- [ ] **Step 5: Create `mobile/src/components/templates/SectionHelpLine.tsx`**

```tsx
import React from "react";
import type { Section } from "../../db/types";
import { SECTION_HELP } from "../../workout/labels";
import { P } from "../P";

/** Under the item editor's section tabs, whenever they show: what the picked section changes */
export const SectionHelpLine = ({ section }: { section: Section }) => (
  <P className="text-[13px] text-[#8e8e93]">{SECTION_HELP[section]}</P>
);
```

- [ ] **Step 6: Run test to verify it passes**

Run: `npx jest src/components/templates/__tests__/SectionHelpLine.test.tsx`
Expected: PASS (2 tests).

- [ ] **Step 7: Render it under the tabs in `TemplateItemCard.tsx`**

Add the import next to the other `./` imports (after `import { RepGoalTiles } from "./RepGoalTiles";`):

```tsx
import { SectionHelpLine } from "./SectionHelpLine";
```

Replace lines 944-953:

```tsx
            {!groupRow && !planningOnly && (
              <SlidingTabs
                options={optionsOf(SECTION_LABEL)}
                value={item.section as Section}
                // Warm-ups have no rest, so a move to Warm-up drops it
                onChange={section =>
                  onChange(section === "warmup" ? { section, restSec: null } : { section })
                }
              />
            )}
```

with:

```tsx
            {!groupRow && !planningOnly && (
              // The line sits closer to its tabs than the body's gap-4
              <View className="gap-2">
                <SlidingTabs
                  options={optionsOf(SECTION_LABEL)}
                  value={item.section as Section}
                  // Warm-ups have no rest, so a move to Warm-up drops it
                  onChange={section =>
                    onChange(section === "warmup" ? { section, restSec: null } : { section })
                  }
                />
                <SectionHelpLine section={item.section as Section} />
              </View>
            )}
```

(`View` is already imported from `react-native` on line 4.)

- [ ] **Step 8: Typecheck**

Run: `npx tsc --noEmit -p .`
Expected: no output.

- [ ] **Step 9: Commit**

```bash
git add mobile/package.json mobile/package-lock.json mobile/src/test/render.ts mobile/src/components/templates/SectionHelpLine.tsx mobile/src/components/templates/__tests__/SectionHelpLine.test.tsx mobile/src/components/templates/TemplateItemCard.tsx
```

Commit with the `commit` skill. Intended message:

```
feat(templates): Explain the picked section in the editor

A grey line under the item editor's section tabs says what Warm-up, Main or
Accessory changes. Adds test-renderer for the first component test.

Changelog: Feature
```

---

### Task 3: Section guide cards and slim add rows

**Files:**
- Create: `mobile/src/components/presets/SectionGuide.tsx`
- Test: `mobile/src/components/presets/__tests__/SectionGuide.test.tsx`

- [ ] **Step 1: Write the failing test**

```tsx
import { describe, expect, it, jest } from "@jest/globals";
import React from "react";
import { press, render, textOf } from "../../../test/render";
import { GUIDE_CARD, SectionGuide, SlimAddRow } from "../SectionGuide";

describe("SectionGuide", () => {
  it("shows the three section headers and their cards", async () => {
    const root = await render(<SectionGuide onAdd={() => {}} />);
    const text = textOf(root.container);
    for (const label of ["Warm-up", "Main", "Accessory"]) expect(text).toContain(label);
    for (const card of Object.values(GUIDE_CARD)) {
      expect(text).toContain(card.title);
      expect(text).toContain(card.body);
      expect(text).toContain(`＋ ${card.add}`);
    }
  });

  it("calls back with each card's section", async () => {
    const onAdd = jest.fn();
    const root = await render(<SectionGuide onAdd={onAdd} />);
    await press(root, "Add warm-up");
    await press(root, "Add exercise");
    await press(root, "Add accessory");
    expect(onAdd.mock.calls).toEqual([["warmup"], ["main"], ["accessory"]]);
  });
});

describe("SlimAddRow", () => {
  it("reads as the section's add and what it's for, and calls back on tap", async () => {
    const onPress = jest.fn();
    const root = await render(<SlimAddRow section="accessory" onPress={onPress} />);
    expect(textOf(root.container)).toBe("＋ Add accessory · extras at the end");
    await press(root, "Add accessory, extras at the end");
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("names Main by what it's for", async () => {
    const root = await render(<SlimAddRow section="main" onPress={() => {}} />);
    expect(textOf(root.container)).toBe("＋ Add exercise · the moves you're getting better at");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx jest src/components/presets/__tests__/SectionGuide.test.tsx`
Expected: FAIL with "Cannot find module '../SectionGuide'".

- [ ] **Step 3: Create `mobile/src/components/presets/SectionGuide.tsx`**

```tsx
import React from "react";
import { Pressable, View } from "react-native";
import type { Section } from "../../db/types";
import { SECTION_LABEL, SECTIONS } from "../../workout/labels";
import { P } from "../P";
import { SECTION_COLOR } from "../workout/SectionTimesCard";

/** What each section is for, on an empty preset's guide card; `add` is its button */
export const GUIDE_CARD: Record<Section, { title: string; body: string; add: string }> = {
  warmup: {
    title: "5–10 min to get warm",
    body: "Light moves for the joints you'll use. Add your Main moves first and a ready warm-up for them shows up here.",
    add: "Add warm-up",
  },
  main: {
    title: "The moves you're getting better at",
    body: "2–4 exercises, 3 hard sets each.",
    add: "Add exercise",
  },
  accessory: {
    title: "Extras at the end",
    body: "Smaller work like core, grip or arms. Optional, skip it on short days.",
    add: "Add accessory",
  },
};

/** "extras at the end": a card's title as the slim row's tail */
const slimHint = (section: Section) =>
  GUIDE_CARD[section].title[0].toLowerCase() + GUIDE_CARD[section].title.slice(1);

/** A section header as the preset page draws it: a dot, the label and a hairline, in its colour */
const GuideHeader = ({ section }: { section: Section }) => (
  <View className="flex-row items-center gap-2 pt-3">
    <View
      className="w-[7px] h-[7px] rounded-full"
      style={{ backgroundColor: SECTION_COLOR[section] }}
    />
    <P
      className="text-[13px] uppercase tracking-wider"
      fontFamily="Rubik-SemiBold"
      style={{ color: SECTION_COLOR[section] }}
      accessibilityRole="header"
    >
      {SECTION_LABEL[section]}
    </P>
    <View className="flex-1 h-px opacity-30" style={{ backgroundColor: SECTION_COLOR[section] }} />
  </View>
);

/**
 * An empty preset's three sections, each with a dashed card that says what goes in it and a button
 * that opens the picker for it. It draws its own headers: the page skips empty sections.
 */
export const SectionGuide = ({ onAdd }: { onAdd: (section: Section) => void }) => (
  <View className="gap-3">
    {SECTIONS.map(section => {
      const card = GUIDE_CARD[section];
      const color = SECTION_COLOR[section];
      return (
        <View key={section} className="gap-3">
          <GuideHeader section={section} />
          <View
            className="gap-1 p-4 rounded-2xl"
            style={{ borderWidth: 1.5, borderStyle: "dashed", borderColor: `${color}80` }}
          >
            <P className="text-[16px]" fontFamily="Rubik-Medium">
              {card.title}
            </P>
            <P className="text-[14px] text-[#a1a1a6]">{card.body}</P>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={card.add}
              onPress={() => onAdd(section)}
              className="self-start px-3.5 py-2 mt-2 rounded-full active:opacity-70"
              style={{ backgroundColor: `${color}26` }}
            >
              <P className="text-[15px]" fontFamily="Rubik-Medium" style={{ color }}>
                {`＋ ${card.add}`}
              </P>
            </Pressable>
          </View>
        </View>
      );
    })}
  </View>
);

/** While the guide runs, an empty Main or Accessory section: "＋ Add accessory · extras at the end" */
export const SlimAddRow = ({
  section,
  onPress,
}: {
  section: Exclude<Section, "warmup">;
  onPress: () => void;
}) => {
  const color = SECTION_COLOR[section];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${GUIDE_CARD[section].add}, ${slimHint(section)}`}
      onPress={onPress}
      className="items-center px-4 py-3 rounded-2xl active:opacity-70"
      style={{ borderWidth: 1.5, borderStyle: "dashed", borderColor: `${color}80` }}
    >
      <P className="text-[15px]" fontFamily="Rubik-Medium" style={{ color }} numberOfLines={1}>
        {`＋ ${GUIDE_CARD[section].add}`}
        <P className="text-[14px] text-[#8e8e93]">{` · ${slimHint(section)}`}</P>
      </P>
    </Pressable>
  );
};
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx jest src/components/presets/__tests__/SectionGuide.test.tsx`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add mobile/src/components/presets/SectionGuide.tsx mobile/src/components/presets/__tests__/SectionGuide.test.tsx
```

Commit with the `commit` skill. Intended message:

```
feat(presets): Add section guide cards and rows

Dashed cards that say what Warm-up, Main and Accessory are for, each with
its own add button, and the slim add row for an empty section.

Changelog: Feature
```

---

### Task 4: When the guide shows

**Files:**
- Create: `mobile/src/workout/guideState.ts`
- Test: `mobile/src/workout/__tests__/guideState.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "@jest/globals";
import { guideState } from "../guideState";

const row = { section: "main" };

describe("guideState", () => {
  it("shows the cards on an empty preset, guide done or not", () => {
    expect(guideState({ title: "Pull" }, [], false)).toBe("cards");
    expect(guideState({ title: "Pull" }, [], true)).toBe("cards");
  });

  it("shows the slim rows once it has an exercise, until the guide is done", () => {
    expect(guideState({ title: "Pull" }, [row], false)).toBe("slim");
    expect(guideState({ title: "Pull" }, [row], true)).toBeNull();
  });

  it("stays away from Rest, mobility routines and a preset named Warm-up", () => {
    for (const title of ["Rest", "Hips mobility", "Warm-up", "warm up"]) {
      expect(guideState({ title }, [], false)).toBeNull();
      expect(guideState({ title }, [row], false)).toBeNull();
    }
  });

  it("shows nothing before the preset loads", () => {
    expect(guideState(undefined, [], false)).toBeNull();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx jest src/workout/__tests__/guideState.test.ts`
Expected: FAIL with "Cannot find module '../guideState'".

- [ ] **Step 3: Create `mobile/src/workout/guideState.ts`**

```ts
import { isRestPreset } from "../utils/presets";
import { isMobilityPreset } from "./mobilityRoutines";
import { isWarmupName } from "./warmupRoutine";

/** "cards": an empty preset's section guide. "slim": its empty sections' add rows. */
export type GuideState = "cards" | "slim" | null;

/**
 * What the first workout guide shows on a preset page. Not on Rest, a mobility routine or a
 * preset named Warm-up. An empty preset always gets the cards; the slim rows last until the guide
 * is done (piece ②'s firstStart hint was seen).
 */
export const guideState = (
  preset: { title: string } | undefined,
  items: readonly unknown[],
  guideDone: boolean
): GuideState => {
  if (!preset || isRestPreset(preset) || isMobilityPreset(preset) || isWarmupName(preset.title))
    return null;
  if (!items.length) return "cards";
  return guideDone ? null : "slim";
};
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx jest src/workout/__tests__/guideState.test.ts`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add mobile/src/workout/guideState.ts mobile/src/workout/__tests__/guideState.test.ts
```

Commit with the `commit` skill. Intended message:

```
feat(presets): Decide when the workout guide shows

Cards on an empty preset, slim rows until the guide is done, nothing on
Rest, mobility routines or a preset named Warm-up.

Changelog: Feature
```

---

### Task 5: Guide cards on an empty preset

**Files:**
- Modify: `mobile/app/presets/[id].tsx` (imports near line 100; `pickTo` comment line 306; after line 1110; lines
  1258-1262, 1401, 1651)

No unit test: the screen isn't rendered in Jest. The emulator check in Task 9 covers it.

- [ ] **Step 1: Imports**

After `import { isWarmupName } from "../../src/workout/warmupRoutine";` (line 102), add:

```tsx
import { SectionGuide } from "../../src/components/presets/SectionGuide";
import { guideState } from "../../src/workout/guideState";
```

- [ ] **Step 2: Update the `pickTo` comment (line 306)**

Replace:

```tsx
  /** The section the picker adds to: Warm-up from its own add button, else the usual one */
```

with:

```tsx
  /**
   * The section the picker adds to: from a section's own add button (Warm-up's, the guide's), else
   * the usual one
   */
```

- [ ] **Step 3: Work out the guide and a picker opener**

Right after the `canAddWarmup` definition (lines 1109-1110), add:

```tsx
  // The first workout guide (roadmap 9 ④): section cards on an empty preset. Its slim rows come
  // with the firstStart hint, which ends the guide; until then it counts as done
  const guide = guideState(preset, items, true);
  const pickFor = (section: Section) => {
    setPickTo(section);
    setPicking(true);
  };
```

- [ ] **Step 4: Cards instead of the empty line**

Replace lines 1258-1262:

```tsx
          {sorted.length === 0 && (
            <P className="text-center text-[#a1a1a6]">
              No exercises yet. Without exercises this preset stays a plain calendar event.
            </P>
          )}
```

with:

```tsx
          {sorted.length === 0 &&
            (guide === "cards" ? (
              <Animated.View {...motion}>
                <SectionGuide onAdd={pickFor} />
              </Animated.View>
            ) : (
              // Rest, mobility routines and a Warm-up routine keep the plain line
              <P className="text-center text-[#a1a1a6]">
                No exercises yet. Without exercises this preset stays a plain calendar event.
              </P>
            ))}
```

- [ ] **Step 5: Hide the primary Add exercise while the cards show**

Replace line 1401:

```tsx
          {!placingItem && addButton}
```

with:

```tsx
          {/* Each guide card has its own add button */}
          {!placingItem && guide !== "cards" && addButton}
```

- [ ] **Step 6: Accessory suggestions read "Suggested for Core"**

Replace line 1651:

```tsx
            suggestFor={pickTo === "warmup" ? "Warm-up" : preset?.title}
```

with:

```tsx
            // Accessory (the guide's add) suggests core work, a name suggestedPatterns knows
            suggestFor={
              pickTo === "warmup" ? "Warm-up" : pickTo === "accessory" ? "Core" : preset?.title
            }
```

- [ ] **Step 7: Typecheck and tests**

Run: `npx tsc --noEmit -p .` → no output. `npx jest` → all suites pass.

- [ ] **Step 8: Commit**

```bash
git add "mobile/app/presets/[id].tsx"
```

Commit with the `commit` skill. Intended message:

```
feat(presets): Show section guide cards on empty presets

An empty preset shows a card per section with its own add button in place
of the "No exercises yet" line. Accessory's picker suggests core work.

Changelog: Feature
```

---

### Task 6: Training tab note while every workout is empty

**Files:**
- Modify: `mobile/src/workout/guideState.ts`
- Test: `mobile/src/workout/__tests__/guideState.test.ts`
- Modify: `mobile/app/(tabs)/presets.tsx` (imports, lines 163, 179-180, 250)

- [ ] **Step 1: Write the failing test**

In `guideState.test.ts`, change the import to `import { allWorkoutsEmpty, guideState } from "../guideState";` and
append:

```ts
describe("allWorkoutsEmpty", () => {
  const preset = (id: number, title: string, archived = false) => ({ id, title, archived });
  const starters = [preset(1, "Push"), preset(2, "Pull"), preset(3, "Legs"), preset(4, "Rest")];

  it("is true while every preset but Rest is empty", () => {
    expect(allWorkoutsEmpty(starters, new Map())).toBe(true);
    expect(allWorkoutsEmpty(starters, new Map([[4, 2]]))).toBe(true);
  });

  it("is false once any of them has an exercise", () => {
    expect(allWorkoutsEmpty(starters, new Map([[2, 1]]))).toBe(false);
  });

  it("leaves archived presets out, and is false with only Rest left", () => {
    expect(allWorkoutsEmpty([...starters, preset(5, "Old", true)], new Map([[5, 3]]))).toBe(true);
    expect(allWorkoutsEmpty([preset(4, "Rest")], new Map())).toBe(false);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx jest src/workout/__tests__/guideState.test.ts`
Expected: FAIL with "TypeError: (0 , _guideState.allWorkoutsEmpty) is not a function".

- [ ] **Step 3: Add `allWorkoutsEmpty` to `guideState.ts`**

Add the type import at the top:

```ts
import type { SelectPreset } from "../db/types";
```

and append:

```ts
/**
 * The Training tab's note: every visible preset other than Rest is still empty. False with no
 * such preset, where the note would point at nothing.
 */
export const allWorkoutsEmpty = (
  presets: Pick<SelectPreset, "id" | "title" | "archived">[],
  counts: ReadonlyMap<number, number>
) => {
  const workouts = presets.filter(p => !p.archived && !isRestPreset(p));
  return workouts.length > 0 && workouts.every(p => !counts.get(p.id));
};
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx jest src/workout/__tests__/guideState.test.ts`
Expected: PASS (7 tests).

- [ ] **Step 5: Show the note in `app/(tabs)/presets.tsx`**

After `import { weekDays } from "../../src/utils/week";` (line 24), add:

```tsx
import { allWorkoutsEmpty } from "../../src/workout/guideState";
```

After the `counts` state (line 163), add:

```tsx
  // The note below waits for the first count, or it would flash for everyone at each open
  const [countsLoaded, setCountsLoaded] = useState(false);
```

In `reload`, replace:

```tsx
    setPresets(nextPresets);
    setCounts(nextCounts);
```

with:

```tsx
    setPresets(nextPresets);
    setCounts(nextCounts);
    setCountsLoaded(true);
```

Replace line 250:

```tsx
          {ordered.length > 0 && <DayHeader days={days} todayIndex={todayIndex} />}
```

with:

```tsx
          {/* First workout guide: the starter presets stay empty until one is opened. Names none, so
            renamed or new presets don't make it wrong */}
          {countsLoaded && allWorkoutsEmpty(presets, counts) && (
            <P className="pt-1 pb-3 text-[14px] text-[#a1a1a6]">
              Each workout starts empty. Open one to add exercises. Rest marks a rest day on the
              calendar.
            </P>
          )}
          {ordered.length > 0 && <DayHeader days={days} todayIndex={todayIndex} />}
```

- [ ] **Step 6: Typecheck**

Run: `npx tsc --noEmit -p .`
Expected: no output.

- [ ] **Step 7: Commit**

```bash
git add mobile/src/workout/guideState.ts mobile/src/workout/__tests__/guideState.test.ts "mobile/app/(tabs)/presets.tsx"
```

Commit with the `commit` skill. Intended message:

```
feat(presets): Note that every workout starts empty

While every preset but Rest has no exercises, the Training tab says to
open one and add exercises.

Changelog: Feature
```

---

### Task 7: Slim add rows until the guide is done

Needs piece ②'s `src/settings/hintsSeen.ts` (see Order at the top).

**Files:**
- Modify: `mobile/app/presets/[id].tsx` (imports; the `guide` line from Task 5; the section loop, lines 1266-1269 and
  after the add-warm-up block at 1346-1372)

- [ ] **Step 1: Imports**

Change the Task 5 import to:

```tsx
import { SectionGuide, SlimAddRow } from "../../src/components/presets/SectionGuide";
```

and add:

```tsx
import { isHintSeen } from "../../src/settings/hintsSeen";
```

- [ ] **Step 2: The guide ends with the firstStart hint**

Replace the Task 5 lines:

```tsx
  // The first workout guide (roadmap 9 ④): section cards on an empty preset. Its slim rows come
  // with the firstStart hint, which ends the guide; until then it counts as done
  const guide = guideState(preset, items, true);
```

with:

```tsx
  // The first workout guide (roadmap 9 ④): section cards on an empty preset, then slim add rows in
  // its empty sections until the firstStart hint is seen (closed, or Start workout tapped)
  const guide = guideState(preset, items, isHintSeen("firstStart"));
```

- [ ] **Step 3: The loop renders an empty section that has a slim row**

Replace lines 1266-1269:

```tsx
            const inSection = sorted.filter(i => i.section === section);
            const addWarmup = section === "warmup" && canAddWarmup;
            // While placing a copy, an empty section shows too, for its slot; Warm-up for its button
            if (!inSection.length && !placingItem && !addWarmup) return [];
```

with:

```tsx
            const inSection = sorted.filter(i => i.section === section);
            const addWarmup = section === "warmup" && canAddWarmup;
            // While the guide runs, an empty Main or Accessory shows a slim add row (Warm-up keeps its
            // own button and ready warm-up); not in select mode or while placing a copy
            const slimSection =
              guide === "slim" &&
              section !== "warmup" &&
              !inSection.length &&
              !selectMode &&
              !placingItem
                ? section
                : null;
            // While placing a copy, an empty section shows too, for its slot; Warm-up for its button
            if (!inSection.length && !placingItem && !addWarmup && !slimSection) return [];
```

- [ ] **Step 4: Render the slim row**

Right after the add-warm-up block, which ends with:

```tsx
                          ＋ Add warm-up
                        </P>
                      </Pressable>
                    </Animated.View>,
                  ]
                : []),
```

and before `...(placingItem`, add:

```tsx
              ...(slimSection
                ? [
                    <Animated.View key={`slim-${section}`} {...motion}>
                      <SlimAddRow section={slimSection} onPress={() => pickFor(slimSection)} />
                    </Animated.View>,
                  ]
                : []),
```

- [ ] **Step 5: Typecheck and tests**

Run: `npx tsc --noEmit -p .` → no output. `npx jest` → all suites pass.

- [ ] **Step 6: Commit**

```bash
git add "mobile/app/presets/[id].tsx"
```

Commit with the `commit` skill. Intended message:

```
feat(presets): Show slim add rows during the guide

Once a preset has an exercise, its empty Main or Accessory section shows a
slim add row until the firstStart hint is seen.

Changelog: Feature
```

---

### Task 8: The first-Start coach mark

Needs piece ②'s `CoachMark`, `useHint`, `hintsSeen` and `workout/hints.ts`.

**Files:**
- Modify: `mobile/app/presets/[id].tsx` (imports; the scroll handler, lines 325-328; the Start button, lines
  1403-1427; the end of the screen, line 1876)

No unit test: `useHint`'s rules are ②'s and tested there, and the screen isn't rendered in Jest. Task 9 checks it on
the emulator.

- [ ] **Step 1: Check ②'s hint text export**

Open `mobile/src/workout/hints.ts` and find the `firstStart` entry (title "Ready to go"). The code below reads it as
`HINTS.firstStart.title` and `HINTS.firstStart.body`. If ② named the export or fields differently, use its names in
Steps 2 and 6.

- [ ] **Step 2: Imports**

Next to the Task 7 `hintsSeen` import, change it and add:

```tsx
import { CoachMark } from "../../src/components/hints/CoachMark";
import { useHint } from "../../src/components/hints/useHint";
import { isHintSeen, markHintSeen } from "../../src/settings/hintsSeen";
import { HINTS } from "../../src/workout/hints";
```

- [ ] **Step 3: The hint, and a scroll handler that closes it unseen**

Replace lines 325-328:

```tsx
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler(e => {
    scrollY.value = e.contentOffset.y;
  });
```

with:

```tsx
  const scrollY = useSharedValue(0);
  // The first Start (roadmap 9 ④): a coach mark on Start workout, once, on a preset with a Main
  // exercise. Not on Rest, or a mobility routine, whose Start opens the guided timer instead
  const startHintReady =
    !!preset &&
    !isRestPreset(preset) &&
    !isMobilityPreset(preset) &&
    !selectMode &&
    !placing &&
    items.some(i => i.section === "main");
  const firstStart = useHint("firstStart", startHintReady);
  // A Main row can arrive while Start is already on screen (moved from Accessory): measure then too
  useEffect(() => {
    if (startHintReady) firstStart.measure();
  }, [startHintReady]);
  // Piece ②'s rules: a scroll closes it unseen; once the list rests it measures again
  const hintOpen = useSharedValue(false);
  useEffect(() => {
    hintOpen.value = firstStart.show;
  }, [firstStart.show]);
  const settleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hintMoving = () => {
    if (settleTimer.current) clearTimeout(settleTimer.current);
    firstStart.dismiss();
  };
  // After a drag, wait: a fling's momentum starts right after and cancels this
  const hintSettled = () => {
    if (settleTimer.current) clearTimeout(settleTimer.current);
    settleTimer.current = setTimeout(() => firstStart.measure(), 150);
  };
  useEffect(
    () => () => {
      if (settleTimer.current) clearTimeout(settleTimer.current);
    },
    []
  );
  const onScroll = useAnimatedScrollHandler({
    onScroll: e => {
      scrollY.value = e.contentOffset.y;
      if (hintOpen.value) {
        hintOpen.value = false;
        runOnJS(hintMoving)();
      }
    },
    onMomentumBegin: () => {
      runOnJS(hintMoving)();
    },
    onEndDrag: () => {
      runOnJS(hintSettled)();
    },
    onMomentumEnd: () => {
      runOnJS(hintSettled)();
    },
  });
```

(`selectMode`, `placing`, `items` and `preset` are all defined above line 325; `isRestPreset`, `isMobilityPreset`,
`runOnJS`, `useSharedValue`, `useEffect` and `useRef` are already imported.)

- [ ] **Step 4: The Start button is the hint's target, and starting marks it seen**

Replace lines 1403-1427:

```tsx
          {!selectMode && !placingItem && items.length > 0 && preset && (
            <View className="mt-3">
              <RealButton
                icon="play"
                title="Start workout"
                color={preset?.color}
                onPress={async () => {
                  if (!preset || starting.current) return;
                  starting.current = true;
                  if (!(await ensureNoActiveWorkout(reloadWorkoutStatus))) {
                    starting.current = false;
                    return;
                  }
                  const { workoutId } = await startWorkoutNow(preset, presets);
                  reloadEvents();
                  reloadWorkoutStatus();
                  // A mobility routine opens straight in the guided timer, as Play does
                  if (isMobilityPreset(preset))
                    router.replace({
                      pathname: "/workout/[id]",
                      params: { id: workoutId, play: "main" },
                    });
                  else router.replace(`/workout/${workoutId}`);
                }}
              />
```

with:

```tsx
          {!selectMode && !placingItem && items.length > 0 && preset && (
            // Measured on every move: rows added or opened above push the button around
            <View className="mt-3" onLayout={() => firstStart.measure()}>
              <View ref={firstStart.targetRef} collapsable={false}>
                <RealButton
                  icon="play"
                  title="Start workout"
                  color={preset?.color}
                  onPress={async () => {
                    if (!preset || starting.current) return;
                    starting.current = true;
                    if (!(await ensureNoActiveWorkout(reloadWorkoutStatus))) {
                      starting.current = false;
                      return;
                    }
                    const { workoutId } = await startWorkoutNow(preset, presets);
                    // Starting ends the first workout guide; marked now, as the unmount after
                    // router.replace only dismisses the hint
                    markHintSeen("firstStart");
                    reloadEvents();
                    reloadWorkoutStatus();
                    // A mobility routine opens straight in the guided timer, as Play does
                    if (isMobilityPreset(preset))
                      router.replace({
                        pathname: "/workout/[id]",
                        params: { id: workoutId, play: "main" },
                      });
                    else router.replace(`/workout/${workoutId}`);
                  }}
                />
              </View>
```

(The `estimateMs` line and the closing `</View>` that follow stay as they are.)

- [ ] **Step 5: Typecheck**

Run: `npx tsc --noEmit -p .`
Expected: no output. If `targetRef`'s type doesn't fit `View`'s `ref`, match it to what ②'s `useHint` returns
rather than casting.

- [ ] **Step 6: Render the coach mark**

Replace line 1876:

```tsx
      {!picking && toastView}
```

with:

```tsx
      {!picking && toastView}
      {/* In the screen's own tree, over the list (piece ② Hosts) */}
      {firstStart.show && firstStart.anchor && (
        <CoachMark
          anchor={firstStart.anchor}
          title={HINTS.firstStart.title}
          body={HINTS.firstStart.body}
          action={{ label: "Got it", onPress: firstStart.close }}
          onClose={firstStart.close}
        />
      )}
```

- [ ] **Step 7: Typecheck and tests**

Run: `npx tsc --noEmit -p .` → no output. `npx jest` → all suites pass.

- [ ] **Step 8: Commit**

```bash
git add "mobile/app/presets/[id].tsx"
```

Commit with the `commit` skill. Intended message:

```
feat(presets): Add the first Start coach mark

On the first preset with a Main exercise, Start workout gets the
firstStart hint. Closing it or starting a workout marks it seen, which
ends the guide's slim rows.

Changelog: Feature
```

---

### Task 9: Full check and emulator

- [ ] **Step 1:** From `mobile/`: `npx tsc --noEmit -p .` → no output; `npx jest` → all suites pass.
- [ ] **Step 2:** Run the app with the `run-impulse` skill, Metro from this checkout. A fresh install clears the
  emulator's data: ask the user before wiping it.
- [ ] **Step 3:** On the emulator, fresh install (from the spec's Testing section):
  - Open Pull and see the three cards.
  - Add an exercise from the Main card and see the Accessory slim row.
  - The item editor shows its line under the tabs.
  - Start workout shows the `firstStart` hint once.
  - After that, the slim rows are gone.
  - The Workouts tab note (the Training tab's Presets list) shows before the first exercise is added and not after.
