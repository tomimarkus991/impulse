# Exercise Groups and Progression Suggestions UI Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers-extended-cc:subagent-driven-development (if subagents available) or superpowers-extended-cc:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking. Per the user's standing preference: no per-task reviews, one review after all tasks.

**Goal:** Build the screens for spec 20 (exercise groups) and spec 22 (progression suggestions) on top of their merged data layers, as picked in the 2026-12-18 mockups.

**Architecture:** The data layers exist and are tested: `mobile/src/db/exerciseGroups.ts` (groups, sync, loaders) and `mobile/src/db/stepSuggestions.ts` + `stepSuggestion` in `mobile/src/workout/progression.ts`. This plan adds pure helpers (layout moves with group blocks, guardrail coverage, finish-page "Next time" lines) test first, then wires them into the routine editor, the exercise library, a new group page, the workout card, the finish page and the editor marker. No schema or migration changes.

**Tech Stack:** Expo / React Native, expo-router, NativeWind (Tailwind classes), drizzle-orm on expo-sqlite, Jest. Font Rubik via the `P` component. Run everything from `mobile/`.

**Specs:** `docs/superpowers/specs/2026-12-18-exercise-groups-design.md` (section 4 holds the picked screens) and `docs/superpowers/specs/2026-12-18-progression-suggestions-design.md` (section 2).

**Colours:** group purple `#BF5AF2` (border `rgba(191,90,242,0.45)`, tint `rgba(191,90,242,0.07)`, tile `rgba(191,90,242,0.18)`); suggestion green `#30D158` (strip `rgba(48,209,88,0.12)`). Cards `#2c2c2b`, buttons `#3a3a39`, muted text `#a1a1a6`, primary `#0A84FF`.

**Commits:** use the `commit` skill (`/commit`) for every commit: `type(scope): Subject` with a capital letter and 3+ words, body ending in a `Changelog: Feature|Fix|Refactor` line, no Co-authored-by.

**Checks after every task:** `npx tsc --noEmit` clean and `npx jest <touched tests>` green. Full `npx jest` at the end.

---

## Decisions this plan makes (not in the specs; flagged to the user)

1. **Group rows can't be selected in select mode, and can't be swiped away.** Their sets, targets and order belong to the group; bulk edit, superset, move/copy and remove on them would fight the sync. They're changed one at a time (Edit) or from the group page, and leave the routine through the block's ⋯ → Remove from routine. The open card's Remove button is hidden for them too.
2. **The toast after a group row edit** reads "Changes Physio in 3 routines" when the group is in 2+ routines, and "Changes the Physio group" when only this one.
3. **A step suggestion with several ladders** (`steps.length > 1`): Use opens a small menu (`PopoverMenu`) with one entry per step.
4. **Undo for group edits** uses `snapshotGroupTx` / `restoreGroupSnapshotTx` (`exerciseGroups.ts:564-582`), not `restoreTemplateItems`, which would only put back this routine's rows.

---

## File map

