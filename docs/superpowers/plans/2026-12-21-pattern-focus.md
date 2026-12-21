# Pattern Focus / Maintain Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers-extended-cc:subagent-driven-development (if subagents available) or superpowers-extended-cc:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give every movement pattern a mode (focus, normal or maintain), set by a training goal or per pattern. The week card's ranges, colours, advice and suggestion cards follow the modes, and each card explains why its pattern matters.

**Architecture:**
- **Pure core:** a module `workout/progress/patternModes.ts` holds the modes, goals, ranges and texts.
- **Setting:** a kv setting, `settings/trainingGoal.ts`, stores the goal.
- **Logic:** `weeklyGuide.ts` and `weekSuggestions.ts` take an optional `modes` map. Without it they behave exactly as today.
- **UI:** `WeekVolumeCard` owns the setting in state. It gets a goal line, `GoalSheet` and `ModeSheet`. `SuggestionCard` moves to layout B.

**Tech Stack:** Expo / React Native, NativeWind, `expo-sqlite/kv-store`, jest-expo with plain jest tests and no RNTL.

**Spec:** `docs/superpowers/specs/2026-12-21-pattern-focus-design.md`. **Read it fully first; it is the source of truth.** It has exact ranges (§1), goals (§2), UI (§3-4), texts (§5) and function names (§6).

**Conventions:**
- Run commands from `mobile/`.
- Tests: `npx jest <path>`. Types: `npx tsc --noEmit`. Run `npx prettier --write` on changed files.
- No eslint config; skip eslint.
- **Do not commit.**
- Don't touch `src/workout/guardrails/*`, or any files that aren't part of this feature.
- Comments explain why, in plain sentences, matching the surrounding style.
- Before UI edits (Task 3), invoke the `design-library` skill, because a hook requires it.

---

### Task 1: `patternModes` and the goal setting

**Files:**
- Create: `mobile/src/workout/progress/patternModes.ts`, `mobile/src/workout/progress/__tests__/patternModes.test.ts`
- Create: `mobile/src/settings/trainingGoal.ts`, `mobile/src/settings/__tests__/trainingGoal.test.ts`
- Modify: `mobile/src/workout/progress/weeklyGuide.ts` (only to move `WeekTarget`/`WEEK_TARGET` out, see Step 3)

**Import direction (decided):** move `WeekTarget` and `WEEK_TARGET` from `weeklyGuide.ts` into `patternModes.ts`. `patternModes` then imports nothing from `weeklyGuide`. In `weeklyGuide.ts`, import them from `./patternModes` and re-export them with `export { WEEK_TARGET, type WeekTarget } from "./patternModes"`, so existing imports keep working. Dependencies then run one way only: weeklyGuide → patternModes.

**Typing note:** `PatternRow.pattern` and `targetOf`'s parameter are `string`. When indexing a `Partial<Record<Pattern, Mode>>` with them, cast: `modes?.[p as Pattern]`.

- [ ] **Step 1: Write the failing tests for `patternModes`.**
  - `modeRange` reproduces the spec §1 table, cell by cell, for all nine patterns with a range. Build it from `WEEK_TARGET`.
  - `modesOf({ goal: "hspu" })` gives vertical_push focus, horizontal_push maintain, and every other pattern with a range normal. Do the same for each named goal, using the spec §2 table. `balanced` is all normal. `custom` uses the stored `modes`, with normal for anything missing. arms and cardio never appear.
  - `withMode`:
    - on `hspu`, setting vertical_pull to focus gives `{ goal: "custom", from: "hspu", modes: <hspu's modes + vertical_pull: focus> }`;
    - on `custom`, it only edits `modes` and keeps `from`;
    - on `balanced`, it gives custom with `from: "balanced"`.
  - `goalLabel`: "Handstand push-up"; with `from` it gives "Custom (from Handstand push-up)"; plain custom gives "Custom".
  - `goalForWhy`: a named goal gives its label; custom gives "your goal".
  - `WHY_IT_MATTERS` has an entry for each of the 9 patterns with a range, with the spec §5 texts word for word. `MAINTAIN_LINE` matches §5.

- [ ] **Step 2: Run the tests and see them fail.** `npx jest src/workout/progress/__tests__/patternModes.test.ts`.

- [ ] **Step 3: Implement `patternModes.ts`.** Use this shape:

```ts
export type Mode = "focus" | "normal" | "maintain";
export const MODES: Mode[] = ["focus", "normal", "maintain"];
export type GoalId = "balanced" | "hspu" | "front_lever" | "pull_up" | "legs" | "custom";
export type NamedGoal = Exclude<GoalId, "custom">;
export type GoalSetting = { goal: GoalId; modes?: Partial<Record<Pattern, Mode>>; from?: NamedGoal };
export const GOALS: { id: GoalId; label: string; focus: Pattern[]; maintain: Pattern[] }[] = [ /* spec §2 */ ];
export const modeRange = (t: WeekTarget, mode: Mode): WeekTarget => { /* spec §1 formulas */ };
export const modesOf = (s: GoalSetting): Partial<Record<Pattern, Mode>> => { /* only patterns with WEEK_TARGET[p] */ };
export const withMode = (s: GoalSetting, pattern: Pattern, mode: Mode): GoalSetting => { /* spec §2 */ };
export const goalLabel = (s: GoalSetting) => ...;
export const goalForWhy = (s: GoalSetting) => ...;
export const WHY_IT_MATTERS: Partial<Record<Pattern, string>> = { /* spec §5 */ };
export const MAINTAIN_LINE = "...";
```

Add a comment on the focus factor: "A first guess, not from research". Add a comment on maintain that cites Bickel 2011 and Spiering 2021, with one line each.

- [ ] **Step 4: Run the tests and see them pass.**

- [ ] **Step 5: Write the failing tests for `trainingGoal.ts`'s pure `parseTrainingGoal(raw: string | null): GoalSetting`.**
  - `null` gives `{ goal: "balanced" }`.
  - Bad JSON gives balanced.
  - An unknown goal gives balanced.
  - An unknown mode is dropped.
  - An arms or cardio entry is dropped.
  - A `from` that isn't a named goal is dropped.
  - A valid custom value round-trips.

- [ ] **Step 6: Implement `trainingGoal.ts`.**
  - `parseTrainingGoal`.
  - `getTrainingGoal()`: `parseTrainingGoal(Storage.getItemSync(KEY))`, in try/catch.
  - `setTrainingGoal(s)`: `Storage.setItemSync(KEY, JSON.stringify(s))`, in try/catch.
  - `KEY = "progress.trainingGoal"`.
  - Copy the style of `src/settings/chartRange.ts`.
  - The test mocks the store exactly like `settings/__tests__/readinessDismissed.test.ts:3`: `jest.mock("expo-sqlite/kv-store", () => require("../../test/kvStoreMock"))`. Add one get/set round-trip test.

- [ ] **Step 7:** Run `npx jest` on both test files, then `npx tsc --noEmit`.

---

### Task 2: Modes in `weeklyGuide` and `weekSuggestions`

**Files:**
- Modify: `mobile/src/workout/progress/weeklyGuide.ts` and its test
- Modify: `mobile/src/workout/progress/weekSuggestions.ts` and its test