| File | Change |
|---|---|
| `mobile/src/db/exerciseGroups.ts` | New `snapshotGroup` / `restoreGroupSnapshot` wrappers |
| `mobile/src/workout/startRows.ts` (exists) | Add `startRowsFor`, shared by the workout screen and the finish page |
| `mobile/src/workout/templateLayout.ts` | `LayoutItem.groupId?`; plain rows hop over a group block; `moveInGroup`, `moveBlock`, `canMoveBlock` |
| `mobile/src/workout/__tests__/templateLayout.test.ts` | Tests for the above |
| `mobile/src/workout/groupSelection.ts` (new) | `canSaveAsGroup(items, ids)` and the toast text `groupChangeText` |
| `mobile/src/workout/__tests__/groupSelection.test.ts` (new) | Tests |
| `mobile/src/components/templates/GroupBlock.tsx` (new) | The framed block: header, arrows, ⋯, children |
| `mobile/src/components/groups/NameSheet.tsx` (new) | Name input sheet (Save as group, New group, Rename) |
| `mobile/src/components/groups/GroupList.tsx` (new) | Groups by section as cards; used by the library and the picker |
| `mobile/src/components/groups/AddToRoutinesSheet.tsx` (new) | Checkbox list of routines |
| `mobile/app/groups/[id].tsx` (new) | A group's page |
| `mobile/app/_layout.tsx:214` | `Stack.Screen name="groups/[id]"` |
| `mobile/app/exercises.tsx` | Exercises / Groups switch |
| `mobile/src/components/exercises/ExercisePicker.tsx` | Optional Groups switch (`groups` + `onPickGroup` props) |
| `mobile/app/presets/[id].tsx` | Group-aware writes, blocks, Group select action, picker groups, step marker |
| `mobile/src/workout/guardrails/guarded.ts` (new) | `guardedExerciseIds(...)` |
| `mobile/src/workout/guardrails/__tests__/guarded.test.ts` (new) | Tests |
| `mobile/src/workout/nextTime.ts` (new) | `nextTimeLines(...)` for the finish page |
| `mobile/src/workout/__tests__/nextTime.test.ts` (new) | Tests |
| `mobile/src/components/workout/StepStrip.tsx` (new) | The 1B strip |
| `mobile/src/components/workout/ExerciseCard.tsx` | Renders `StepStrip`; new handlers in its handler object |
| `mobile/app/workout/[id].tsx` | Computes the suggestion per card; Use / Not yet |
| `mobile/src/components/workout/FinishPage.tsx` | "Next time" section |
| `mobile/src/components/templates/TemplateItemCard.tsx` | `stepHint` prop (green marker where `targetHint` sits); `groupRow` and `planningOnly` props |
| `mobile/src/components/ui/Icon.tsx` | A new group glyph (the set is the app's own SVGs; there is no `layers`) |

---

## Part A — Spec 20, exercise groups

### Task 1: Layout moves that respect group blocks

**Files:**
- Modify: `mobile/src/workout/templateLayout.ts`
- Test: `mobile/src/workout/__tests__/templateLayout.test.ts`

Rules:
- `LayoutItem` gets `groupId?: string | null`. A group's rows in one routine are consecutive in their section (the sync guarantees it, `exerciseGroups.ts:102-107`).
- `moveItem` / `moveAcross` on a **plain** row: when the neighbour in that direction is a group row, the plain row hops over the whole block (it takes the block's far edge position; the block shifts by one). Crossing sections stays as today.
- `moveAcross` on a **group** row returns `[]` (group rows reorder through `moveInGroup`).
- `moveInGroup(items, id, dir)`: the group's row ids in their new order, or `null` at the block's edge. The caller passes the matching `groupItemId`s to `reorderGroupItems`.
- `moveBlock(items, groupId, dir)`: `LayoutChange[]` that swap the whole block with the neighbouring unit in the same section (a plain card, a superset card, or another group block). `[]` at the section's edge; a block never leaves its section. `canMoveBlock` = `moveBlock(...).length > 0`.

- [ ] **Step 1: Write the failing tests**

```ts
import { canMove, moveAcross, moveBlock, moveInGroup } from "../templateLayout";

const row = (id: string, position: number, groupId: string | null = null, section = "accessory") => ({
  id, position, section, supersetGroup: null, groupId,
});
// a(plain) [g1 g2 g3](group P) b(plain)
const items = [row("a", 0), row("g1", 1, "P"), row("g2", 2, "P"), row("g3", 3, "P"), row("b", 4)];
const order = (changes: { id: string; position: number }[]) => {
  const pos = new Map(items.map(i => [i.id, i.position]));
  changes.forEach(c => pos.set(c.id, c.position));
  return [...pos.entries()].sort((x, y) => x[1] - y[1]).map(([id]) => id);
};

describe("group blocks in the layout", () => {
  it("a plain row moving down hops over the whole block", () => {
    expect(order(moveAcross(items, "a", 1))).toEqual(["g1", "g2", "g3", "a", "b"]);
  });
  it("a plain row moving up hops over the whole block", () => {
    expect(order(moveAcross(items, "b", -1))).toEqual(["a", "b", "g1", "g2", "g3"]);
  });
  it("a group row has no layout move of its own", () => {
    expect(moveAcross(items, "g2", 1)).toEqual([]);
    expect(canMove(items, "g2", -1)).toBe(false);
  });
  it("moveInGroup reorders inside the block and stops at its edges", () => {
    expect(moveInGroup(items, "g1", 1)).toEqual(["g2", "g1", "g3"]);
    expect(moveInGroup(items, "g1", -1)).toBeNull();
    expect(moveInGroup(items, "g3", 1)).toBeNull();
  });
  it("moveBlock swaps the block with the card next to it", () => {
    expect(order(moveBlock(items, "P", -1))).toEqual(["g1", "g2", "g3", "a", "b"]);
    expect(order(moveBlock(items, "P", 1))).toEqual(["a", "b", "g1", "g2", "g3"]);
  });
  it("moveBlock stops at the section's edge", () => {
    const top = [row("g1", 0, "P"), row("g2", 1, "P"), row("a", 2)];
    expect(moveBlock(top, "P", -1)).toEqual([]);
  });
  it("moveBlock swaps two blocks whole", () => {
    const two = [row("p1", 0, "P"), row("p2", 1, "P"), row("q1", 2, "Q"), row("q2", 3, "Q")];
    const pos = new Map(two.map(i => [i.id, i.position]));
    moveBlock(two, "P", 1).forEach(c => pos.set(c.id, c.position));
    expect([...pos.entries()].sort((x, y) => x[1] - y[1]).map(([id]) => id)).toEqual(["q1", "q2", "p1", "p2"]);
  });
  it("a superset member still swaps with its partner, and hops a block whole", () => {
    const ss = [
      { ...row("s1", 0), supersetGroup: "A" },
      { ...row("s2", 1), supersetGroup: "A" },
      row("g1", 2, "P"),
      row("g2", 3, "P"),
    ];
    const pos = (changes: { id: string; position: number }[]) => {
      const m = new Map(ss.map(i => [i.id, i.position]));
      changes.forEach(c => m.set(c.id, c.position));
      return [...m.entries()].sort((x, y) => x[1] - y[1]).map(([id]) => id);
    };
    expect(pos(moveAcross(ss, "s1", 1))).toEqual(["s2", "s1", "g1", "g2"]);
    expect(pos(moveAcross(ss, "s2", 1))).toEqual(["s1", "g1", "g2", "s2"]);
  });
});
```

- [ ] **Step 2: Run and see it fail** — `npx jest src/workout/__tests__/templateLayout.test.ts -t "group blocks"`. Expected: FAIL (`moveBlock` / `moveInGroup` not exported).

- [ ] **Step 3: Implement.** Add `groupId?: string | null` to `LayoutItem` and keep it out of `pick` (changes never write `groupId`). Build a `units(items, section)` helper: sorted section rows split into units, where consecutive rows with the same non-null `groupId` form one unit and **every other row is its own unit** (supersets keep moving row by row, as `moveItem` does today, `templateLayout.ts:88-99`). `moveItem` for a plain row (superset members included): find its unit index, swap with the neighbouring unit, renumber the section `0..n-1` and return only the rows whose position changed. `moveBlock`: the same swap for the group's unit. `moveInGroup`: the group's rows in order with the target swapped with its neighbour, `null` at the edges. `moveAcross` returns `[]` early for a row with a `groupId`. Existing tests must still pass (rows without `groupId` behave as before).

- [ ] **Step 4: Run** `npx jest src/workout/__tests__/templateLayout.test.ts`. Expected: all PASS.

- [ ] **Step 5: Commit** (`/commit`, e.g. `feat(groups): Move group blocks as one unit`).

### Task 2: Save-as-group rules and toast text

**Files:**
- Create: `mobile/src/workout/groupSelection.ts`
- Test: `mobile/src/workout/__tests__/groupSelection.test.ts`

- [ ] **Step 1: Write the failing tests**

```ts
import { canSaveAsGroup, groupChangeText } from "../groupSelection";

const r = (id: string, section = "accessory", groupId: string | null = null, presetId = 1) =>
  ({ id, section, groupId, presetId });

describe("canSaveAsGroup", () => {
  it("needs at least one selected row", () => expect(canSaveAsGroup([r("a")], [])).toBe(false));
  it("takes rows of one section", () => expect(canSaveAsGroup([r("a"), r("b")], ["a", "b"])).toBe(true));
  it("refuses rows from two sections", () =>
    expect(canSaveAsGroup([r("a"), r("b", "main")], ["a", "b"])).toBe(false));
  it("refuses a row already in a group", () =>
    expect(canSaveAsGroup([r("a"), r("b", "accessory", "G")], ["a", "b"])).toBe(false));
});

describe("groupChangeText", () => {
  it("names the routines when 2 or more share it", () =>
    expect(groupChangeText("Physio", 3)).toBe("Changes Physio in 3 routines"));
  it("names the group alone when only this routine has it", () =>
    expect(groupChangeText("Physio", 1)).toBe("Changes the Physio group"));
});
```

- [ ] **Step 2: Run** `npx jest src/workout/__tests__/groupSelection.test.ts`. Expected: FAIL (module missing).
- [ ] **Step 3: Implement** both functions (mirror the throw rules of `createGroupFromRows`, `exerciseGroups.ts:313-319`; that function also checks supersets, so the UI still catches its throw and shows the message as a toast).
- [ ] **Step 4: Run** again. Expected: PASS.
- [ ] **Step 5: Commit** (`feat(groups): Add save as group rules`).

### Task 3: Group-aware writes in the routine editor

**Files:**
- Modify: `mobile/app/presets/[id].tsx` (`change` at ~694, `removeOne` at ~677, `writeEach` at ~582, the move handlers, select mode, the swipeable at ~888)

- [ ] **Step 1:** Load `loadRoutineGroups(presetId)` (`exerciseGroups.ts:656`) on each reload into `routineGroups: Map<groupId, {name, section, routineCount}>`.
- [ ] **Step 2: `change(item, changes)`:** for `item.groupId`, take a group snapshot first (wrap `snapshotGroupTx` in a small exported `snapshotGroup(groupId)` in `exerciseGroups.ts` that runs it in `db.transaction`, plus `restoreGroupSnapshot(snapshot)` around `restoreGroupSnapshotTx` + `markDataChanged`). Then call `updateRoutineRow(item.id, changes)` instead of `updateTemplateItem` and reload. Only when a planning field changed (`exerciseId`, `sets`, `targetMin`, `targetMax`, `restSec`, `note`, `supersetGroup`, `timed`; kg and bands stay on this row, `exerciseGroups.ts:499-516`) show a toast `groupChangeText(name, routineCount)` with Undo → `restoreGroupSnapshot`, wired into the existing `undoToast` / `dismissUndo` refs so the next edit ends it. A section change on a group row is refused (the section belongs to the group; hide the section field in the open card for group rows by passing a new `groupRow` prop to `TemplateItemCard` that hides the section tabs, `TemplateItemCard.tsx:809-817`).
- [ ] **Step 3: Arrows.** Pass `groupId` into the layout items. For a group row: `canMoveUp/Down` come from `moveInGroup(...) !== null`, and `onMove` calls `reorderGroupItems(groupId, ids.map(id => itemsById.get(id)!.groupItemId!))` (`itemsById` is a new `Map` of `items` by id), then reload and show the group toast. Plain rows keep `moveAcross` (now hopping blocks).
- [ ] **Step 4: Select and swipe.** `selectable={!item.groupId && item.id !== copySource}` and the swipeable's `enabled` is false for group rows. "Select all" in a section header skips group rows. Bulk edit and rest-for-all (`writeEach`) skip group rows; `resting` excludes them. The open card's Remove button (`TemplateItemCard.tsx:840-847`, `onRemove` → `removeOne`) is hidden for group rows by the same `groupRow` prop: deleting one copy row would come back at the next sync. "Copy to…" stays (`copyItems` clears `groupId`, `src/workout/copyItems.ts:39-40`). The ready warm-up suggestion before an exercise (`slotBefore`, ~395) goes before the block, not inside it, when the exercise is a group row.
- [ ] **Step 5:** `npx tsc --noEmit`. Expected: clean. `npx jest src/db/__tests__/exerciseGroupsDb.test.ts`. Expected: PASS.
- [ ] **Step 6: Commit** (`feat(groups): Route routine editor edits through groups`).

### Task 4: The group block in the routine editor (option A)

**Files:**
- Create: `mobile/src/components/templates/GroupBlock.tsx`
- Modify: `mobile/app/presets/[id].tsx` (`inSection.flatMap` at ~867)

- [ ] **Step 1: `GroupBlock`** props: `name`, `routineCount`, `canMoveUp`, `canMoveDown`, `onMove(dir)`, `onEditGroup`, `onRemove`, `children`. Look: `View` with `borderWidth: 1.5`, `borderColor: rgba(191,90,242,0.45)`, `backgroundColor: rgba(191,90,242,0.07)`, `borderRadius: 22`, `padding: 8`, `gap: 6`. Header row: purple group icon (add a new `group` glyph to `src/components/ui/Icon.tsx`, a 2×2 grid of rounded squares in the set's stroke style), name in Rubik-SemiBold 15, " · in N routines" in `#a1a1a6` 13, then two horizontal arrow keys `w-10 h-8 rounded-[9px] bg-[#3a3a39]` (same as the card's, `TemplateItemCard.tsx:784-805`) and a `⋯` key. `PopoverMenu` is a screen-level menu (absoluteFill, fixed top, `src/components/ui/PopoverMenu.tsx:26-47`) and each item needs an `icon`, so the block only calls `onMenu()` and the editor keeps `groupMenuFor` state and renders one `PopoverMenu` at screen level with "Edit group" (`router.push(\`/groups/${id}\`)`) and "Remove from routine" (danger).
- [ ] **Step 2: Render.** In the section's `flatMap`, collect consecutive rows with the same `groupId` into one `GroupBlock` holding their existing `TemplateItemCard`s. Block arrows call `applyLayout(moveBlock(layout, groupId, dir))` (`app/presets/[id].tsx:522-528`). Remove from routine → `removeGroupFromRoutine(groupId, presetId)` through `withUndo` with **every row of that section** as the snapshot: the removal renumbers the rest of the section (`exerciseGroups.ts:475-478`), so restoring only the block would leave clashing positions. Each card inside a block still reports its y to `cardLayout` (scroll-to-card and the pinned open header, ~282-290 and ~884): add the block's own y, its padding (8) and header height, measured with the block's `onLayout`.
- [ ] **Step 3:** `npx tsc --noEmit`. Expected: clean.
- [ ] **Step 4: Commit** (`feat(groups): Show groups as framed blocks in routines`).

### Task 5: Save as group from the select bar

**Files:**
- Create: `mobile/src/components/groups/NameSheet.tsx`
- Modify: `mobile/app/presets/[id].tsx` (select bar at ~1116-1158, `BarAction` at ~127)

- [ ] **Step 1: `NameSheet`** inside the existing `Sheet`: title, a one-line subtitle, a `TextInput` styled like the app's other name inputs (see `PresetEditForm`), helper text, and a full-width primary `RealButton`. Props: `title`, `subtitle`, `initial`, `button`, `onSave(name)`. Trims; disabled when empty.
- [ ] **Step 2:** Add a fifth `BarAction` "Group" between Superset and Move / copy, purple when enabled (`RealButtonVariant` has no such variant, `RealButton.tsx:13`; pass `color="#BF5AF2"` the way the Start workout button does), disabled unless `canSaveAsGroup(items, selected)`. Update `BarAction`'s doc comment ("one of five"). It opens `NameSheet` with title "New group", subtitle "<names> · <Section>", helper "Edits to these rows will change every routine the group is in.", button "Save group".
- [ ] **Step 3:** On save: `createGroupFromRows(name, sortedSelectedIds)` in a try/catch (show the error message as a toast), then `endSelectMode()`, reload.
- [ ] **Step 4:** `npx tsc --noEmit`. Expected: clean.
- [ ] **Step 5: Commit** (`feat(groups): Save selected rows as a group`).

### Task 6: Groups switch in the exercise library

**Files:**
- Create: `mobile/src/components/groups/GroupList.tsx`
- Modify: `mobile/app/exercises.tsx`, `mobile/app/_layout.tsx:214`

- [ ] **Step 1: `GroupList`** props: `groups: GroupSummary[]`, `names: Map<exerciseId, name>`, `onPress(groupId)`. Groups by section in `SECTIONS` order with the section header style of the editor (`text-[13px] uppercase tracking-wider text-[#a1a1a6]`). Card: `rounded-[18px] bg-[#2c2c2b]`, 34px purple tile, name 17px, exercise names joined by ", " (one line), then "N exercises · in N routines" or "· not in a routine yet", chevron. Empty state: one centred muted line "No groups yet. Select rows in a routine and tap Group, or tap New."
- [ ] **Step 2: Switch.** In `exercises.tsx` add a two-segment control under the header (`bg-[#2c2c2b] rounded-[11px] p-[3px]`, active `bg-[#4a4a49]`). Exercises shows today's picker; Groups shows `GroupList` from `loadGroups()` (reload on focus). The header's "New" makes an exercise on the Exercises tab, and on the Groups tab opens `NameSheet` ("New group") → `createGroup(name)` → `router.push(\`/groups/${id}\`)`.
- [ ] **Step 3:** Add `<Stack.Screen name="groups/[id]" options={{ headerShown: false }} />` after `presets/[id]` in `_layout.tsx`.
- [ ] **Step 4:** `npx tsc --noEmit`. Expected: clean.
- [ ] **Step 5: Commit** (`feat(groups): Add groups switch to exercise library`).

### Task 7: A group's page

**Files:**
- Create: `mobile/app/groups/[id].tsx`

- [ ] **Step 1: Layout** (follow `app/exercises.tsx`: `SafeAreaView`, `ScreenHeader` with back and a `⋯` right button). Body in a `ScrollView`: section chip (`rounded-[10px] bg-[#2c2c2b] px-2.5 py-1.5`, "Accessory ▾") opening a `PopoverMenu` of `SECTIONS` → `setGroupSection`. "EXERCISES" header, then one `TemplateItemCard` per group item. Adapt an item to the card with a mapper `asCardItem(item)` that fills the template-only fields (`presetId: 0`, `position`, `section: group.section`, `loadKg: null`, `setLoadsKg: null`, `bandIds: null`, stamps null, `groupId`, `groupItemId: item.id`). Check `SelectTemplateItem` in `src/db/types.ts` for the exact field list. Hide kg and bands in these cards (they're per routine): pass `planningOnly` to `TemplateItemCard`, which hides the kg/bands block, the section tabs and "Copy to…" (implies `groupRow`).
- [ ] **Step 2: Row actions.** `onChange` → `updateGroupItem(item.id, planningFieldsOnly(changes))`; arrows → `reorderGroupItems`; remove → `removeGroupItem`; "+ Add exercise" (dashed `rounded-2xl` button like the editor's add slot at `app/presets/[id].tsx:996-1010`) opens `ExercisePicker` in a `Sheet` → `addGroupItems(groupId, [{ exerciseId, sets: 3, targetMin: null, targetMax: null, restSec: null, note: null, supersetGroup: null, timed: false }])`. These fixed defaults are deliberate: the editor's add handler uses `startSetup` with a routine and kg, which a group page doesn't have. The user sets targets in the card that opens.
- [ ] **Step 3: Routines.** "IN N ROUTINES" header and one row per `detail.routines` (colour dot, title, muted "Remove" on the right → `removeGroupFromRoutine(groupId, routine.id)`). Tapping a title opens `/presets/<id>`.
- [ ] **Step 4: Add to routines** button: full-width, `bg-[#BF5AF2]`, rounded 14, opens Task 8's sheet.
- [ ] **Step 5: ⋯ menu:** Rename (`NameSheet` → `renameGroup`), Delete group (`AskSheet`, message "Its exercises stay in each routine as plain rows." → `deleteGroup` → `router.back()`).
- [ ] **Step 6:** Reload with `loadGroup(id)` after every write; `null` → `router.back()`.
- [ ] **Step 7:** `npx tsc --noEmit`. Expected: clean.
- [ ] **Step 8: Commit** (`feat(groups): Add the group page`).

### Task 8: Add to routines sheet

**Files:**
- Create: `mobile/src/components/groups/AddToRoutinesSheet.tsx`
- Modify: `mobile/app/groups/[id].tsx`

- [ ] **Step 1:** Props: `group: { id, name, section }`, `routines: { id, title, color }[]` (unarchived, in the routines list's order; read them the way `app/(tabs)/presets.tsx` does), `has: Set<number>`, `onDone(added: number[])`. Title "Add Physio to routines", subtitle "It goes at the end of each routine's <Section> section." One row per routine: 22px rounded checkbox, colour dot, title. Rows in `has` are ticked, greyed, not pressable, with "Has it" on the right. Button "Add to N routines" (disabled at 0; "Add to 1 routine" singular).
- [ ] **Step 2:** On press: `addGroupToRoutines(group.id, chosen)` → `onDone`, which reloads the page and shows a toast "Added to N routines".
- [ ] **Step 3:** `npx tsc --noEmit`. Expected: clean.
- [ ] **Step 4: Commit** (`feat(groups): Add a group to several routines`).

### Task 9: Groups in the routine's exercise picker

**Files:**
- Modify: `mobile/src/components/exercises/ExercisePicker.tsx`, `mobile/app/presets/[id].tsx` (picker sheet at ~1223)

- [ ] **Step 1:** `ExercisePicker` gets optional `groups?: GroupSummary[]` and `onPickGroup?: (id) => void`. Only when both are given, the same Exercises / Groups switch from Task 6 shows above the search; the Groups side renders `GroupList`. Use the existing `src/components/ui/SlidingTabs.tsx` for the switch in both places (also in Task 6) instead of a new control.
- [ ] **Step 2:** In the routine editor, pass `loadGroups()` and `onPickGroup={id => { addGroupToRoutines(id, [presetId]) ... }}`. If it returns `[]`, toast "Already in this routine" when `loadRoutineGroups(presetId)` has it, else "This group has no exercises yet". Close the sheet and reload.
- [ ] **Step 3:** `npx tsc --noEmit`. Expected: clean.
- [ ] **Step 4: Commit** (`feat(groups): Add groups from the exercise picker`).

---

## Part B — Spec 22, progression suggestions

### Task 10: Which exercises a guardrail warning covers

**Files:**
- Create: `mobile/src/workout/guardrails/guarded.ts`
- Test: `mobile/src/workout/guardrails/__tests__/guarded.test.ts`

The spec left this unverified. It is answerable: `startCards` (`src/workout/guardrails/startCards.ts:35`) already matches open warnings to a list of exercises: rampUp, deload and empty cover every exercise; volume covers its `fix.pattern`; pain and massage cover `here` (by skip list or region). Reuse it rather than re-deriving.

```ts
/** Exercise ids an open guardrail warning covers, so a step suggestion hides for them (spec 22 §Blocks). */
export const guardedExerciseIds = (
  watched: Watched[],
  actions: GuardrailAction[],
  exercises: { exerciseId: string; pattern: string | null; section: string; regions?: string[] }[],
  now: Date
): Set<string>
```

Implementation: `startCards(watched, actions, exercises.map(e => ({ ...e, status: "planned" })), { id: "", startedAt: now.toISOString() })`, then per card: rampUp, deload or empty → every work exercise id; volume → work ids whose `pattern === fix.pattern`; pain or massage → `card.here`.

- [ ] **Step 1: Write the failing tests.** Build `Watched` fixtures by copying the shapes used in `src/workout/guardrails/__tests__/startCards.test.ts` (read it first). Cases: (a) no warnings → empty set; (b) a deload → all work exercises, warm-up ones not; (c) a volume cap on pattern "push" → only the push exercise; (d) a pain skip on exercise X → X only; (e) an overridden warning (an `override` action dated after `now`) → empty.
- [ ] **Step 2: Run** `npx jest src/workout/guardrails/__tests__/guarded.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** (`feat(progression): Find exercises a guardrail covers`).

### Task 11: The suggestion on the workout card (strip 1B)

**Files:**
- Create: `mobile/src/components/workout/StepStrip.tsx`
- Modify: `mobile/app/workout/[id].tsx` (history effect at ~512, `activeBumpByWe` at ~630, handler object at ~1693), `mobile/src/components/workout/ExerciseCard.tsx` (handler type at ~115, bump line at ~1139)

- [ ] **Step 1: Keep the history.** In the history effect, also store `historyByEx: Map<exerciseId, HistoryEntry[]>` (the `loadHistory` result) in state. Load each card's routine row once with `routineRowFor({ presetId, exerciseId, section })` into `seenByWe: Map<weId, string | null>` (its `stepSeenAt`).
- [ ] **Step 2: Compute** `suggestionByWe` in a `useMemo` next to `activeBumpByWe`: only while `isActive` and the card has no logged work set; `stepSuggestion({ exercise: { ...we.exercise, kind }, all: exercises, history: historyByEx.get(we.exerciseId) ?? [], presetId: workout.presetId, loadStepKg, stepSeenAt: seenByWe.get(we.id) ?? null, blocked: noBump })`. `noBump` is the same expression as line 636; pull it into a `bumpBlocked(s)` helper so both use one.
- [ ] **Step 3: `StepStrip`** (mockup 1B): `flex-row items-center gap-2 rounded-[12px] px-2.5 py-2`, background `rgba(48,209,88,0.12)`. Green ▲ (`Icon` arrow-up, `#30D158`); middle column: white 14 "Ready for Wall HSPU" (weight kind: "Ready for +2.5 kg"), muted 12 "Every set hit 12 twice" (time: "Every set hit 0:45 twice"; use the existing duration formatter the bump line uses). Right: "Not yet" text button (`#a1a1a6`, Rubik-Medium 13) and a "Use" pill (`bg-[#30D158]`, text `#08240f`, Rubik-SemiBold 13, `rounded-[8px] px-2.5 py-1`). Accessibility labels on both.
- [ ] **Step 4: Render** the strip under the header where the bump line sits (`ExerciseCard.tsx:1139`), above it when both exist. Add `onUseStep(we, toExerciseId | kg)` and `onStepNotYet(we)` to the handler type.
- [ ] **Step 5: Handlers** in `[id].tsx`. Use: one step → `applyHarderStep({ presetId, exerciseId: we.exerciseId, section: we.section }, step.id, we.id)`; several → a screen-level `PopoverMenu` of step names (state `stepMenuFor` next to `menuFor`, `app/workout/[id].tsx:2657`; each item with an icon), then the same call; weight → `applyAddedWeight(routine, kg, we.id)`. Then reload the session. Not yet → `stepNotYet(routine, suggestion.seenAt)` and drop it from `seenByWe`'s view (set it to `seenAt`). A free workout (`presetId == null`) never gets a suggestion (the function already returns null).
- [ ] **Step 6:** `npx tsc --noEmit` clean; `npx jest src/workout/__tests__/stepSuggestion.test.ts src/db/__tests__/stepSuggestionsDb.test.ts`. Expected: PASS.
- [ ] **Step 7: Commit** (`feat(progression): Suggest a harder step on the workout card`).

### Task 12: "Next time" on the finish page

**Files:**
- Create: `mobile/src/workout/nextTime.ts`
- Test: `mobile/src/workout/__tests__/nextTime.test.ts`
- Modify: `mobile/src/components/workout/FinishPage.tsx`, `mobile/app/workout/[id].tsx:3006`, `mobile/src/workout/startRows.ts` (+ `src/workout/__tests__/startRows.test.ts`)

```ts
export type NextTimeLine =
  | { kind: "bump"; weId: string; name: string; text: string; reason: string }   // "next time +2.5 kg", "Every set hit 8"
  | { kind: "step"; weId: string; name: string; exerciseId: string; section: string;
      steps: { id: string; name: string }[]; reason: string }                        // "ready for Wall HSPU"
  | { kind: "weight"; weId: string; name: string; exerciseId: string; section: string; kg: number; reason: string };

/** One line per exercise with something for next time; a step or weight wins over a bump. */
export const nextTimeLines = (input: {
  exercises: { weId: string; name: string; exerciseId: string; section: string;
               bump: { text: string; reason: string } | null;
               suggestion: StepSuggestion<{ id: string; name: string; archived: boolean; progressions: SelectExercise["progressions"] }> | null }[];   // i.e. Pick<SelectExercise, "id" | "name" | "archived" | "progressions">
  guarded: Set<string>;
}): NextTimeLine[]
```

The component does the reading. The bump for next time is `bumpRows` with this workout as `last`: call `loadHistory(ids, "")` (excluding nothing), take the entry with `workoutExerciseId === we.id` as `last` (`HistoryEntry` has no `workoutId`, `src/workout/types.ts:37-54`), drop entries that started after this workout (a reopened finish page), and build `rows` with `plannedStartRows` exactly as `startByWe` does (`app/workout/[id].tsx:576-600`). Add `startRowsFor(we, lastSets, lastEntry, ctx)` to the **existing** `src/workout/startRows.ts` (it already exports `plannedStartRows`, line 29, and has `startRows.test.ts`) so both callers share it, and keep `startByWe` behaving the same. The bump text comes from the bump's kinds (`+<kg> kg`, `+<s> s`, `next band`). The suggestion is `stepSuggestion` with the same history (this workout included), `stepSeenAt` from `routineRowFor`, and `blocked: false`. The guard comes from `nextTimeLines`' `guarded` set (Task 10). FinishPage calls its **own** `useGuardrails()`: the workout screen's is `enabled: isActive` (`app/workout/[id].tsx:831`) and is null once the workout ended.

- [ ] **Step 1: Write failing tests** for `nextTimeLines`: (a) a bump only → a bump line; (b) a step and a bump on one exercise → only the step line; (c) a guarded exercise's step is dropped but its bump stays; (d) no bump, no suggestion → no line; (e) order follows `exercises`.
- [ ] **Step 2: Run** `npx jest src/workout/__tests__/nextTime.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `nextTimeLines`.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Extract `startRowsFor`** and re-run `npx jest src/workout` to prove `startByWe` is unchanged.
- [ ] **Step 6: Section.** In `FinishPage`, add `{ key: "next", title: "Next time", body }` right before the `"vs last time"` entry (~line 511), only when there are lines. Body: the same list style as the diff rows (`rounded-[14px]` `#2a2a29`, rows `min-h-[52px] px-3 py-2.5`, a 24px green tile with ▲ for steps and + for bumps, text 15 Rubik-Medium with the change in green, reason 12 `#8e8e93`). Step and weight rows get a "Use" pill (`bg-[#0A84FF]`): `applyHarderStep(routine, stepId)` / `applyAddedWeight(routine, kg)` with no `workoutExerciseId` (routine only). Afterwards the row reads "✓ Routine now uses Wall HSPU" (weight: "✓ Routine now plans +2.5 kg"). Several steps → a page-level `PopoverMenu` (state on FinishPage, items with icons). Use writes the routine at once, before Head back runs `applyTemplateChanges` on ticked lines (`FinishPage.tsx:307-311`); add a DB test in `src/db/__tests__/stepSuggestionsDb.test.ts` that a Use followed by `applyTemplateChanges` on the same row keeps both changes.
- [ ] **Step 7:** `npx tsc --noEmit`. Expected: clean.
- [ ] **Step 8: Commit** (`feat(progression): Show next time on the finish page`).

### Task 13: The marker in the routine editor

**Files:**
- Modify: `mobile/src/components/templates/TemplateItemCard.tsx` (prop at ~673, hint render at ~750), `mobile/app/presets/[id].tsx` (`targetHintFor` at ~715)

- [ ] **Step 1: Card prop** `stepHint?: { text: string; onUse: () => void; onNotYet: () => void }`. Render it where `targetHint` renders, in green `#30D158`, "▲ Ready for Wall HSPU", then "Use" (primary, Rubik-Medium) and "Not yet" (`#a1a1a6`), `text-sm`, only when not selecting. When `stepHint` is set, `targetHint` is not shown.
- [ ] **Step 2: Data.** In the editor, load `loadHistory(exerciseIds, "")` on focus into `historyByEx`, and use `useGuardrails()` + `guardedExerciseIds` (exercise regions via `exerciseRegions`) for `blocked`. `stepHintFor(item)` = `stepSuggestion({ exercise, all: exercises, history, presetId, loadStepKg: loadStepFor(exercise.loadStepKg, libraryLoadStep(exercise.id)) /* as app/workout/[id].tsx:587 */, stepSeenAt: item.stepSeenAt, blocked: guarded.has(item.exerciseId) })`. Only the first row of an exercise in a section gets it (the routine-row rule, `stepSuggestions.ts:9-13`).
- [ ] **Step 3: Actions.** Use → `applyHarderStep({ presetId, exerciseId, section }, stepId)` (or `applyAddedWeight`), reload; for a group row this changes the group, so show the group toast from Task 3. Not yet → `stepNotYet(routine, seenAt)`, reload.
- [ ] **Step 4:** `npx tsc --noEmit`. Expected: clean.
- [ ] **Step 5: Commit** (`feat(progression): Mark rows ready for a harder step`).

---

## Task 14: Verify

- [ ] **Step 1:** `npx tsc --noEmit`. Expected: no errors.
- [ ] **Step 2:** `npx jest 2>&1 | grep -E "Tests:|Suites:"`. Expected: all pass (2,262 before this plan, plus the new tests).
- [ ] **Step 3: One review** of the whole branch against both specs (superpowers-extended-cc:requesting-code-review or the implementation-validator agent).
- [ ] **Step 4: Phone checks** (after the user's OK; check `impulse.dev` is the app in front; copy the dev db with its -wal/-shm):
  - Routine editor: select 2 rows → Group → name → block appears; block arrows; row arrows stop at the block edge; a plain row hops over the block; edit a group row → toast; ⋯ → Remove from routine → Undo.
  - Library → Groups → group page: section chip, add/reorder/remove rows, Add to routines (locked "Has it" rows), Rename, Delete (rows stay plain).
  - Routine picker → Groups → tap a group → its block is added.
  - Two workouts at the top of the range on Pike push-up → strip on the card (Use and Not yet), the finish page "Next time" line, the editor marker.
  - Plus the open spec 19 and 21 phone checks.