- [ ] **Step 1: Write the failing tests.**
  - **weeklyGuide:**
    - `targetOf("horizontal_push", { horizontal_push: "maintain" })` gives `{ min: 2, max: 4 }`.
    - With no modes, it gives 6–10.
    - `targetStatus(5, {min:2,max:4}, "maintain")` is "in". `targetStatus(5, {min:2,max:4})` is "over". `targetStatus(1, {min:2,max:4}, "maintain")` is "under".
    - `adviceItems` with horizontal_push in maintain at 0 sets gives "… 2 short …", in the past-week wording. At 6 sets it gives no line.
    - The existing tests stay unchanged and pass.
  - **weekSuggestions:**
    - With `modes: { horizontal_push: "maintain" }` and horizontal_push at 0: the card has `gap: 2`, `n: 2`, `range: "2–4"` and `mode: "maintain"`.
    - Without modes: `mode: "normal"`, and the step-1 numbers are unchanged.
  - **whyText(card, goal)**, the spec §4 variants:
    - maintain gives "Under its 2–4 maintain range for Handstand push-up.";
    - focus, with goal "your goal", gives "Under its 9–15 focus range for your goal.";
    - normal with avg 3.8 and gap 2, range 6–10, gives "2 short of its 6–10 range. Usually 4 a week.";
    - normal with avg 0.25 gives "… Usually under 1 a week.";
    - normal with avg 0 gives "… You had none the 4 weeks before either.";
    - underWeeks 3 appends " Under it 3 of the last 4 weeks." in any mode.
  - Remove the `streakText` tests, because the function goes.
  - Replace the old `whyText` assertions (`weekSuggestions.test.ts` ~234-248, "Your usual is…") with the new ones above.
  - Add `mode: "normal"` to the test file's `card()` helper (~220-231), because `Suggestion.mode` becomes required.

- [ ] **Step 2: Run the tests and see them fail.**

- [ ] **Step 3: Implement.**
  - `targetOf(pattern, modes?)` applies `modeRange(WEEK_TARGET[p], modes?.[p] ?? "normal")`.
  - `targetStatus(sets, t, mode?)`: in maintain, above the max is "in".
  - `adviceItems(rows, push, pull, past, max = 3, modes?)` and `weekAdvice(..., max = 3, modes?)` pass the modes through. Keep the existing positional parameters; add `modes` last.
  - `weekSuggestions({... , modes?})`:
    - pass `modes` to `adviceItems`, using the default `max`;
    - use `targetOf(p, modes)`;
    - set `mode: modes?.[p] ?? "normal"`;
    - count `underWeeks` against the mode range.
  - `whyText(card, goal)` follows the spec §4. Remove `streakText`. Keep the `usual` rounding helper.
  - Import `Mode` and `modeRange` from `./patternModes`. There is no cycle, because Task 1 moved `WEEK_TARGET` there.

- [ ] **Step 4: Run the tests and see them pass.** Run `npx jest src/workout/progress`, then `npx tsc --noEmit`. tsc will flag `SuggestionCard.tsx`'s use of `streakText` and the `whyText` signature. Make the minimal fix there: call `whyText(card, "your goal")` and drop the streak line. Task 3 rewrites that file anyway.

---

### Task 3: The UI

Invoke `design-library` first.

**Files:**
- Create: `mobile/src/components/progress/GoalSheet.tsx`, `mobile/src/components/progress/ModeSheet.tsx`
- Modify: `mobile/src/components/progress/SuggestionCard.tsx` (layout B), `mobile/src/components/progress/WeekVolumeCard.tsx`

There is no RNTL, so this task is checked with `tsc` and on the phone.

- [ ] **Step 1: `WeekVolumeCard` state.**
  - Add `const [goal, setGoalState] = useState<GoalSetting>(getTrainingGoal)` next to the other state, above the early return.
  - Add `const setGoal = (s: GoalSetting) => { setGoalState(s); setTrainingGoal(s); }`.
  - Add `const modes = useMemo(() => modesOf(goal), [goal])`, and add `useMemo` to the React import. Keep every hook above the early return (~line 103).
  - Add state for the two sheets: `goalOpen: boolean` and `modeFor: Pattern | null`.

- [ ] **Step 2: Pass `modes` everywhere.**
  - the chart rows' `targetOf(r.pattern, modes)` and `targetStatus(r.thisWeek, t, modes[r.pattern])`;
  - the `scale` calculation;
  - `weekAdvice(rows, push, pull, offset < 0, 3, modes)`;
  - `weekSuggestions({ ..., modes })`.

- [ ] **Step 3: The chart look (spec §3).**
  - The mode tag after the pattern name: a "focus" or "maintain" pill. Shrink the name with `numberOfLines={1}` if needed, but keep the 112px name column.
  - The grey band for maintain.
  - The "maintain" legend swatch when any shown pattern is in maintain.
  - The goal line under the header row: "Goal: {goalLabel(goal)} ›", tappable, opening `GoalSheet`.

- [ ] **Step 4: `GoalSheet.tsx`** (spec §3).
  - Props: `visible`, `goal: GoalSetting`, `onChange(s)`, `onClose`.
  - The goal list first; rows are styled like `RoutinePickSheet.tsx`, with a `check` icon on the current goal and the subtitles from the spec.
  - Then the "Each pattern" heading and one row per pattern with a range, in `PATTERNS` order. Each row has its label and a `SlidingTabs` with Focus · Normal · Maintain at `fontSize` 12. Read `src/components/ui/SlidingTabs.tsx` for its props.
  - A switch change calls `onChange(withMode(goal, p, mode))`.
  - Tapping a named goal calls `onChange({ goal: id })`.
  - Tapping Custom while on a named goal calls `onChange({ goal: "custom", from: goal.goal as NamedGoal, modes: modesOf(goal) })`. While already on Custom, it does nothing.
  - A "Done" button at the bottom, using `RealButton` (`title`, `onPress`), outside the scroll area so it is always visible.
  - Use `Sheet` with `fill`, and put the lists inside a `SheetScrollView`. `fill` removes the sheet's own ScrollView (`Sheet.tsx` ~216-218). `Sheet` has no `title` prop, so render the title "What are you training for?" as a child, like `RoutinePickSheet.tsx:20`.

- [ ] **Step 5: `ModeSheet.tsx`** (spec §4).
  - Props: `pattern: Pattern | null` (visible when not null), `mode`, `onPick(mode)`, `onClose`.
  - The title is the pattern label. It has three rows ("Focus on this", "Normal", "Maintain only"), with `check` on the current one.

- [ ] **Step 6: `SuggestionCard` layout B** (spec §4).
  - Props: add `mode: Mode`, `goal: string` (from `goalForWhy`) and `onMore()`. This matches the spec §6 (updated). `WeekVolumeCard` owns `ModeSheet`.
  - Title row: label · sets, the mode tag, the orange `−gap`, and a ⋯ button (`Icon name="more"`, in a 26px rounded `#3a3a39` box, `accessibilityLabel` "Change {label}'s mode").
  - The why line: `whyText(card, goal)`.
  - "Why it matters ›", a pressable in `#64D2FF` that toggles local `open` state. While open, it shows `WHY_IT_MATTERS[pattern]`, followed by `MAINTAIN_LINE` in maintain, in a block with a 2px `#64D2FF` left border and 8px left padding. The arrow reads "⌄" while open.
  - The action row is unchanged.
  - Padding: card `p-3.5`, 6px between the title and the why line, 12px before the action row, as in the approved mockup B.

- [ ] **Step 7: Wire it up.**
  - `SuggestionCard onMore={() => setModeFor(card.pattern)}`.
  - `ModeSheet onPick={m => setGoal(withMode(goal, modeFor!, m))}`.
  - `GoalSheet onChange={setGoal}`.
  - Pass `mode={card.mode}` and `goal={goalForWhy(goal)}`.

- [ ] **Step 8: Checks.**
  - `npx tsc --noEmit` is clean.
  - The full `npx jest` passes.
  - Run prettier on all changed files.
  - If `WeekVolumeCard.tsx` passes ~320 lines, move the chart row into a `PatternRow.tsx` component in the same folder.

---

## After all tasks (controller)

1. One final review agent over the whole diff against the spec.
2. A phone check over adb, following the spec §8 list. Check that impulse.dev is in front before every tap, never tap the floating workout bubble, and set the goal back to Balanced at the end.
3. Report to the user. Commit only when asked, through the `commit` skill.
