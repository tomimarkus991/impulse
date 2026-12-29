# Feature Hints Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers-extended-cc:subagent-driven-development (if subagents available) or superpowers-extended-cc:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A yellow coach mark explains each control a new user can't read yet, once, at the moment it first appears. There are 11 hints, plus `firstStart` for piece ④. Hints show one at a time, the Progress tab gets a three-step tour, and a Reset hints row in Settings brings them back.

**Architecture:**
- Pure modules hold the rules, each tested without a renderer:
  - `hintsSeen` (kv-store list plus listeners);
  - `hintSlot` (one holder at a time);
  - `hintPlace` (on screen? above or below?);
  - `hintController` (one hint's ready / seen / slot / measured state);
  - `tour` (steps, scroll, settle, skip);
  - `hintScroll` (hide on drag, measure on rest).
- Thin hooks (`useHint`, `useTour`, `useHintScroll`, `useAfter`) wire them to React.
- `CoachMark` draws the bubble wherever its host puts it: the screen's tree, a Sheet's `front`, or inside the finish page's Modal.
- Each target View gets a callback ref (`targetRef`), and its control's own `onPress` calls `close()`.

**Tech Stack:** Expo / React Native, TypeScript, NativeWind, Reanimated 4 (`FadeIn`, `ZoomIn`, `useReducedMotion`, `useAnimatedScrollHandler`, `runOnJS`), `expo-sqlite/kv-store`, `useSyncExternalStore`, expo-router (`useIsFocused`), Jest (`@jest/globals`, `src/test/kvStoreMock.ts`).

Spec: `docs/superpowers/specs/2026-12-28-feature-hints-design.md` (roadmap 9, piece ②).

**Build order.** Build this after piece ① (`2026-12-29-first-launch.md`) and before pieces ③ (`2026-12-29-skip-hint.md`) and ④ (`2026-12-29-first-workout-guide.md`).
- The anchors in Tasks 9, 13 and 14 were checked so they still match after ①.
- No snippet changes a string that ③ or ④ replaces.
- Every snippet was applied to a copy of main (85e1b812), and also to the current working tree, without a miss.

Commands run from `mobile/`: tests `npx jest <path>`, typecheck `npx tsc --noEmit -p .`.

**Formatting.** Format new files with `npx prettier --write <file>`. Don't run prettier over whole modified files: four of them aren't prettier-clean on main (`[id].tsx`, `progress.tsx`, `WeekVolumeCard.tsx`, `FinishPage.tsx`), and the snippets are already formatted.

**Commits.** Stage the listed files, then commit with the `commit` skill (never a hand-typed commit command).
- The message in each step is the intended one: `type(scope): Capitalised subject` (3+ words), a body, and a last line `Changelog: …`.
- No Co-authored-by line.
- Don't push.

**Replacing text.** Each "replace" below is an exact text match that occurs once in the file at that point. Apply a task's replacements top to bottom, in the order given. "Near main line N" is where the text starts on main, before earlier replacements shift it.

---

## Spec deviations

The spec's claims were checked against main. Where they differ, this plan follows the code:

1. **Reps have no step chips.** The only `StepChips` in `SetEditor` is a hold's seconds step (`SetEditor.tsx:636-646`, `kind === "time"`, `TIME_STEPS` from `timedStep.ts:5`). Reps step by 1 with no chip row. So `steps` shows on holds only, and its body reads "e.g. 5 s or 15 s". Task 1 fixes the spec row first, as the spec asks.
2. **Two more copy fixes** (also in Task 1):
   - `rest`: the button reads "Skip", not "Skip rest" (`WorkoutHero.tsx:232`; "Skip rest" is only its spoken label).
   - `next`: Start runs a routine now with the exercises added to that workout only (`NextWorkoutCard.tsx:26-29`). So the body reads "Start begins a workout with these exercises added."
3. **Tests are `.ts` files on pure modules.** The repo has no component renderer: no `@testing-library/react-native`, and piece ④ is what adds `test-renderer`. So the spec's `useHint.test.tsx`, `useTour.test.tsx` and `CoachMark.test.tsx` become:
   - `hintController.test.ts`: all the spec's `useHint` cases, plus a target swap, seen elsewhere and a late measure;
   - `tour.test.ts`: order, a missing target, ✕ marks all three seen, plus seen steps, scrolling, stop and waiting for the slot;
   - `CoachMarkBubble.test.ts`: the hookless bubble called as a function;
   - plus `hintPlace.test.ts` and `hintScroll.test.ts`.

   The hooks are thin wiring checked by tsc and the emulator.
4. **`useTour` is built on its own pure controller, not on `useHint`.**
   - Hooks can't be called in a loop over steps, so `useTour` wraps `createTour` instead.
   - It takes `scrollBy(dy)` instead of `scrollTo(y)`. A measured target says how far it is from where it should be, not where the list's offset should end up.
5. **`useHint(id, ready, edges?)`.** The optional third argument says how much of the window's top and bottom is covered: the slim bar and Finish button on the workout screen, the tab bar and title on tab screens, the footer on the finish page. Without it, the safe area is used. Piece ④'s two-argument call works unchanged.
6. **`resetHints()` clears `workout.skipHint` itself** (`SKIP_HINT_KEY` in `hintsSeen.ts`). Settings only calls `resetHints()`.
7. **Settings has no toast today**, so the Reset hints row adds a `WorkoutToast`. That component's `detail` is required (`WorkoutToast.tsx:28`), so it reads "Each one comes back the next time it fits" under the spec's title.
8. **"Workouts tab" is the Training tab** (`ChalkTabBar.tsx:20`, route `app/(tabs)/presets.tsx`).
9. **Small changes to shared components:**
   - `Sheet` gets an `onScrollStart` prop.
   - `Row` in `ExerciseMenuSheet` gets `targetRef`.
   - These get ref props:
     - `NextWorkoutCard` and `ProgressTabCard` (`targetRef`);
     - `WeekVolumeCard` (`balanceRef`);
     - `UnlockedSection` (`topRef`);
     - `WorkoutHero` and `SlimBar` (`restRef`);
     - `ExerciseCard` (`reserveHint`) and `SetRow` (`reserveRef`).
   - In `[id].tsx`, `setCount` moves above the hint block, because `readiness` needs it before the JSX.
10. **In sheets, a scroll hides the hint until the sheet opens again.** It is not measured again when the scroll rests, as lists do. The sheets' content barely scrolls, and the Sheet's drag-to-close shares the gesture.
11. **Slide-in and glide waits are a fixed 450 ms** (`SLIDE_IN_MS` in `useAfter.ts`). They cover the Sheet and finish page slide-in and the workout card's glide before the reserve chip is measured.
    - Unverified: whether a measurement taken mid-slide would be wrong.
    - Unverified: whether 450 ms covers the slide on a slow phone.

    The emulator check in Task 15 looks at both. `effort` is declared before `badge`, so when both are ready, `effort` claims the slot first.
12. **Order of `reserve` and `rest`.**
    - The rest countdown starts when a set is ticked, before the "left" chips are answered.
    - So `rest` waits until no chips are open, and until `reserve` is seen or was never due.

    That gives the spec's order: `reserve`, then `rest`.
13. **The Progress tour's trigger.** It starts on the first focused visit where the tab shows its list (`data.sets.length > 0`, `progress.tsx:264`). The tab stays mounted between visits, so it is gated on `useIsFocused()`.

## What ③ and ④ get from this plan

- **③**:
  - `useHintSlot()` from `src/components/hints/hintSlot.ts` returns the holder id or null.
  - Reset hints clears the literal `"workout.skipHint"` (`src/settings/hintsSeen.ts`), so ③'s Task 3 Step 5 grep finds it.
  - No string ③ replaces in `ExerciseCard.tsx` or `[id].tsx` is changed.
- **④**:
  - `isHintSeen`, `markHintSeen` (`src/settings/hintsSeen.ts`);
  - `useHint(id, ready)` returning `{ show, anchor, targetRef, measure, close, dismiss }`;
  - `CoachMark` with `anchor`, `title`, `body`, `action`, `onClose`;
  - `HINTS.firstStart.title` / `.body` ("Ready to go" / the spec's body), in `src/workout/hints.ts`.
  - One mismatch: ④ writes `ref={firstStart.targetRef}`. That typechecks, but the React Compiler lint (`react-hooks/refs`) reports it as an error. Lint isn't enforced in this repo (`Sheet.tsx` has 18 errors on main), so ④ still works. Destructuring first (`const { targetRef } = firstStart`) lints clean. `useHint`'s doc comment says so.

---

## File structure

| File | What |
|---|---|
| `mobile/src/workout/hints.ts` (create) | `HintId`, `HINTS` copy, `PROGRESS_TOUR`, `fillHint` |
| `mobile/src/settings/hintsSeen.ts` (create) | `hints.seen` list: `isHintSeen`, `markHintSeen`, `markHintsSeen`, `resetHints`, `useHintSeen`, `subscribeHintsSeen` |
| `mobile/src/components/hints/hintSlot.ts` (create) | `claimHintSlot`, `releaseHintSlot`, `hintSlotHolder`, `useHintSlot` |
| `mobile/src/components/hints/hintPlace.ts` (create) | `insideBounds`, `placeMark`, `inHost` |
| `mobile/src/components/hints/hintController.ts` (create) | `createHint`: one hint's rules |
| `mobile/src/components/hints/useHint.ts` (create) | The hook over `createHint` |
| `mobile/src/components/hints/hintScroll.ts` (create) | `createHintScroll`, `useHintScroll` |
| `mobile/src/components/hints/useAfter.ts` (create) | `SLIDE_IN_MS`, `useAfter` |
| `mobile/src/components/hints/tour.ts` (create) | `createTour` |
| `mobile/src/components/hints/useTour.ts` (create) | The hook over `createTour` |
| `mobile/src/components/hints/CoachMarkBubble.tsx` (create) | The bubble, no hooks |
| `mobile/src/components/hints/CoachMark.tsx` (create) | `CoachMark` (host, placement, motion, announce), `HintMark` |
| tests (create) | `src/workout/__tests__/hints.test.ts`, `src/settings/__tests__/hintsSeen.test.ts`, and `src/components/hints/__tests__/` `hintSlot`, `hintPlace`, `hintController`, `hintScroll`, `tour`, `CoachMarkBubble` |
| `mobile/app/settings.tsx` (modify) | Reset hints row and toast |
| `mobile/src/components/workout/WorkoutHero.tsx` (modify) | `restRef` on the hero's and slim bar's countdown |
| `mobile/src/components/workout/ExerciseCard.tsx` (modify) | `reserveHint` / `reserveRef` on the "N left" chip |
| `mobile/app/workout/[id].tsx` (modify) | `reserve`, `rest`, `readiness`; scroll handler |
| `mobile/src/components/ui/Sheet.tsx` (modify) | `onScrollStart` |
| `mobile/src/components/workout/SetEditor.tsx` (modify) | `steps` |
| `mobile/src/components/workout/ExerciseMenuSheet.tsx` (modify) | `changeStep`; `Row.targetRef` |
| `mobile/src/components/achievements/UnlockedSection.tsx` (modify) | `topRef` |
| `mobile/src/components/workout/FinishPage.tsx` (modify) | `effort`, `badge` |
| `mobile/src/components/progress/WeekVolumeCard.tsx` (modify) | `balanceRef` |
| `mobile/src/components/progress/NextWorkoutCard.tsx` (modify) | `targetRef` |
| `mobile/src/components/achievements/ProgressTabCard.tsx` (modify) | `targetRef` |
| `mobile/app/(tabs)/progress.tsx` (modify) | The tour |
| `mobile/app/(tabs)/presets.tsx` (modify) | `fromCode` |

---

### Task 1: Hint ids and copy

**Files:**
- Modify: `docs/superpowers/specs/2026-12-28-feature-hints-design.md` (the `rest`, `steps` and `next` rows)
- Create: `mobile/src/workout/hints.ts`
- Test: `mobile/src/workout/__tests__/hints.test.ts`

- [ ] **Step 1: Fix the spec's wording first** (the spec asks for this before building; see Spec deviations 1-2).
In `docs/superpowers/specs/2026-12-28-feature-hints-design.md`, replace the row

```markdown
| `rest` | Workout: the first time a rest countdown shows. It points at the countdown in the hero, or in `SlimBar` when the hero is scrolled away (`WorkoutHero.tsx`). Not shown over sheets (`RestBanner`). | Rest between sets | It starts after a set. −30 s and +30 s change it, Skip rest ends it. |
```

with

```markdown
| `rest` | Workout: the first time a rest countdown shows. It points at the countdown in the hero, or in `SlimBar` when the hero is scrolled away (`WorkoutHero.tsx`). Not shown over sheets (`RestBanner`). | Rest between sets | It starts after a set. −30 s and +30 s change it, Skip ends it. |
```

the row

```markdown
| `steps` | Set editor: the first time it opens. It points at the first step chip row in `SetEditor` (reps or seconds), not the kg row in `LoadCard`. | How much − / + changes | Pick the step here, e.g. 1 rep or 15 s. |
```

with

```markdown
| `steps` | Set editor: the first time it opens on a hold. It points at the step chips under the seconds in `SetEditor`, not the kg row in `LoadCard`. Reps have no step chips. | How much − / + changes | Pick the step here, e.g. 5 s or 15 s. |
```

and the row

```markdown
| `next` | Progress tour, step 2: the Next workout card | Next workout | The group furthest behind its weekly sets, skipping any trained in the last 2 days. Start adds these exercises to a workout. |
```

with

```markdown
| `next` | Progress tour, step 2: the Next workout card | Next workout | The group furthest behind its weekly sets, skipping any trained in the last 2 days. Start begins a workout with these exercises added. |
```

- [ ] **Step 2: Write the failing test** in `mobile/src/workout/__tests__/hints.test.ts`:

```ts
import { describe, expect, it } from "@jest/globals";
import { fillHint, HINTS, PROGRESS_TOUR } from "../hints";

describe("hints", () => {
  it("gives every hint a title and a body", () => {
    for (const [id, text] of Object.entries(HINTS)) {
      expect([id, text.title.trim().length > 0]).toEqual([id, true]);
      expect([id, text.body.trim().length > 0]).toEqual([id, true]);
    }
  });

  it("keeps firstStart's copy for piece ④", () => {
    expect(HINTS.firstStart).toEqual({
      title: "Ready to go",
      body: "Start when you're set up. Tick each set as you finish it; swipe a set left to skip it.",
    });
  });

  it("tours balance, then next, then achievements", () => {
    expect(PROGRESS_TOUR).toEqual(["balance", "next", "achievements"]);
  });

  it("fills placeholders and leaves unknown ones", () => {
    expect(fillHint(HINTS.effort.title, { n: 9 })).toBe("We guessed 9");
    expect(fillHint(HINTS.reserve.title, { chip: "2 left" })).toBe("“2 left” = what you had left");
    expect(fillHint("{a} and {b}", { a: 1 })).toBe("1 and {b}");
  });
});
```

- [ ] **Step 3: Run it to see it fail**

Run: `npx jest src/workout/__tests__/hints.test.ts`
Expected: FAIL, "Cannot find module '../hints'".

- [ ] **Step 4: Write `mobile/src/workout/hints.ts`.** The copy is the spec table after Step 1. The curly quotes
match the app's other copy (`AllPresetsView.tsx:403`).

```ts
/**
 * The feature hints (roadmap 9 ②): one coach mark per control a new user can't read yet, shown
 * once, when the control first matters. The copy lives here so it is checked in one place.
 * `{chip}` and `{n}` are filled in where the hint shows (fillHint).
 */
export type HintId =
  | "reserve"
  | "rest"
  | "steps"
  | "effort"
  | "badge"
  | "balance"
  | "next"
  | "achievements"
  | "changeStep"
  | "fromCode"
  | "readiness"
  | "firstStart";

export type HintText = { title: string; body: string };

export const HINTS: Record<HintId, HintText> = {
  reserve: {
    title: "“{chip}” = what you had left",
    body: "How many more reps (or seconds) you could have done. Most working sets end with 1–3 left. Tap to change.",
  },
  rest: {
    title: "Rest between sets",
    body: "It starts after a set. −30 s and +30 s change it, Skip ends it.",
  },
  steps: {
    title: "How much − / + changes",
    body: "Pick the step here, e.g. 5 s or 15 s.",
  },
  effort: {
    title: "We guessed {n}",
    body: "From your “left” answers. Tap a number if it felt different.",
  },
  badge: {
    title: "Your first badge",
    body: "Badges run Beginner to Elite. Harder steps, more reps, longer holds or more kg, and steady training unlock more.",
  },
  balance: {
    title: "Push vs pull balance",
    body: "Sets this week. Aim for at least as much pull as push to keep shoulders healthy.",
  },
  next: {
    title: "Next workout",
    body: "The group furthest behind its weekly sets, skipping any trained in the last 2 days. Start begins a workout with these exercises added.",
  },
  achievements: {
    title: "Achievements",
    body: "Badges for moves, strength, streaks and smart training, plus goals you set.",
  },
  changeStep: {
    title: "Change step",
    body: "Swap to an easier or harder step of this move, for this workout only.",
  },
  fromCode: {
    title: "Add from code",
    body: "Paste a code a friend shared to copy their workout.",
  },
  readiness: {
    title: "How do you feel?",
    body: "Tired or Wrecked offers a lighter version of today's workout.",
  },
  firstStart: {
    title: "Ready to go",
    body: "Start when you're set up. Tick each set as you finish it; swipe a set left to skip it.",
  },
};

/** The Progress tour's steps, in order; every step but the last closes with "Next" */
export const PROGRESS_TOUR = [
  "balance",
  "next",
  "achievements",
] as const satisfies readonly HintId[];

/** Fills `{name}` placeholders: fillHint("We guessed {n}", { n: 9 }) is "We guessed 9" */
export const fillHint = (text: string, values: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (whole, name: string) =>
    name in values ? String(values[name]) : whole
  );
```

- [ ] **Step 5: Run it to see it pass**

Run: `npx jest src/workout/__tests__/hints.test.ts` → PASS.

- [ ] **Step 6: Commit**

```bash
git add docs/superpowers/specs/2026-12-28-feature-hints-design.md mobile/src/workout/hints.ts mobile/src/workout/__tests__/hints.test.ts
```

Commit with the `commit` skill. Message: `feat(hints): Add hint ids and copy`. Body: "One place for the feature hints' ids, titles and bodies, the Progress tour's order, and a filler for the chip and score in two titles. Three spec rows are corrected against the real controls first." Last line `Changelog: Feature`.

---


### Task 2: Seen hints in the kv store

**Files:**
- Create: `mobile/src/settings/hintsSeen.ts`
- Test: `mobile/src/settings/__tests__/hintsSeen.test.ts`

In the style of `src/settings/prSeen.ts`: sync `Storage`, try/catch. `resetHints()` also removes piece ③'s `workout.skipHint` (Spec deviations 6); ③'s Task 3 Step 5 greps for that literal.

- [ ] **Step 1: Write the failing test** in `mobile/src/settings/__tests__/hintsSeen.test.ts`:

```ts
import { beforeEach, describe, expect, it, jest } from "@jest/globals";

jest.mock("expo-sqlite/kv-store", () => require("../../test/kvStoreMock"));

import { Storage } from "../../test/kvStoreMock";
import {
  isHintSeen,
  markHintSeen,
  markHintsSeen,
  parseHintsSeen,
  resetHints,
  subscribeHintsSeen,
} from "../hintsSeen";

describe("parseHintsSeen", () => {
  it("reads a missing value as none seen", () => {
    expect(parseHintsSeen(null)).toEqual([]);
  });

  it("reads a broken value as none seen", () => {
    expect(parseHintsSeen("{")).toEqual([]);
    expect(parseHintsSeen('{"rest":true}')).toEqual([]);
    expect(parseHintsSeen("null")).toEqual([]);
  });

  it("keeps the ids and drops anything else", () => {
    expect(parseHintsSeen('["rest", 7, "steps"]')).toEqual(["rest", "steps"]);
  });
});

describe("hints seen", () => {
  beforeEach(() => {
    resetHints();
    Storage.clearSync();
  });

  it("marks one hint seen and stores it", () => {
    expect(isHintSeen("rest")).toBe(false);
    markHintSeen("rest");
    expect(isHintSeen("rest")).toBe(true);
    expect(isHintSeen("steps")).toBe(false);
    expect(parseHintsSeen(Storage.getItemSync("hints.seen"))).toEqual(["rest"]);
  });

  it("marks several at once, each stored once", () => {
    markHintSeen("next");
    markHintsSeen(["balance", "next", "achievements"]);
    expect(parseHintsSeen(Storage.getItemSync("hints.seen"))).toEqual([
      "next",
      "balance",
      "achievements",
    ]);
  });

  it("tells listeners about a change, not about a repeat", () => {
    const heard = jest.fn();
    const off = subscribeHintsSeen(heard);
    markHintSeen("rest");
    markHintSeen("rest");
    expect(heard).toHaveBeenCalledTimes(1);
    off();
    markHintSeen("steps");
    expect(heard).toHaveBeenCalledTimes(1);
  });

  it("resets the hints and piece ③'s skip hint", () => {
    markHintSeen("rest");
    Storage.setItemSync("workout.skipHint", '{"shownIn":["w1"]}');
    resetHints();
    expect(isHintSeen("rest")).toBe(false);
    expect(Storage.getItemSync("hints.seen")).toBeNull();
    expect(Storage.getItemSync("workout.skipHint")).toBeNull();
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `npx jest src/settings/__tests__/hintsSeen.test.ts`
Expected: FAIL, "Cannot find module '../hintsSeen'".

- [ ] **Step 3: Write the implementation** in `mobile/src/settings/hintsSeen.ts`:

```ts
import { useSyncExternalStore } from "react";
import { Storage } from "expo-sqlite/kv-store";
import type { HintId } from "../workout/hints";

const KEY = "hints.seen";
/** Piece ③'s swipe-to-skip hint keeps its own state; Reset hints clears it too */
const SKIP_HINT_KEY = "workout.skipHint";

/** The stored list: a JSON array of hint ids. Missing or broken reads as none seen */
export const parseHintsSeen = (raw: string | null): string[] => {
  try {
    const v: unknown = JSON.parse(raw ?? "[]");
    return Array.isArray(v) ? v.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
};

const read = () => {
  try {
    return parseHintsSeen(Storage.getItemSync(KEY));
  } catch {
    return [];
  }
};

// Read once, then kept here: every screen asks on each render, and all of them redraw on a change
let current: readonly string[] | null = null;
const seenList = () => (current ??= read());
const listeners = new Set<() => void>();
const changed = () => listeners.forEach(l => l());

export const isHintSeen = (id: HintId) => seenList().includes(id);

export const markHintsSeen = (ids: readonly HintId[]) => {
  const before = seenList();
  const fresh = ids.filter(id => !before.includes(id));
  if (!fresh.length) return;
  current = [...before, ...fresh];
  try {
    Storage.setItemSync(KEY, JSON.stringify(current));
  } catch {
    // Not saved: the hint may show once more after the app restarts
  }
  changed();
};

export const markHintSeen = (id: HintId) => markHintsSeen([id]);

/** Settings' Reset hints: every coach mark, and piece ③'s skip hint, show again */
export const resetHints = () => {
  current = [];
  try {
    Storage.removeItemSync(KEY);
    Storage.removeItemSync(SKIP_HINT_KEY);
  } catch {
    // Not cleared: the hints stay seen
  }
  changed();
};

export const subscribeHintsSeen = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

/** Whether the hint was seen, redrawing when any screen marks it or Reset hints runs */
export const useHintSeen = (id: HintId) =>
  useSyncExternalStore(subscribeHintsSeen, () => isHintSeen(id));
```

- [ ] **Step 4: Run it to see it pass**

Run: `npx jest src/settings/__tests__/hintsSeen.test.ts` → PASS. Then `npx tsc --noEmit -p .` → no output.

- [ ] **Step 5: Commit**

Stage and commit with the `commit` skill:

```bash
git add mobile/src/settings/hintsSeen.ts mobile/src/settings/__tests__/hintsSeen.test.ts
```

Message: `feat(hints): Store seen hints in kv store`. Body: "One kv-store key, hints.seen, lists the hints already closed. Marking and resetting tell every mounted screen, and reset also clears the swipe-to-skip hint's key." Last line `Changelog: Feature`.

---


### Task 3: The one-at-a-time slot

**Files:**
- Create: `mobile/src/components/hints/hintSlot.ts`
- Test: `mobile/src/components/hints/__tests__/hintSlot.test.ts`

This is the `useHintSlot()` piece ③ imports: it returns the id holding the slot, or null.

- [ ] **Step 1: Write the failing test** in `mobile/src/components/hints/__tests__/hintSlot.test.ts`:

```ts
import { describe, expect, it, jest } from "@jest/globals";
import { claimHintSlot, hintSlotHolder, releaseHintSlot, subscribeHintSlot } from "../hintSlot";

describe("hintSlot", () => {
  it("has one holder at a time", () => {
    expect(hintSlotHolder()).toBeNull();
    expect(claimHintSlot("rest")).toBe(true);
    expect(claimHintSlot("reserve")).toBe(false);
    expect(hintSlotHolder()).toBe("rest");
    releaseHintSlot("rest");
  });

  it("lets the holder claim again", () => {
    expect(claimHintSlot("rest")).toBe(true);
    expect(claimHintSlot("rest")).toBe(true);
    expect(hintSlotHolder()).toBe("rest");
    releaseHintSlot("rest");
  });

  it("frees only for the holder, and tells listeners", () => {
    const heard = jest.fn();
    const off = subscribeHintSlot(heard);
    claimHintSlot("rest");
    releaseHintSlot("reserve");
    expect(hintSlotHolder()).toBe("rest");
    releaseHintSlot("rest");
    expect(hintSlotHolder()).toBeNull();
    expect(claimHintSlot("reserve")).toBe(true);
    // Claimed, released, claimed: the wrong id's release changed nothing
    expect(heard).toHaveBeenCalledTimes(3);
    off();
    releaseHintSlot("reserve");
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `npx jest src/components/hints/__tests__/hintSlot.test.ts`
Expected: FAIL, "Cannot find module '../hintSlot'".

- [ ] **Step 3: Write the implementation** in `mobile/src/components/hints/hintSlot.ts`:

```ts
import { useSyncExternalStore } from "react";

/**
 * One coach mark at a time (roadmap 9 ②): the slot holds the id of the hint on screen, or null.
 * A hint that becomes ready while another holds it waits and tries again when it frees.
 */
let holder: string | null = null;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach(l => l());

/**
 * Takes the slot for `id`. True when it was free or already `id`'s. Checks and sets in one step,
 * so two hints ready in the same render can't both get it.
 */
export const claimHintSlot = (id: string) => {
  if (holder === id) return true;
  if (holder !== null) return false;
  holder = id;
  changed();
  return true;
};

/** Frees the slot, if `id` holds it */
export const releaseHintSlot = (id: string) => {
  if (holder !== id) return;
  holder = null;
  changed();
};

export const hintSlotHolder = () => holder;

export const subscribeHintSlot = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

/** The id of the hint holding the slot, or null when it is free; redraws on every change */
export const useHintSlot = () => useSyncExternalStore(subscribeHintSlot, hintSlotHolder);
```

- [ ] **Step 4: Run it to see it pass**

Run: `npx jest src/components/hints/__tests__/hintSlot.test.ts` → PASS. Then `npx tsc --noEmit -p .` → no output.

- [ ] **Step 5: Commit**

Stage and commit with the `commit` skill:

```bash
git add mobile/src/components/hints/hintSlot.ts mobile/src/components/hints/__tests__/hintSlot.test.ts
```

Message: `feat(hints): Add one-at-a-time hint slot`. Body: "Coach marks share one slot: a hint ready while another shows waits for it. Piece three's skip caption reads the holder through useHintSlot." Last line `Changelog: Feature`.

---


### Task 4: Where a coach mark sits

**Files:**
- Create: `mobile/src/components/hints/hintPlace.ts`
- Test: `mobile/src/components/hints/__tests__/hintPlace.test.ts`

- [ ] **Step 1: Write the failing test** in `mobile/src/components/hints/__tests__/hintPlace.test.ts`:

```ts
import { describe, expect, it } from "@jest/globals";
import {
  ARROW,
  inHost,
  insideBounds,
  MARK_EDGE,
  MARK_GAP,
  placeMark,
  type HintBounds,
} from "../hintPlace";

const phone: HintBounds = { width: 400, height: 800, top: 40, bottom: 20 };
const at = (x: number, y: number, width = 80, height = 30) => ({ x, y, width, height });

describe("insideBounds", () => {
  it("takes a target fully on screen", () => {
    expect(insideBounds(at(10, 100), phone)).toBe(true);
    expect(insideBounds(at(0, 40, 400, 740), phone)).toBe(true);
  });

  it("turns down a target cut by an edge or a bar", () => {
    expect(insideBounds(at(10, 20), phone)).toBe(false);
    expect(insideBounds(at(10, 770), phone)).toBe(false);
    expect(insideBounds(at(-30, 100), phone)).toBe(false);
    expect(insideBounds(at(350, 100), phone)).toBe(false);
  });

  it("turns down a target with no size", () => {
    expect(insideBounds(at(0, 0, 0, 0), phone)).toBe(false);
  });
});

describe("placeMark", () => {
  it("goes under a target with room below, its arrow on the target's middle", () => {
    const p = placeMark(at(160, 100), phone);
    expect(p).toEqual({
      left: 50,
      width: 300,
      below: true,
      top: 100 + 30 + MARK_GAP + ARROW,
      arrowX: 150,
    });
  });

  it("goes above a target near the bottom", () => {
    const p = placeMark(at(160, 700), phone);
    expect(p.below).toBe(false);
    expect(p.bottom).toBe(800 - 700 + MARK_GAP + ARROW);
    expect(p.top).toBeUndefined();
  });

  it("stays inside the screen's sides, the arrow still over the target", () => {
    const p = placeMark(at(0, 100, 40, 30), phone);
    expect(p.left).toBe(MARK_EDGE);
    expect(p.arrowX).toBe(18);
    const q = placeMark(at(360, 100, 40, 30), phone);
    expect(q.left + q.width).toBe(400 - MARK_EDGE);
    // Held off the rounded corner, still over the target (360–400)
    expect(q.arrowX).toBe(q.width - 18);
    expect(q.left + q.arrowX).toBeGreaterThanOrEqual(360);
  });

  it("narrows on a small screen", () => {
    expect(placeMark(at(100, 100), { ...phone, width: 300 }).width).toBe(300 - 2 * MARK_EDGE);
  });

  it("takes the roomier side when neither fits", () => {
    const short: HintBounds = { width: 400, height: 300, top: 0, bottom: 0 };
    expect(placeMark(at(100, 160, 80, 30), short).below).toBe(false);
    expect(placeMark(at(100, 100, 80, 30), short).below).toBe(true);
  });
});

describe("inHost", () => {
  it("is the window place in a host that fills the window", () => {
    const p = placeMark(at(160, 100), phone);
    expect(inHost(p, { x: 0, y: 0, height: 800 }, 800)).toEqual({
      left: p.left,
      width: p.width,
      top: p.top,
      bottom: undefined,
    });
  });

  it("measures from a shorter host's own bottom (a tab screen over the tab bar)", () => {
    const p = placeMark(at(160, 700), phone);
    // The bubble's bottom sits at window y 700 - 12 = 688; the host ends at 716
    expect(inHost(p, { x: 0, y: 0, height: 716 }, 800).bottom).toBe(716 - 688);
  });

  it("moves a below place up by where the host starts", () => {
    const p = placeMark(at(160, 100), phone);
    expect(inHost(p, { x: 0, y: 50, height: 750 }, 800).top).toBe(p.top! - 50);
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `npx jest src/components/hints/__tests__/hintPlace.test.ts`
Expected: FAIL, "Cannot find module '../hintPlace'".

- [ ] **Step 3: Write the implementation** in `mobile/src/components/hints/hintPlace.ts`:

```ts
import type { MenuAnchor } from "../ui/PopoverMenu";

/**
 * The part of the window a target must sit in to get its coach mark: the window, less what covers
 * its edges (the status bar, a slim bar, a tab bar), as distances from the top and the bottom.
 */
export type HintBounds = { width: number; height: number; top: number; bottom: number };

// measureInWindow rounds to fractions of a pixel
const SLACK = 1;

/** Whether the whole target is on screen; a target with no size (not laid out, or gone) isn't */
export const insideBounds = (a: MenuAnchor, b: HintBounds) =>
  a.width > 0 &&
  a.height > 0 &&
  a.x >= -SLACK &&
  a.y >= b.top - SLACK &&
  a.x + a.width <= b.width + SLACK &&
  a.y + a.height <= b.height - b.bottom + SLACK;

/** The bubble's widest, and its gap from the screen's sides */
export const MARK_MAX_WIDTH = 300;
export const MARK_EDGE = 12;
/** Between the target and the arrow's tip */
export const MARK_GAP = 4;
/** The arrow's height, and how close its middle may come to the bubble's rounded corners */
export const ARROW = 8;
const ARROW_INSET = 18;
/** A rough bubble height (title, two lines, Got it), to pick the side with room */
export const MARK_HEIGHT = 120;

export type MarkPlace = {
  left: number;
  width: number;
  /** Under the target, pointing up; else above it, pointing down */
  below: boolean;
  /** From the window's top when below, else from its bottom, so its height needn't be known */
  top?: number;
  bottom?: number;
  /** The arrow's middle, from the bubble's left */
  arrowX: number;
};

/**
 * Where the coach mark goes: under the target when there is room, else above it when there is
 * room, else on the roomier side. Never over the target; inside the screen's sides.
 */
export const placeMark = (a: MenuAnchor, b: HintBounds): MarkPlace => {
  const width = Math.min(MARK_MAX_WIDTH, b.width - 2 * MARK_EDGE);
  const centre = a.x + a.width / 2;
  const left = Math.min(Math.max(MARK_EDGE, centre - width / 2), b.width - MARK_EDGE - width);
  const arrowX = Math.min(Math.max(ARROW_INSET, centre - left), width - ARROW_INSET);
  const roomBelow = b.height - b.bottom - (a.y + a.height);
  const roomAbove = a.y - b.top;
  const need = MARK_HEIGHT + ARROW + MARK_GAP;
  const below = roomBelow >= need || (roomAbove < need && roomBelow >= roomAbove);
  return below
    ? { left, width, below, top: a.y + a.height + MARK_GAP + ARROW, arrowX }
    : { left, width, below, bottom: b.height - a.y + MARK_GAP + ARROW, arrowX };
};

/** Where the coach mark's host sits in the window (its measureInWindow) */
export type HostFrame = { x: number; y: number; height: number };

/**
 * The place in the host's own coordinates. A host needn't fill the window: a tab screen ends
 * above the tab bar, so a bubble placed from the window's bottom would float too high.
 */
export const inHost = (p: MarkPlace, host: HostFrame, windowHeight: number) => ({
  left: p.left - host.x,
  width: p.width,
  top: p.top != null ? p.top - host.y : undefined,
  bottom: p.bottom != null ? host.y + host.height - (windowHeight - p.bottom) : undefined,
});
```

- [ ] **Step 4: Run it to see it pass**

Run: `npx jest src/components/hints/__tests__/hintPlace.test.ts` → PASS. Then `npx tsc --noEmit -p .` → no output.

- [ ] **Step 5: Commit**

Stage and commit with the `commit` skill:

```bash
git add mobile/src/components/hints/hintPlace.ts mobile/src/components/hints/__tests__/hintPlace.test.ts
```

Message: `feat(hints): Place coach marks beside targets`. Body: "Pure placement for coach marks: whether a target is fully on screen, above or below whichever has room, the arrow over the target, and the move into a host that doesn't start at the window's top." Last line `Changelog: Feature`.

---


### Task 5: Hint controller and useHint

**Files:**
- Create: `mobile/src/components/hints/hintController.ts`
- Create: `mobile/src/components/hints/useHint.ts`
- Test: `mobile/src/components/hints/__tests__/hintController.test.ts`

The rules live in a plain controller so they can be tested without a renderer; `useHint` only wires it to React. `targetRef` is a callback ref: destructure it before `ref=` (see the doc comment).

- [ ] **Step 1: Write the failing test** in `mobile/src/components/hints/__tests__/hintController.test.ts`:

```ts
import { beforeEach, describe, expect, it, jest } from "@jest/globals";

jest.mock("expo-sqlite/kv-store", () => require("../../../test/kvStoreMock"));

import { isHintSeen, markHintSeen, resetHints } from "../../../settings/hintsSeen";
import type { HintId } from "../../../workout/hints";
import { createHint, type HintTarget } from "../hintController";
import type { HintBounds } from "../hintPlace";
import { hintSlotHolder } from "../hintSlot";

const bounds: HintBounds = { width: 400, height: 800, top: 40, bottom: 20 };

/** A View stand-in that answers measureInWindow at once with where it is */
const node = (x: number, y: number, width = 80, height = 30): HintTarget => ({
  measureInWindow: done => done(x, y, width, height),
});

/** A hint whose screen is up, with its target on screen */
const mounted = (id: HintId, target = node(20, 200), ready = true) => {
  const hint = createHint(id);
  const disconnect = hint.connect();
  hint.setTarget(target);
  hint.update({ ready, bounds });
  return { hint, disconnect };
};

const open: { disconnect: () => void }[] = [];
const mount = (...args: Parameters<typeof mounted>) => {
  const m = mounted(...args);
  open.push(m);
  return m.hint;
};

describe("createHint", () => {
  beforeEach(() => {
    open.splice(0).forEach(m => m.disconnect());
    resetHints();
  });

  it("shows when ready, unseen and inside the window", () => {
    const hint = mount("rest");
    expect(hint.view()).toEqual({ show: true, anchor: { x: 20, y: 200, width: 80, height: 30 } });
    expect(hintSlotHolder()).toBe("rest");
  });

  it("doesn't show when not ready, seen, or not fully inside", () => {
    expect(mount("rest", node(20, 200), false).view().show).toBe(false);
    open.splice(0).forEach(m => m.disconnect());
    markHintSeen("steps");
    expect(mount("steps").view().show).toBe(false);
    expect(mount("badge", node(20, 20)).view().show).toBe(false);
    expect(mount("effort", node(20, 790)).view().show).toBe(false);
    expect(hintSlotHolder()).toBeNull();
  });

  it("shows once it becomes ready", () => {
    const hint = mount("rest", node(20, 200), false);
    hint.update({ ready: true, bounds });
    expect(hint.view().show).toBe(true);
  });

  it("makes a second hint wait, then shows it when the slot frees", () => {
    const first = mount("reserve");
    const second = mount("rest", node(20, 400));
    expect(first.view().show).toBe(true);
    expect(second.view().show).toBe(false);
    first.close();
    expect(second.view()).toEqual({
      show: true,
      anchor: { x: 20, y: 400, width: 80, height: 30 },
    });
    expect(hintSlotHolder()).toBe("rest");
  });

  it("marks the hint seen on close", () => {
    const hint = mount("rest");
    hint.close();
    expect(isHintSeen("rest")).toBe(true);
    expect(hint.view().show).toBe(false);
    expect(hintSlotHolder()).toBeNull();
    // Seen for good: measuring again shows nothing
    hint.measure();
    expect(hint.view().show).toBe(false);
  });

  it("hides on dismiss without marking it seen, until measured again", () => {
    const hint = mount("rest");
    hint.dismiss();
    expect(hint.view().show).toBe(false);
    expect(isHintSeen("rest")).toBe(false);
    expect(hintSlotHolder()).toBeNull();
    // A target swapped in while dismissed (the hero scrolled away) waits for the measure
    hint.setTarget(node(20, 60));
    expect(hint.view().show).toBe(false);
    hint.measure();
    expect(hint.view().show).toBe(true);
  });

  it("hides on unmount without marking it seen", () => {
    const { hint, disconnect } = mounted("rest");
    expect(hint.view().show).toBe(true);
    disconnect();
    expect(hint.view().show).toBe(false);
    expect(isHintSeen("rest")).toBe(false);
    expect(hintSlotHolder()).toBeNull();
  });

  it("hides when its target goes, and shows on the next one", () => {
    const hint = mount("rest");
    hint.setTarget(null);
    expect(hint.view().show).toBe(false);
    expect(hintSlotHolder()).toBeNull();
    hint.setTarget(node(20, 60));
    expect(hint.view().anchor?.y).toBe(60);
  });

  it("hides when marked seen on another screen", () => {
    const hint = mount("rest");
    markHintSeen("rest");
    expect(hint.view().show).toBe(false);
    expect(hintSlotHolder()).toBeNull();
  });

  it("ignores a measure that comes back after it was dismissed", () => {
    let answer: (() => void) | null = null;
    const slow: HintTarget = {
      measureInWindow: done => {
        answer = () => done(20, 200, 80, 30);
      },
    };
    const hint = mount("rest", slow);
    hint.dismiss();
    answer!();
    expect(hint.view().show).toBe(false);
    expect(hintSlotHolder()).toBeNull();
  });

  it("tells subscribers when it shows and hides", () => {
    const hint = mount("rest", node(20, 200), false);
    const heard = jest.fn();
    hint.subscribe(heard);
    hint.update({ ready: true, bounds });
    hint.dismiss();
    expect(heard).toHaveBeenCalledTimes(2);
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `npx jest src/components/hints/__tests__/hintController.test.ts`
Expected: FAIL, "Cannot find module '../hintController'".

- [ ] **Step 3: Write the implementation** in `mobile/src/components/hints/hintController.ts`:

```ts
import { isHintSeen, markHintSeen, subscribeHintsSeen } from "../../settings/hintsSeen";
import type { HintId } from "../../workout/hints";
import type { MenuAnchor } from "../ui/PopoverMenu";
import { insideBounds, type HintBounds } from "./hintPlace";
import { claimHintSlot, hintSlotHolder, releaseHintSlot, subscribeHintSlot } from "./hintSlot";

/** What a hint needs of its target: a View, in the app */
export type HintTarget = {
  measureInWindow: (done: (x: number, y: number, width: number, height: number) => void) => void;
};

/** What goes on the target's `ref` (useHint's `targetRef`, useTour's `refs`) */
export type HintRef = (node: HintTarget | null) => void;

export type HintView = { show: boolean; anchor: MenuAnchor | null };

const HIDDEN: HintView = { show: false, anchor: null };

/**
 * One coach mark's rules, without React (useHint wraps it). It shows when it is ready, not seen,
 * its target measures fully inside the bounds and it holds the one-at-a-time slot. `close` marks
 * it seen; `dismiss` (a scroll), the target going and the screen going only hide it, so it shows
 * again the next time it is ready. Hidden by `dismiss`, it waits for the next `measure` call.
 */
export const createHint = (id: HintId) => {
  let ready = false;
  let bounds: HintBounds = { width: 0, height: 0, top: 0, bottom: 0 };
  let target: HintTarget | null = null;
  let connected = false;
  /** Hidden by a scroll: no showing again until the screen measures once more */
  let dismissed = false;
  /** Measured inside the bounds, but another hint held the slot */
  let waiting = false;
  let view: HintView = HIDDEN;
  const listeners = new Set<() => void>();

  const live = () => connected && ready && !isHintSeen(id);
  const set = (next: HintView) => {
    if (next.show === view.show && next.anchor === view.anchor) return;
    view = next;
    listeners.forEach(l => l());
  };
  const hide = () => {
    waiting = false;
    releaseHintSlot(id);
    set(HIDDEN);
  };

  const measureNow = () => {
    const node = target;
    if (!live() || !node) return;
    node.measureInWindow((x, y, width, height) => {
      // Things may have moved on while the measure was on its way
      if (!live() || dismissed || target !== node) return;
      const anchor = { x, y, width, height };
      if (!insideBounds(anchor, bounds)) return hide();
      if (!claimHintSlot(id)) {
        waiting = true;
        return;
      }
      waiting = false;
      set({ show: true, anchor });
    });
  };

  const onSlot = () => {
    if (waiting && hintSlotHolder() === null) measureNow();
  };
  // Seen on another screen, or reset in Settings
  const onSeen = () => {
    if (view.show && isHintSeen(id)) hide();
  };

  return {
    view: () => view,
    subscribe: (l: () => void) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    /** While the screen is up; the returned function is for when it goes */
    connect: () => {
      connected = true;
      const offSlot = subscribeHintSlot(onSlot);
      const offSeen = subscribeHintsSeen(onSeen);
      measureNow();
      return () => {
        connected = false;
        offSlot();
        offSeen();
        hide();
      };
    },
    update: (next: { ready: boolean; bounds: HintBounds }) => {
      const was = ready;
      ready = next.ready;
      bounds = next.bounds;
      if (!ready) {
        dismissed = false;
        hide();
      } else if (!was) measureNow();
    },
    /** The target's View, or null when it goes */
    setTarget: ((node: HintTarget | null) => {
      target = node;
      if (!node) hide();
      else if (!dismissed) measureNow();
    }) as HintRef,
    /** Measures again (on layout, after a scroll settles) and shows if it fits */
    measure: () => {
      dismissed = false;
      measureNow();
    },
    /** ✕, Got it, or the control itself tapped: seen for good */
    close: () => {
      markHintSeen(id);
      hide();
    },
    /** Hidden, not seen: a scroll, or the hint isn't wanted right now */
    dismiss: () => {
      dismissed = true;
      hide();
    },
  };
};

export type Hint = ReturnType<typeof createHint>;
```

- [ ] **Step 4: Write `mobile/src/components/hints/useHint.ts`** (React glue over the module above; no test of its own, see Spec deviations 3):

```ts
import { useEffect, useState, useSyncExternalStore } from "react";
import { useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { HintId } from "../../workout/hints";
import { createHint } from "./hintController";

/**
 * A coach mark for one control (roadmap 9 ②). Put `targetRef` on the control's View
 * (`collapsable={false}`) and render `<CoachMark>` with `anchor` while `show` is true. It measures
 * when it becomes ready and when its target appears; call `measure()` again after the target
 * moves (on layout, once a scroll settles). The control's own onPress calls `close()`; a scroll
 * calls `dismiss()`. `edges` are the distances from the window's top and bottom that something
 * covers (a slim bar, a tab bar); the safe area by default. Destructure `targetRef` before
 * passing it on (`const { targetRef } = hint; <View ref={targetRef} />`): the React Compiler's
 * lint reads `ref={hint.targetRef}` as reading a ref during render.
 */
export const useHint = (id: HintId, ready: boolean, edges?: { top?: number; bottom?: number }) => {
  const [hint] = useState(() => createHint(id));
  const { show, anchor } = useSyncExternalStore(hint.subscribe, hint.view);
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const top = edges?.top ?? insets.top;
  const bottom = edges?.bottom ?? insets.bottom;
  useEffect(() => hint.connect(), [hint]);
  useEffect(() => {
    hint.update({ ready, bounds: { width: window.width, height: window.height, top, bottom } });
  }, [hint, ready, window.width, window.height, top, bottom]);
  return {
    show,
    anchor,
    targetRef: hint.setTarget,
    measure: hint.measure,
    close: hint.close,
    dismiss: hint.dismiss,
  };
};
```

- [ ] **Step 5: Run it to see it pass**

Run: `npx jest src/components/hints/__tests__/hintController.test.ts` → PASS. Then `npx tsc --noEmit -p .` → no output.

- [ ] **Step 6: Commit**

Stage and commit with the `commit` skill:

```bash
git add mobile/src/components/hints/hintController.ts mobile/src/components/hints/useHint.ts mobile/src/components/hints/__tests__/hintController.test.ts
```

Message: `feat(hints): Add hint controller and useHint`. Body: "A hint shows when it is ready, unseen, holds the slot and its target measured fully on screen. Close marks it seen; dismiss, unmount and a target swap only hide it." Last line `Changelog: Feature`.

---


### Task 6: Scrolling hides hints; Modals wait for their slide-in

**Files:**
- Create: `mobile/src/components/hints/hintScroll.ts`
- Create: `mobile/src/components/hints/useAfter.ts`
- Test: `mobile/src/components/hints/__tests__/hintScroll.test.ts`

- [ ] **Step 1: Write the failing test** in `mobile/src/components/hints/__tests__/hintScroll.test.ts`:

```ts
import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { createHintScroll, HINT_SETTLE_MS } from "../hintScroll";

const hint = () => ({ dismiss: jest.fn(), measure: jest.fn() });

describe("createHintScroll", () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it("hides every hint when the list moves", () => {
    const a = hint();
    const b = hint();
    createHintScroll([a, b]).moving();
    expect(a.dismiss).toHaveBeenCalledTimes(1);
    expect(b.dismiss).toHaveBeenCalledTimes(1);
    expect(a.measure).not.toHaveBeenCalled();
  });

  it("measures again a moment after a drag ends", () => {
    const a = hint();
    const scroll = createHintScroll([a]);
    scroll.moving();
    scroll.endDrag();
    jest.advanceTimersByTime(HINT_SETTLE_MS - 1);
    expect(a.measure).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);
    expect(a.measure).toHaveBeenCalledTimes(1);
  });

  it("waits for a fling to stop", () => {
    const a = hint();
    const scroll = createHintScroll([a]);
    scroll.endDrag();
    scroll.moving();
    jest.advanceTimersByTime(HINT_SETTLE_MS);
    expect(a.measure).not.toHaveBeenCalled();
    scroll.settled();
    expect(a.measure).toHaveBeenCalledTimes(1);
  });

  it("measures nothing after it stops", () => {
    const a = hint();
    const scroll = createHintScroll([a]);
    scroll.endDrag();
    scroll.stop();
    jest.advanceTimersByTime(HINT_SETTLE_MS);
    expect(a.measure).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `npx jest src/components/hints/__tests__/hintScroll.test.ts`
Expected: FAIL, "Cannot find module '../hintScroll'".

- [ ] **Step 3: Write the implementation** in `mobile/src/components/hints/hintScroll.ts`:

```ts
import { useEffect, useState } from "react";

type Measured = { dismiss: () => void; measure: () => void };

/** After a drag ends, how long to wait: a fling's momentum starts right after and cancels it */
export const HINT_SETTLE_MS = 150;

/**
 * A list's coach marks while it scrolls (roadmap 9 ②): hidden, not seen, as soon as it moves, and
 * measured again once it rests, so one whose target is still fully on screen comes back.
 */
export const createHintScroll = (hints: readonly Measured[]) => {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const clear = () => {
    if (timer) clearTimeout(timer);
    timer = null;
  };
  const settled = () => {
    clear();
    hints.forEach(h => h.measure());
  };
  const moving = () => {
    clear();
    hints.forEach(h => h.dismiss());
  };
  return {
    moving,
    endDrag: () => {
      clear();
      timer = setTimeout(settled, HINT_SETTLE_MS);
    },
    settled,
    stop: clear,
  };
};

/**
 * The scroll handlers for a list with coach marks. Spread `props` on a ScrollView; an animated
 * scroll handler calls `moving`, `endDrag` and `settled` through runOnJS instead.
 */
export const useHintScroll = (...hints: Measured[]) => {
  // A hint's dismiss and measure never change, so the first render's are kept
  const [scroll] = useState(() => createHintScroll(hints));
  useEffect(() => scroll.stop, [scroll]);
  return {
    ...scroll,
    props: {
      onScrollBeginDrag: scroll.moving,
      onScrollEndDrag: scroll.endDrag,
      onMomentumScrollBegin: scroll.moving,
      onMomentumScrollEnd: scroll.settled,
    },
  };
};
```

- [ ] **Step 4: Write `mobile/src/components/hints/useAfter.ts`** (React glue over the module above; no test of its own, see Spec deviations 3):

```ts
import { useEffect, useState } from "react";

/** A Sheet's or a full-screen Modal's slide-in, with room to spare */
export const SLIDE_IN_MS = 450;

/**
 * False until `ms` after the caller mounts. A coach mark in a Modal waits for its slide-in, so
 * its target isn't measured mid-slide (roadmap 9 ②, Hosts).
 */
export const useAfter = (ms: number) => {
  const [done, setDone] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setDone(true), ms);
    return () => clearTimeout(t);
  }, [ms]);
  return done;
};
```

- [ ] **Step 5: Run it to see it pass**

Run: `npx jest src/components/hints/__tests__/hintScroll.test.ts` → PASS. Then `npx tsc --noEmit -p .` → no output.

- [ ] **Step 6: Commit**

Stage and commit with the `commit` skill:

```bash
git add mobile/src/components/hints/hintScroll.ts mobile/src/components/hints/useAfter.ts mobile/src/components/hints/__tests__/hintScroll.test.ts
```

Message: `feat(hints): Hide hints while lists scroll`. Body: "A list's coach marks hide unseen as it starts moving and measure again once it rests. useAfter waits out a sheet's or the finish page's slide-in before measuring." Last line `Changelog: Feature`.

---


### Task 7: The tour

**Files:**
- Create: `mobile/src/components/hints/tour.ts`
- Create: `mobile/src/components/hints/useTour.ts`
- Test: `mobile/src/components/hints/__tests__/tour.test.ts`

- [ ] **Step 1: Write the failing test** in `mobile/src/components/hints/__tests__/tour.test.ts`:

```ts
import { beforeEach, describe, expect, it, jest } from "@jest/globals";

jest.mock("expo-sqlite/kv-store", () => require("../../../test/kvStoreMock"));

import { isHintSeen, markHintSeen, resetHints } from "../../../settings/hintsSeen";
import { PROGRESS_TOUR, type HintId } from "../../../workout/hints";
import type { HintTarget } from "../hintController";
import type { HintBounds } from "../hintPlace";
import { claimHintSlot, hintSlotHolder, releaseHintSlot } from "../hintSlot";
import { createTour, TOUR_SETTLE_MS } from "../tour";

const bounds: HintBounds = { width: 400, height: 800, top: 100, bottom: 80 };

/**
 * A scroll list of targets at content positions; `scrollY` moves them all. A target's window y is
 * its content y less the scroll, plus where the list starts (100)
 */
const list = (tops: Partial<Record<HintId, number>>, height = 60) => {
  let scrollY = 0;
  const waits: (() => void)[] = [];
  const node = (top: number): HintTarget => ({
    measureInWindow: done => done(16, 100 + top - scrollY, 368, height),
  });
  const tour = createTour(PROGRESS_TOUR, {
    target: id => (tops[id] == null ? null : node(tops[id])),
    wait: (ms, then) => {
      expect(ms).toBe(TOUR_SETTLE_MS);
      waits.push(then);
      return () => waits.splice(waits.indexOf(then), 1);
    },
  });
  tour.update({ bounds, scrollBy: dy => (scrollY = Math.max(0, scrollY + dy)) });
  /** Lets the scroll settle */
  const settle = () => waits.splice(0).forEach(w => w());
  return { tour, settle, scrolled: () => scrollY };
};

describe("createTour", () => {
  beforeEach(() => {
    resetHints();
    if (hintSlotHolder()) releaseHintSlot(hintSlotHolder()!);
  });

  it("steps in order, marking each seen on Next", () => {
    const { tour } = list({ balance: 50, next: 200, achievements: 350 });
    tour.start();
    expect(tour.view().step).toBe("balance");
    expect(hintSlotHolder()).toBe("balance");
    tour.next();
    expect(isHintSeen("balance")).toBe(true);
    expect(tour.view().step).toBe("next");
    tour.next();
    expect(tour.view()).toEqual({
      step: "achievements",
      anchor: { x: 16, y: 450, width: 368, height: 60 },
    });
    tour.next();
    expect(tour.view().step).toBeNull();
    expect(PROGRESS_TOUR.every(isHintSeen)).toBe(true);
    expect(hintSlotHolder()).toBeNull();
  });

  it("scrolls a step into view, waits for it to settle, then shows it", () => {
    const { tour, settle, scrolled } = list({ balance: 900, next: 1000, achievements: 1100 });
    tour.start();
    expect(tour.view().step).toBeNull();
    // Its top a third of the way down the 620 px that show
    expect(scrolled()).toBe(900 + 100 - (100 + 620 / 3));
    settle();
    expect(tour.view().step).toBe("balance");
  });

  it("skips a missing target without marking it seen", () => {
    const { tour } = list({ balance: 50, achievements: 350 });
    tour.start();
    tour.next();
    expect(tour.view().step).toBe("achievements");
    expect(isHintSeen("next")).toBe(false);
  });

  it("skips a target rendered as nothing", () => {
    const { tour } = list({ balance: 50, next: 200 }, 0);
    tour.start();
    expect(tour.view().step).toBeNull();
    expect(PROGRESS_TOUR.some(isHintSeen)).toBe(false);
  });

  it("skips a target that can't be brought fully into view", () => {
    const { tour, settle } = list({ balance: 50, next: 200 }, 700);
    tour.start();
    // Balance, then next: each scrolled once, then passed over
    settle();
    settle();
    expect(tour.view().step).toBeNull();
    expect(isHintSeen("balance")).toBe(false);
  });

  it("marks all three seen on ✕", () => {
    const { tour } = list({ balance: 50, next: 200, achievements: 350 });
    tour.start();
    tour.close();
    expect(tour.view().step).toBeNull();
    expect(PROGRESS_TOUR.every(isHintSeen)).toBe(true);
    expect(hintSlotHolder()).toBeNull();
  });

  it("ends without marking anything on a scroll by hand", () => {
    const { tour, settle } = list({ balance: 50, next: 900 });
    tour.start();
    tour.next();
    tour.stop();
    settle();
    expect(tour.view().step).toBeNull();
    expect(isHintSeen("balance")).toBe(true);
    expect(isHintSeen("next")).toBe(false);
  });

  it("starts again at the first step not seen", () => {
    markHintSeen("balance");
    const { tour } = list({ balance: 50, next: 200, achievements: 350 });
    tour.start();
    expect(tour.view().step).toBe("next");
  });

  it("waits while another hint holds the slot", () => {
    claimHintSlot("rest");
    const { tour } = list({ balance: 50 });
    tour.start();
    expect(tour.view().step).toBeNull();
    releaseHintSlot("rest");
    expect(tour.view().step).toBe("balance");
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `npx jest src/components/hints/__tests__/tour.test.ts`
Expected: FAIL, "Cannot find module '../tour'".

- [ ] **Step 3: Write the implementation** in `mobile/src/components/hints/tour.ts`:

```ts
import { isHintSeen, markHintSeen, markHintsSeen } from "../../settings/hintsSeen";
import type { HintId } from "../../workout/hints";
import type { MenuAnchor } from "../ui/PopoverMenu";
import type { HintTarget } from "./hintController";
import { insideBounds, type HintBounds } from "./hintPlace";
import { claimHintSlot, hintSlotHolder, releaseHintSlot, subscribeHintSlot } from "./hintSlot";

/** How long a scroll to the next step takes to settle before it is measured */
export const TOUR_SETTLE_MS = 400;

export type TourView = { step: HintId | null; anchor: MenuAnchor | null };

export type TourDeps = {
  /** The step's target View; null when it isn't rendered */
  target: (id: HintId) => HintTarget | null;
  /** Runs `then` after `ms`; returns a cancel */
  wait: (ms: number, then: () => void) => () => void;
};

/** The screen's side: where targets must sit, and how to scroll its list (down for positive) */
export type TourScreen = { bounds: HintBounds; scrollBy: (dy: number) => void };

const NONE: TourView = { step: null, anchor: null };

/**
 * A run of coach marks, one after another (the Progress tour, roadmap 9 ②), without React
 * (useTour wraps it). Each step's target is scrolled into view, measured once the scroll settles,
 * then shown. A step whose target isn't rendered, has no size or can't be brought fully into
 * view is skipped and not marked seen; steps seen before are passed over. `next` marks the step
 * seen and goes on; `close` (✕) ends the tour and marks every step seen; `stop` (a scroll by hand,
 * the screen going) ends it and marks nothing.
 */
export const createTour = (ids: readonly HintId[], deps: TourDeps) => {
  let running = false;
  let index = -1;
  let view: TourView = NONE;
  let waitingSlot = false;
  let cancelWait: (() => void) | null = null;
  let offSlot: (() => void) | null = null;
  let screen: TourScreen = {
    bounds: { width: 0, height: 0, top: 0, bottom: 0 },
    scrollBy: () => {},
  };
  const listeners = new Set<() => void>();

  const set = (next: TourView) => {
    if (next.step === view.step && next.anchor === view.anchor) return;
    view = next;
    listeners.forEach(l => l());
  };
  const hideStep = () => {
    if (view.step) releaseHintSlot(view.step);
    set(NONE);
  };
  const finish = () => {
    running = false;
    waitingSlot = false;
    cancelWait?.();
    cancelWait = null;
    offSlot?.();
    offSlot = null;
    hideStep();
  };

  const tryStep = (scrolled: boolean) => {
    const id = ids[index];
    const node = deps.target(id);
    if (!node) return advance();
    node.measureInWindow((x, y, width, height) => {
      if (!running || ids[index] !== id) return;
      const anchor = { x, y, width, height };
      // Rendered as nothing (NextWorkoutCard with no group behind): skipped
      if (!width || !height) return advance();
      const b = screen.bounds;
      if (insideBounds(anchor, b)) {
        if (!claimHintSlot(id)) {
          waitingSlot = true;
          return;
        }
        set({ step: id, anchor });
        return;
      }
      if (scrolled) return advance();
      // Its top a third of the way down the part of the list that shows
      screen.scrollBy(y - (b.top + (b.height - b.top - b.bottom) / 3));
      cancelWait = deps.wait(TOUR_SETTLE_MS, () => {
        cancelWait = null;
        tryStep(true);
      });
    });
  };

  const advance = () => {
    hideStep();
    index++;
    while (index < ids.length && isHintSeen(ids[index])) index++;
    if (index >= ids.length) return finish();
    tryStep(false);
  };

  const onSlot = () => {
    if (!waitingSlot || hintSlotHolder() !== null) return;
    waitingSlot = false;
    tryStep(false);
  };

  return {
    view: () => view,
    subscribe: (l: () => void) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    /** The latest bounds and scroll; read when a step is measured */
    update: (next: TourScreen) => {
      screen = next;
    },
    /** From the first step not seen yet; nothing while it runs */
    start: () => {
      if (running) return;
      running = true;
      index = -1;
      offSlot = subscribeHintSlot(onSlot);
      advance();
    },
    /** Next, or Got it on the last step */
    next: () => {
      if (!view.step) return;
      markHintSeen(view.step);
      advance();
    },
    /** ✕: ends the tour, every step seen */
    close: () => {
      if (!running) return;
      markHintsSeen(ids);
      finish();
    },
    /** A scroll by hand, or the screen going: ends the tour, nothing seen */
    stop: () => {
      if (running) finish();
    },
  };
};

export type Tour = ReturnType<typeof createTour>;
```

- [ ] **Step 4: Write `mobile/src/components/hints/useTour.ts`** (React glue over the module above; no test of its own, see Spec deviations 3):

```ts
import { useEffect, useState, useSyncExternalStore } from "react";
import { useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { HintId } from "../../workout/hints";
import type { HintRef, HintTarget } from "./hintController";
import { createTour } from "./tour";

/** After the screen turns ready, before the first step: the cards below mount a frame later */
const START_MS = 300;

/**
 * A tour of coach marks, one per id in order (roadmap 9 ②; see createTour). Put `refs[id]` on each
 * step's View (`collapsable={false}`), render `<CoachMark>` for `step` at `anchor`, and call
 * `stop()` from the list's onScrollBeginDrag: a scroll by hand ends the tour. `scrollBy` scrolls
 * the list by that much. `edges` are what covers the window's top and bottom, as in useHint.
 */
export const useTour = <Id extends HintId>(
  ids: readonly Id[],
  ready: boolean,
  scrollBy: (dy: number) => void,
  edges?: { top?: number; bottom?: number }
) => {
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [{ tour, refs }] = useState(() => {
    const nodes = new Map<HintId, HintTarget>();
    const tour = createTour(ids, {
      target: id => nodes.get(id) ?? null,
      wait: (ms, then) => {
        const t = setTimeout(then, ms);
        return () => clearTimeout(t);
      },
    });
    // One ref per step, made once, so the step's View never re-attaches
    const refs = Object.fromEntries(
      ids.map(id => [
        id,
        (node: HintTarget | null) => {
          if (node) nodes.set(id, node);
          else nodes.delete(id);
        },
      ])
    ) as Record<Id, HintRef>;
    return { tour, refs };
  });
  const { step, anchor } = useSyncExternalStore(tour.subscribe, tour.view);
  const top = edges?.top ?? insets.top;
  const bottom = edges?.bottom ?? insets.bottom;
  useEffect(() => {
    tour.update({ bounds: { width: window.width, height: window.height, top, bottom }, scrollBy });
  });
  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(tour.start, START_MS);
    return () => {
      clearTimeout(t);
      tour.stop();
    };
  }, [tour, ready]);
  return {
    step: step as Id | null,
    anchor,
    refs,
    next: tour.next,
    close: tour.close,
    stop: tour.stop,
  };
};
```

- [ ] **Step 5: Run it to see it pass**

Run: `npx jest src/components/hints/__tests__/tour.test.ts` → PASS. Then `npx tsc --noEmit -p .` → no output.

- [ ] **Step 6: Commit**

Stage and commit with the `commit` skill:

```bash
git add mobile/src/components/hints/tour.ts mobile/src/components/hints/useTour.ts mobile/src/components/hints/__tests__/tour.test.ts
```

Message: `feat(hints): Add tour controller and useTour`. Body: "Steps through coach marks in order: scrolls each target into view, measures once it settles, skips missing ones unmarked. Close marks every step seen; a scroll by hand stops it without marking." Last line `Changelog: Feature`.

---


### Task 8: The coach mark

**Files:**
- Create: `mobile/src/components/hints/CoachMarkBubble.tsx`
- Create: `mobile/src/components/hints/CoachMark.tsx`
- Test: `mobile/src/components/hints/__tests__/CoachMarkBubble.test.ts`

The bubble has no hooks, so its test calls it as a function and walks the elements, as ③'s caption test does. `CoachMark` holds the hooks and the Reanimated entering animations; `HintMark` is the shorthand for one `useHint` with Got it.

- [ ] **Step 1: Write the failing test** in `mobile/src/components/hints/__tests__/CoachMarkBubble.test.ts`:

```ts
import { describe, expect, it, jest } from "@jest/globals";
import type { ReactElement, ReactNode } from "react";
import { CoachMarkBubble } from "../CoachMarkBubble";

// No component renderer in this repo: the bubble has no hooks, so call it and walk its elements
type Props = { children?: ReactNode; onPress?: () => void; accessibilityLabel?: string };
const elements = (node: ReactNode): ReactElement<Props>[] => {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!node || typeof node !== "object" || !("props" in node)) return [];
  const el = node as ReactElement<Props>;
  return [el, ...elements(el.props.children)];
};
const texts = (node: ReactNode) =>
  elements(node).flatMap(e => [e.props.children].flat().filter(c => typeof c === "string"));
const pressable = (node: ReactNode, text: string) =>
  elements(node).find(e => typeof e.props.onPress === "function" && texts(e).includes(text))!;

const bubble = (action?: { label: string; onPress: () => void }) => {
  const onClose = jest.fn();
  const tree = CoachMarkBubble({
    title: "Rest",
    body: "It starts after a set.",
    action,
    onClose,
    below: true,
    arrowX: 40,
  });
  return { tree, onClose };
};

describe("CoachMarkBubble", () => {
  it("shows the title, ✕, the body and the action", () => {
    expect(texts(bubble({ label: "Got it", onPress: jest.fn() }).tree)).toEqual([
      "Rest",
      "✕",
      "It starts after a set.",
      "Got it",
    ]);
    expect(texts(bubble().tree)).toEqual(["Rest", "✕", "It starts after a set."]);
  });

  it("calls onClose from ✕ and the action's handler from the action", () => {
    const onPress = jest.fn();
    const { tree, onClose } = bubble({ label: "Next", onPress });
    pressable(tree, "✕").props.onPress!();
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onPress).not.toHaveBeenCalled();
    pressable(tree, "Next").props.onPress!();
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("labels ✕ for a screen reader", () => {
    const close = pressable(bubble().tree, "✕");
    expect(close.props.accessibilityLabel).toBe("Close tip");
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `npx jest src/components/hints/__tests__/CoachMarkBubble.test.ts`
Expected: FAIL, "Cannot find module '../CoachMarkBubble'".

- [ ] **Step 3: Write the implementation** in `mobile/src/components/hints/CoachMarkBubble.tsx`:

```tsx
import React from "react";
import { Pressable, View } from "react-native";
import { P } from "../P";
import { ARROW } from "./hintPlace";

export const MARK_YELLOW = "#FFD60A";
export const MARK_INK = "#1a1a1a";

/** A square turned 45°, half of it showing: the bubble's point toward its target */
const Arrow = ({ x, up }: { x: number; up: boolean }) => {
  const side = ARROW * Math.SQRT2;
  return (
    <View style={{ height: ARROW, overflow: "hidden" }}>
      <View
        style={{
          position: "absolute",
          left: x - side / 2,
          top: up ? ARROW - side / 2 : -side / 2,
          width: side,
          height: side,
          backgroundColor: MARK_YELLOW,
          transform: [{ rotate: "45deg" }],
        }}
      />
    </View>
  );
};

/**
 * The coach mark itself, without its placing (CoachMark does that): a yellow bubble with a bold
 * title, a line or two, ✕ and an optional action ("Got it", "Next"), pointing up at a target
 * under it or down at one above it.
 */
export const CoachMarkBubble = ({
  title,
  body,
  action,
  onClose,
  below,
  arrowX,
}: {
  title: string;
  body: string;
  action?: { label: string; onPress: () => void };
  onClose: () => void;
  /** Under its target: the arrow points up */
  below: boolean;
  arrowX: number;
}) => (
  <View>
    {below && <Arrow x={arrowX} up />}
    <View
      accessibilityLiveRegion="polite"
      className="rounded-[14px] px-3.5 pt-3 pb-2.5"
      style={{ backgroundColor: MARK_YELLOW }}
    >
      <View className="flex-row items-start gap-3">
        <P
          className="flex-1 text-[13px] leading-[17px]"
          fontFamily="Rubik-Bold"
          style={{ color: MARK_INK }}
        >
          {title}
        </P>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close tip"
          onPress={onClose}
          hitSlop={12}
        >
          <P
            className="text-[13px] leading-[17px]"
            fontFamily="Rubik-Bold"
            style={{ color: MARK_INK }}
          >
            ✕
          </P>
        </Pressable>
      </View>
      <P className="mt-1 text-[12px] leading-[16px]" style={{ color: MARK_INK }}>
        {body}
      </P>
      {action && (
        <Pressable
          accessibilityRole="button"
          onPress={action.onPress}
          hitSlop={10}
          className="self-end mt-2"
        >
          <P
            className="text-[13px]"
            fontFamily="Rubik-Bold"
            style={{ color: MARK_INK, textDecorationLine: "underline" }}
          >
            {action.label}
          </P>
        </Pressable>
      )}
    </View>
    {!below && <Arrow x={arrowX} up={false} />}
  </View>
);
```

- [ ] **Step 4: Write `mobile/src/components/hints/CoachMark.tsx`** (React glue over the module above; no test of its own, see Spec deviations 3):

```tsx
import React, { useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  StyleSheet,
  useWindowDimensions,
  View,
  type ViewInstance,
} from "react-native";
import Animated, { FadeIn, useReducedMotion, ZoomIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { MenuAnchor } from "../ui/PopoverMenu";
import { CoachMarkBubble } from "./CoachMarkBubble";
import { inHost, placeMark, type HostFrame } from "./hintPlace";

/**
 * A coach mark (roadmap 9 ②) pointing at `anchor`, a window rectangle from useHint or useTour. It
 * fills its host (the screen, a Sheet's `front`, the finish page) without a backdrop: everything
 * around it still takes taps. It sits above or below the target, whichever has room, and is read
 * out by a screen reader when it appears.
 */
export const CoachMark = ({
  anchor,
  title,
  body,
  action,
  onClose,
}: {
  anchor: MenuAnchor;
  title: string;
  body: string;
  /** "Got it", or "Next" in a tour */
  action?: { label: string; onPress: () => void };
  onClose: () => void;
}) => {
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const host = useRef<ViewInstance>(null);
  // Where the host sits in the window; the bubble waits for it (one frame)
  const [frame, setFrame] = useState<HostFrame | null>(null);
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(`${title}. ${body}`);
  }, [title, body]);
  const place = placeMark(anchor, {
    width: window.width,
    height: window.height,
    top: insets.top,
    bottom: insets.bottom,
  });
  return (
    // Above anything the screen raises, as PopoverMenu is
    <View
      ref={host}
      collapsable={false}
      pointerEvents="box-none"
      style={[StyleSheet.absoluteFill, { zIndex: 100, elevation: 100 }]}
      onLayout={() =>
        host.current?.measureInWindow((x, y, _width, height) => setFrame({ x, y, height }))
      }
    >
      {frame && (
        <Animated.View
          pointerEvents="box-none"
          entering={reduceMotion ? undefined : FadeIn.duration(150)}
          style={StyleSheet.absoluteFill}
        >
          <Animated.View
            entering={
              reduceMotion
                ? undefined
                : ZoomIn.duration(150).withInitialValues({ transform: [{ scale: 0.95 }] })
            }
            style={{ position: "absolute", ...inHost(place, frame, window.height) }}
          >
            <CoachMarkBubble
              title={title}
              body={body}
              action={action}
              onClose={onClose}
              below={place.below}
              arrowX={place.arrowX}
            />
          </Animated.View>
        </Animated.View>
      )}
    </View>
  );
};

/** A useHint's coach mark while it shows; Got it and ✕ close it for good */
export const HintMark = ({
  hint,
  title,
  body,
}: {
  hint: { show: boolean; anchor: MenuAnchor | null; close: () => void };
  title: string;
  body: string;
}) =>
  hint.show && hint.anchor ? (
    <CoachMark
      anchor={hint.anchor}
      title={title}
      body={body}
      action={{ label: "Got it", onPress: hint.close }}
      onClose={hint.close}
    />
  ) : null;
```

- [ ] **Step 5: Run it to see it pass**

Run: `npx jest src/components/hints/__tests__/CoachMarkBubble.test.ts` → PASS. Then `npx tsc --noEmit -p .` → no output.

- [ ] **Step 6: Commit**

Stage and commit with the `commit` skill:

```bash
git add mobile/src/components/hints/CoachMarkBubble.tsx mobile/src/components/hints/CoachMark.tsx mobile/src/components/hints/__tests__/CoachMarkBubble.test.ts
```

Message: `feat(hints): Add coach mark bubble`. Body: "The yellow bubble with title, body, close and Got it or Next, and CoachMark around it: no backdrop, above or below the target, fade and zoom unless Reduce Motion is on, announced to screen readers." Last line `Changelog: Feature`.

---


### Task 9: Reset hints in Settings

**Files:**
- Modify: `mobile/app/settings.tsx`

Piece ① is built first and adds rows at the top of Training, imports after `ClockSheet`, state after `overlayAllowed` and sheets after the notice block. The anchors below avoid those lines, and still match after ①.

- [ ] **Step 1: `app/settings.tsx`**

Near main line 5, replace:

```tsx
import React, { useEffect, useState } from "react";
```

with:

```tsx
import React, { useEffect, useRef, useState } from "react";
```

Near main line 49, replace:

```tsx
import { Divider, Row, Section } from "../src/settings/SettingsRows";
```

with:

```tsx
import { Divider, Row, Section } from "../src/settings/SettingsRows";
import { resetHints } from "../src/settings/hintsSeen";
import { type Toast, WorkoutToast } from "../src/components/workout/WorkoutToast";
```

Near main line 81, replace:

```tsx
  const [breakSec, setBreakSec] = useState(loadBreakSec);
```

with:

```tsx
  const [breakSec, setBreakSec] = useState(loadBreakSec);
  const [toast, setToast] = useState<Toast | null>(null);
  const toastId = useRef(0);
```

Near main line 447, replace:

```tsx
            </>
          )}
```

with:

```tsx
            </>
          )}
          <Divider />
          <Row
            icon="refresh"
            title="Reset hints"
            subtitle="Show tips again"
            onPress={() => {
              resetHints();
              setToast({
                id: toastId.current++,
                title: "Hints will show again",
                detail: "Each one comes back the next time it fits",
              });
            }}
          />
```

Near main line 532, replace:

```tsx
          <RealButton variant="neutral" title="OK" onPress={() => setNotice(null)} />
        </AskSheet>
      )}
```

with:

```tsx
          <RealButton variant="neutral" title="OK" onPress={() => setNotice(null)} />
        </AskSheet>
      )}
      {toast && (
        <WorkoutToast
          key={toast.id}
          toast={toast}
          onDone={() => setToast(t => (t?.id === toast.id ? null : t))}
        />
      )}
```

- [ ] **Step 2: Typecheck and lint**

Run: `npx tsc --noEmit -p .` → no output.
Run: `npx eslint "app/settings.tsx"` → 0 errors (main has 0).

- [ ] **Step 3: Commit**

Stage and commit with the `commit` skill:

```bash
git add mobile/app/settings.tsx
```

Message: `feat(settings): Add Reset hints row`. Body: "Settings' Training section gets Reset hints, Show tips again. It clears the seen hints and the swipe-to-skip hint's state and confirms with a toast." Last line `Changelog: Feature`.

---


### Task 10: Workout screen: reserve, rest, readiness

**Files:**
- Modify: `mobile/src/components/workout/WorkoutHero.tsx`
- Modify: `mobile/src/components/workout/ExerciseCard.tsx`
- Modify: `mobile/app/workout/[id].tsx`

What it does:
- `reserve` points at the "N left" chip of the first set answered in this visit. It becomes ready `SLIDE_IN_MS` after the answer, when the card has glided into place. Tapping that chip (`onAskReserve`) closes it for good.
- `rest` points at the countdown, in the hero or in the slim bar once pinned. It waits until no reserve chips are open and the reserve hint is seen or was never due, so the two come in the spec's order.
- `readiness` points at the readiness card. Picking an answer or ✕ closes it.
- The list's scroll handler moves to the object form, so a drag hides the three and a settled list measures them again.
- `setCount` moves above them, because `readiness` reads it before the JSX.

The new props on `SetRow` and `ExerciseCard` go before `asking` / after `askingSetId`. That leaves the strings piece ③ replaces untouched: `asking = false,\n  h,`, `asking?: boolean;\n  h: CardHandlers;`, `drillSwapByExercise`, the `collapsed=` line, `onSkipSet` and the import after `useUnwellOffer`.

Don't run prettier on the whole of `[id].tsx`: on main it isn't prettier-clean (`nextTarget` import, line 237). The snippets are already formatted.

- [ ] **Step 1: `src/components/workout/WorkoutHero.tsx`**

Near main line 26, replace:

```tsx
import { ReadinessBadge } from "./Battery";
```

with:

```tsx
import { ReadinessBadge } from "./Battery";
import type { HintRef } from "../hints/hintController";
```

Near main line 333, replace:

```tsx
  /** What comes next, on the rest panel while resting (nextLine) */
  upNext?: string | null;
```

with:

```tsx
  /** What comes next, on the rest panel while resting (nextLine) */
  upNext?: string | null;
  /** The rest coach mark's target (roadmap 9 ②): the countdown while it shows here */
  restRef?: HintRef;
```

Near main line 364, replace:

```tsx
  note,
  upNext,
```

with:

```tsx
  note,
  upNext,
  restRef,
```

Near main line 488, replace:

```tsx
      {active && <RestStrip color={color} upNext={upNext} />}
```

with:

```tsx
      {active && (
        <View ref={restRef} collapsable={false}>
          <RestStrip color={color} upNext={upNext} />
        </View>
      )}
```

Near main line 529, replace:

```tsx
  onRest,
  upNext,
```

with:

```tsx
  onRest,
  upNext,
  restRef,
```

Near main line 542, replace:

```tsx
  /** What comes next: a line under the countdown while resting (nextLine) */
  upNext?: string | null;
```

with:

```tsx
  /** What comes next: a line under the countdown while resting (nextLine) */
  upNext?: string | null;
  /** The rest coach mark's target (roadmap 9 ②) while the bar is pinned */
  restRef?: HintRef;
```

Near main line 570, replace:

```tsx
            <View className="flex-1">
```

with:

```tsx
            <View ref={restRef} collapsable={false} className="flex-1">
```

- [ ] **Step 2: `src/components/workout/ExerciseCard.tsx`**

Near main line 20, replace:

```tsx
import { SettingsStrip } from "./SettingsStrip";
```

with:

```tsx
import { SettingsStrip } from "./SettingsStrip";
import type { HintRef } from "../hints/hintController";
```

Near main line 566, replace:

```tsx
  stripValues,
  pr = null,
```

with:

```tsx
  stripValues,
  pr = null,
  reserveRef,
```

Near main line 600, replace:

```tsx
  planRange?: string | null;
```

with:

```tsx
  planRange?: string | null;
  /** The reserve coach mark's target (roadmap 9 ②): set on the row whose "N left" chip it explains */
  reserveRef?: HintRef;
```

Near main line 1037, replace:

```tsx
          {reserveText ? (
            <Pressable
```

with:

```tsx
          {reserveText ? (
            <Pressable
              ref={reserveRef}
```

Near main line 1727, replace:

```tsx
  askingSetId = null,
```

with:

```tsx
  askingSetId = null,
  reserveHint = null,
```

Near main line 1764, replace:

```tsx
  askingSetId?: string | null;
```

with:

```tsx
  askingSetId?: string | null;
  /** The set whose "N left" chip the reserve coach mark points at, and its target (roadmap 9 ②) */
  reserveHint?: { setId: string; ref: HintRef } | null;
```

Near main line 2084, replace:

```tsx
                planRange={planRangeFor(we, row)}
```

with:

```tsx
                planRange={planRangeFor(we, row)}
                reserveRef={
                  reserveHint && we.sets[row.index]?.id === reserveHint.setId
                    ? reserveHint.ref
                    : undefined
                }
```

- [ ] **Step 3: `app/workout/[id].tsx`**

Near main line 2, replace:

```tsx
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
```

with:

```tsx
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
```

Near main line 269, replace:

```tsx
import { asksReserve, heldSeconds } from "../../src/workout/reserve";
```

with:

```tsx
import { asksReserve, heldSeconds, reserveLabel } from "../../src/workout/reserve";
import { fillHint, HINTS } from "../../src/workout/hints";
import { isHintSeen, useHintSeen } from "../../src/settings/hintsSeen";
import { useHint } from "../../src/components/hints/useHint";
import { useHintScroll } from "../../src/components/hints/hintScroll";
import { SLIDE_IN_MS } from "../../src/components/hints/useAfter";
import { HintMark } from "../../src/components/hints/CoachMark";
```

Near main line 316, replace:

```tsx
  startRestTimer,
```

with:

```tsx
  startRestTimer,
  subscribeRestTimer,
```

Near main line 1908, replace:

```tsx
  const onScroll = useAnimatedScrollHandler(e => {
    scrollY.value = e.contentOffset.y;
```

with:

```tsx

  // Sets actually logged: a set skipped this once holds a row but logs nothing
  const setCount = detail.exercises.reduce(
    (n, we) => n + we.sets.filter(s => !s.skipped).length,
    0
  );
  // Coach marks (roadmap 9 ②). Their targets stay clear of the slim bar and the Finish button
  const hintEdges = {
    top: pinned ? insets.top + SLIM_BAR_HEIGHT : insets.top,
    bottom: insets.bottom + (allDone ? FINISH_DOCK_HEIGHT : 0),
  };
  // reserve: the first "N left" answer, once its card has glided into place
  const [reserveHintSet, setReserveHintSet] = useState<string | null>(null);
  const [reserveHintReady, setReserveHintReady] = useState(false);
  useEffect(() => {
    if (!reserveHintSet) return;
    const t = setTimeout(() => setReserveHintReady(true), SLIDE_IN_MS);
    return () => clearTimeout(t);
  }, [reserveHintSet]);
  const reserveHint = useHint("reserve", isActive && reserveHintReady, hintEdges);
  const { targetRef: reserveRef } = reserveHint;
  // The chip's own text, for the title
  let reserveChip = "";
  for (const we of detail.exercises) {
    const s = we.sets.find(x => x.id === reserveHintSet);
    if (s?.reserve == null) continue;
    const kind = rowKind(we.exercise.kind as ExerciseKind, we.timed);
    reserveChip = reserveLabel(
      kind,
      kind === "time" ? heldSeconds(toDraft(s).segments) : 0,
      s.reserve
    );
  }
  // rest: the first countdown, after the reserve hint so the two come in the order they matter
  const resting = useSyncExternalStore(subscribeRestTimer, () => getStoredRestTimer() !== null);
  const reserveSeen = useHintSeen("reserve");
  const restHint = useHint(
    "rest",
    isActive && resting && askingSetId == null && (reserveSeen || reserveHintSet == null)
  );
  const { targetRef: restRef } = restHint;
  // readiness: the card at the start
  const readinessShows =
    !mobility &&
    showReadiness(workout, {
      loggedSets: setCount,
      dismissed: readinessDismissed,
      reopened: readinessReopened,
    });
  const readinessHint = useHint("readiness", isActive && readinessShows, hintEdges);
  const { targetRef: readinessRef } = readinessHint;
  // A scroll hides them (not seen); once it rests, any whose target is still on screen comes back
  const hintScroll = useHintScroll(reserveHint, restHint, readinessHint);
  const { moving: hintsMoving, endDrag: hintsEndDrag, settled: hintsSettled } = hintScroll;
  const onScroll = useAnimatedScrollHandler({
    onScroll: e => {
      scrollY.value = e.contentOffset.y;
    },
    onBeginDrag: () => runOnJS(hintsMoving)(),
    onEndDrag: () => runOnJS(hintsEndDrag)(),
    onMomentumBegin: () => runOnJS(hintsMoving)(),
    onMomentumEnd: () => runOnJS(hintsSettled)(),
```

Near main line 2616, replace:

```tsx
      setAskingSetId(null);
```

with:

```tsx
      setAskingSetId(null);
      if (!isHintSeen("reserve")) setReserveHintSet(s => s ?? setId);
```

Near main line 2619, replace:

```tsx
    onAskReserve: setId => setAskingSetId(setId),
```

with:

```tsx
    onAskReserve: setId => {
      // Tapping the chip the coach mark explains closes it for good
      if (setId === reserveHintSet) reserveHint.close();
      setAskingSetId(setId);
    },
```

Near main line 2793, replace:

```tsx
    : undefined;

  // Sets actually logged: a set skipped this once holds a row but logs nothing
  const setCount = detail.exercises.reduce(
    (n, we) => n + we.sets.filter(s => !s.skipped).length,
    0
  );
```

with:

```tsx
    : undefined;

```

Near main line 2931, replace:

```tsx
              upNext={upNextText}
```

with:

```tsx
              upNext={upNextText}
              restRef={pinned ? undefined : restRef}
```

Near main line 3034, replace:

```tsx
            {!mobility &&
              showReadiness(workout, {
                loggedSets: setCount,
                dismissed: readinessDismissed,
                reopened: readinessReopened,
              }) && (
                <View className="mb-4">
                  <ReadinessCard
                    value={workout.readiness}
                    onPick={value => {
                      setReadinessReopened(false);
                      // Wrecked or Tired: offer a light version instead of skipping
                      setLightOffer(value <= 2 && version === "full" ? value : null);
                      updateWorkout(workout.id, { readiness: value }).then(() => {
                        reload();
                        // The calendar card's readiness battery reads the workout status
                        reloadWorkoutStatus();
                      });
                    }}
                    onDismiss={() => {
                      setReadinessReopened(false);
                      setReadinessDismissed(true);
                      dismissReadiness(workout.id);
                    }}
                  />
                </View>
              )}
```

with:

```tsx
            {readinessShows && (
              <View ref={readinessRef} collapsable={false} className="mb-4">
                <ReadinessCard
                  value={workout.readiness}
                  onPick={value => {
                    readinessHint.close();
                    setReadinessReopened(false);
                    // Wrecked or Tired: offer a light version instead of skipping
                    setLightOffer(value <= 2 && version === "full" ? value : null);
                    updateWorkout(workout.id, { readiness: value }).then(() => {
                      reload();
                      // The calendar card's readiness battery reads the workout status
                      reloadWorkoutStatus();
                    });
                  }}
                  onDismiss={() => {
                    readinessHint.close();
                    setReadinessReopened(false);
                    setReadinessDismissed(true);
                    dismissReadiness(workout.id);
                  }}
                />
              </View>
            )}
```

Near main line 3207, replace:

```tsx
                      askingSetId={askingSetId}
```

with:

```tsx
                      askingSetId={askingSetId}
                      reserveHint={
                        reserveHintSet ? { setId: reserveHintSet, ref: reserveRef } : null
                      }
```

Near main line 3331, replace:

```tsx
        onRest={startRestByHand}
        upNext={upNextText}
```

with:

```tsx
        onRest={startRestByHand}
        upNext={upNextText}
        restRef={pinned ? restRef : undefined}
```

Near main line 3333, replace:

```tsx
      />

      {allDone && <FinishDock bottom={insets.bottom} onFinish={() => setConfirmingEnd(true)} />}
```

with:

```tsx
      />

      <HintMark
        hint={reserveHint}
        title={fillHint(HINTS.reserve.title, { chip: reserveChip })}
        body={HINTS.reserve.body}
      />
      <HintMark hint={restHint} title={HINTS.rest.title} body={HINTS.rest.body} />
      <HintMark hint={readinessHint} title={HINTS.readiness.title} body={HINTS.readiness.body} />

      {allDone && <FinishDock bottom={insets.bottom} onFinish={() => setConfirmingEnd(true)} />}
```

- [ ] **Step 4: Typecheck and lint**

Run: `npx tsc --noEmit -p .` → no output.
Run: `npx eslint "src/components/workout/WorkoutHero.tsx" "src/components/workout/ExerciseCard.tsx" "app/workout/[id].tsx"` → 16 errors in `[id].tsx`, 2 in `WorkoutHero.tsx`, 1 in `ExerciseCard.tsx`, all already on main; no new ones (repo lint isn't enforced, so compare counts).

- [ ] **Step 5: Commit**

Stage and commit with the `commit` skill:

```bash
git add mobile/src/components/workout/WorkoutHero.tsx mobile/src/components/workout/ExerciseCard.tsx "mobile/app/workout/[id].tsx"
```

Message: `feat(workout): Show reserve, rest and readiness hints`. Body: "Coach marks on the workout screen: what the N left chip means after the first answer, the rest countdown after that, and the readiness card at the start. A scroll hides them unseen." Last line `Changelog: Feature`.

---


### Task 11: Sheets: steps and changeStep

**Files:**
- Modify: `mobile/src/components/ui/Sheet.tsx`
- Modify: `mobile/src/components/workout/SetEditor.tsx`
- Modify: `mobile/src/components/workout/ExerciseMenuSheet.tsx`

Both hints render through the Sheet's `front` prop, which draws inside its Modal above the sheet. They measure only after `useAfter(SLIDE_IN_MS)`. `Sheet` gets an `onScrollStart` prop, which its scroll handler calls through `runOnJS` when a drag starts. A hint hidden that way comes back the next time the sheet opens (Spec deviations 10).
- `steps`: the step chips of a hold (`kind === "time"`), the only `StepChips` in the editor. Picking a step closes it.
- `changeStep`: the "Change step" row in the menu (`mode === "menu"`, `ladders.length > 0`). `Row` gets a `targetRef` prop; tapping the row closes the hint.

- [ ] **Step 1: `src/components/ui/Sheet.tsx`**

Near main line 237, replace:

```tsx
  overlay,
  front,
```

with:

```tsx
  overlay,
  front,
  onScrollStart,
```

Near main line 253, replace:

```tsx
  hideScrollbar?: boolean;
```

with:

```tsx
  hideScrollbar?: boolean;
  /** A finger starts scrolling the content: a coach mark in `front` hides (roadmap 9 ②) */
  onScrollStart?: () => void;
```

Near main line 297, replace:

```tsx
  const onScroll = useAnimatedScrollHandler(e => {
    scrollY.value = e.contentOffset.y;
```

with:

```tsx
  const onScroll = useAnimatedScrollHandler({
    onScroll: e => {
      scrollY.value = e.contentOffset.y;
    },
    onBeginDrag: () => {
      if (onScrollStart) runOnJS(onScrollStart)();
    },
```

- [ ] **Step 2: `src/components/workout/SetEditor.tsx`**

Near main line 55, replace:

```tsx
import { StepChips } from "../ui/StepChips";
```

with:

```tsx
import { StepChips } from "../ui/StepChips";
import { HINTS } from "../../workout/hints";
import { useHint } from "../hints/useHint";
import { SLIDE_IN_MS, useAfter } from "../hints/useAfter";
import { HintMark } from "../hints/CoachMark";
```

Near main line 474, replace:

```tsx
  const [timeStep, setTimeStep] = useState(timeStepSec);
```

with:

```tsx
  const [timeStep, setTimeStep] = useState(timeStepSec);
  // The steps coach mark (roadmap 9 ②): a hold's step chips, once the sheet has slid in
  const slidIn = useAfter(SLIDE_IN_MS);
  const stepsHint = useHint("steps", kind === "time" && slidIn);
  const { targetRef: stepsRef } = stepsHint;
```

Near main line 589, replace:

```tsx
    <Sheet visible onClose={dismiss}>
```

with:

```tsx
    <Sheet
      visible
      onClose={dismiss}
      onScrollStart={stepsHint.dismiss}
      front={<HintMark hint={stepsHint} title={HINTS.steps.title} body={HINTS.steps.body} />}
    >
```

Near main line 611, replace:

```tsx
        .filter(g => !sides || g.side === side)
        .map(g => (
```

with:

```tsx
        .filter(g => !sides || g.side === side)
        .map((g, gi) => (
```

Near main line 636, replace:

```tsx
                      <StepChips
                        steps={TIME_STEPS}
                        value={timeStep}
                        label={timeStepLabel}
                        color="#64D2FF"
                        onChange={n => {
                          setTimeStep(n);
                          onTimeStep(n);
                        }}
                      />
```

with:

```tsx
                      <View ref={gi === 0 ? stepsRef : undefined} collapsable={false}>
                        <StepChips
                          steps={TIME_STEPS}
                          value={timeStep}
                          label={timeStepLabel}
                          color="#64D2FF"
                          onChange={n => {
                            stepsHint.close();
                            setTimeStep(n);
                            onTimeStep(n);
                          }}
                        />
                      </View>
```

- [ ] **Step 3: `src/components/workout/ExerciseMenuSheet.tsx`**

Near main line 34, replace:

```tsx
import { stepTargets, type Targets } from "../../workout/targetStep";
```

with:

```tsx
import { stepTargets, type Targets } from "../../workout/targetStep";
import { HINTS } from "../../workout/hints";
import type { HintRef } from "../hints/hintController";
import { useHint } from "../hints/useHint";
import { SLIDE_IN_MS, useAfter } from "../hints/useAfter";
import { HintMark } from "../hints/CoachMark";
```

Near main line 180, replace:

```tsx
  right,
  onPress,
```

with:

```tsx
  right,
  onPress,
  targetRef,
```

Near main line 189, replace:

```tsx
  destructive?: boolean;
  onPress: () => void;
```

with:

```tsx
  destructive?: boolean;
  onPress: () => void;
  /** A coach mark's target (roadmap 9 ②) */
  targetRef?: HintRef;
```

Near main line 193, replace:

```tsx
  return (
    <Pressable
```

with:

```tsx
  return (
    <Pressable
      ref={targetRef}
```

Near main line 423, replace:

```tsx
    [current, exercises]
  );
```

with:

```tsx
    [current, exercises]
  );
  // The changeStep coach mark (roadmap 9 ②), on the menu once the sheet has slid in
  const slidIn = useAfter(SLIDE_IN_MS);
  const changeStepHint = useHint("changeStep", slidIn && mode === "menu" && ladders.length > 0);
  const { targetRef: changeStepRef } = changeStepHint;
```

Near main line 460, replace:

```tsx
    <Sheet visible onClose={onClose} dragToClose={mode !== "plan"}>
```

with:

```tsx
    <Sheet
      visible
      onClose={onClose}
      dragToClose={mode !== "plan"}
      onScrollStart={changeStepHint.dismiss}
      front={
        <HintMark
          hint={changeStepHint}
          title={HINTS.changeStep.title}
          body={HINTS.changeStep.body}
        />
      }
    >
```

Near main line 558, replace:

```tsx
                onPress={() => setMode("step")}
```

with:

```tsx
                targetRef={changeStepRef}
                onPress={() => {
                  changeStepHint.close();
                  setMode("step");
                }}
```

- [ ] **Step 4: Typecheck and lint**

Run: `npx tsc --noEmit -p .` → no output.
Run: `npx eslint "src/components/ui/Sheet.tsx" "src/components/workout/SetEditor.tsx" "src/components/workout/ExerciseMenuSheet.tsx"` → 18 errors in `Sheet.tsx` (all on main), 0 in the other two.

- [ ] **Step 5: Commit**

Stage and commit with the `commit` skill:

```bash
git add mobile/src/components/ui/Sheet.tsx mobile/src/components/workout/SetEditor.tsx mobile/src/components/workout/ExerciseMenuSheet.tsx
```

Message: `feat(workout): Show step hints in sheets`. Body: "The set editor explains a hold's step chips and the exercise menu explains Change step, the first time each shows. Both draw above their sheet after its slide-in; a scroll in the sheet hides them." Last line `Changelog: Feature`.

---


### Task 12: Finish page: effort and badge

**Files:**
- Modify: `mobile/src/components/achievements/UnlockedSection.tsx`
- Modify: `mobile/src/components/workout/FinishPage.tsx`

Both wait for the page's slide-in, the achievements load and the Elite reveal (`CardMoment`) to close. `effort` is declared first, so it takes the slot first (Spec deviations 11).
- `effort` shows while the effort is still the prefilled guess, and picking a number closes it.
- `badge` points at the top unlocked badge's card (`UnlockedSection`'s new `topRef`).

The footer (Head back) is measured so a target behind it doesn't count as on screen. Don't run prettier on the whole of `FinishPage.tsx`: on main it isn't prettier-clean (line 538).

- [ ] **Step 1: `src/components/achievements/UnlockedSection.tsx`**

Near main line 14, replace:

```tsx
import { FlipIn } from "../badges/FlipIn";
```

with:

```tsx
import { FlipIn } from "../badges/FlipIn";
import type { HintRef } from "../hints/hintController";
```

Near main line 70, replace:

```tsx
  workoutId,
  celebrate,
```

with:

```tsx
  workoutId,
  celebrate,
  topRef,
```

Near main line 77, replace:

```tsx
  celebrate: boolean;
```

with:

```tsx
  celebrate: boolean;
  /** The badge coach mark's target (roadmap 9 ②): the top badge's card */
  topRef?: HintRef;
```

Near main line 84, replace:

```tsx
        <View className="items-center bg-[#2c2c2b] rounded-xl py-4 px-3">
```

with:

```tsx
        <View
          ref={topRef}
          collapsable={false}
          className="items-center bg-[#2c2c2b] rounded-xl py-4 px-3"
        >
```

- [ ] **Step 2: `src/components/workout/FinishPage.tsx`**

Near main line 49, replace:

```tsx
import { CardMoment } from "../achievements/CardMoment";
```

with:

```tsx
import { CardMoment } from "../achievements/CardMoment";
import { fillHint, HINTS } from "../../workout/hints";
import { useHint } from "../hints/useHint";
import { useHintScroll } from "../hints/hintScroll";
import { SLIDE_IN_MS, useAfter } from "../hints/useAfter";
import { HintMark } from "../hints/CoachMark";
```

Near main line 239, replace:

```tsx
  }, [loaded, unlocks]);
```

with:

```tsx
  }, [loaded, unlocks]);
  // Coach marks (roadmap 9 ②), once the page has slid in and the Elite reveal has closed.
  // effort first: the guessed score, while it is still the guess
  const slidIn = useAfter(SLIDE_IN_MS);
  const calm = slidIn && loaded && !reveal;
  // The Head back footer covers the window's bottom
  const [footer, setFooter] = useState(0);
  const effortHint = useHint("effort", calm && prefill != null && rpe === prefill, {
    bottom: footer,
  });
  const { targetRef: effortRef } = effortHint;
  const badgeHint = useHint("badge", calm && unlocks.length > 0, { bottom: footer });
  const { targetRef: badgeRef } = badgeHint;
  const hintScroll = useHintScroll(effortHint, badgeHint);
```

Near main line 662, replace:

```tsx
          celebrate={celebrateOnOpen}
```

with:

```tsx
          celebrate={celebrateOnOpen}
          topRef={badgeRef}
```

Near main line 670, replace:

```tsx
        <RpePicker
          value={rpe}
          onChange={n => {
            setRpe(n);
            // The calendar card's effort reads the workout status; achievements re-check after the write
            updateWorkout(workout.id, { rpe: n }).then(() => {
              reloadWorkoutStatus();
              setSavedRpe(n);
            });
          }}
        />
```

with:

```tsx
        <View ref={effortRef} collapsable={false}>
          <RpePicker
            value={rpe}
            onChange={n => {
              effortHint.close();
              setRpe(n);
              // The calendar card's effort reads the workout status; achievements re-check after the write
              updateWorkout(workout.id, { rpe: n }).then(() => {
                reloadWorkoutStatus();
                setSavedRpe(n);
              });
            }}
          />
        </View>
```

Near main line 762, replace:

```tsx
          <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
```

with:

```tsx
          <ScrollView contentContainerStyle={{ paddingBottom: 24 }} {...hintScroll.props}>
```

Near main line 856, replace:

```tsx
          <View className="px-4 pt-3" style={{ paddingBottom: insets.bottom + 12 }}>
```

with:

```tsx
          <View
            className="px-4 pt-3"
            style={{ paddingBottom: insets.bottom + 12 }}
            onLayout={e => setFooter(e.nativeEvent.layout.height)}
          >
```

Near main line 866, replace:

```tsx
          {reveal && <CardMoment state={reveal} moment="reveal" onDone={() => setReveal(null)} />}
```

with:

```tsx
          {reveal && <CardMoment state={reveal} moment="reveal" onDone={() => setReveal(null)} />}
          <HintMark
            hint={effortHint}
            title={fillHint(HINTS.effort.title, { n: prefill ?? "" })}
            body={HINTS.effort.body}
          />
          <HintMark hint={badgeHint} title={HINTS.badge.title} body={HINTS.badge.body} />
```

- [ ] **Step 3: Typecheck and lint**

Run: `npx tsc --noEmit -p .` → no output.
Run: `npx eslint "src/components/achievements/UnlockedSection.tsx" "src/components/workout/FinishPage.tsx"` → 2 errors in `FinishPage.tsx` (both on main), 0 in `UnlockedSection.tsx`.

- [ ] **Step 4: Commit**

Stage and commit with the `commit` skill:

```bash
git add mobile/src/components/achievements/UnlockedSection.tsx mobile/src/components/workout/FinishPage.tsx
```

Message: `feat(workout): Explain effort and first badge`. Body: "On the finish page, after the Elite reveal: why an effort score is already picked, and what badges are, the first time each shows." Last line `Changelog: Feature`.

---


### Task 13: Progress tour

**Files:**
- Modify: `mobile/src/components/progress/WeekVolumeCard.tsx`
- Modify: `mobile/src/components/progress/NextWorkoutCard.tsx`
- Modify: `mobile/src/components/achievements/ProgressTabCard.tsx`
- Modify: `mobile/app/(tabs)/progress.tsx`

The tour starts when the tab is focused, its list has laid out and there is a workout (`data.sets.length > 0`). Without one the tab shows its "Log a workout" view instead (`progress.tsx:264`).
- Its edges are the list's own frame, measured in the window, so a step never sits under the title or the tab bar.
- `scrollBy` scrolls from the last offset seen in `onScroll`.
- `onScrollBeginDrag={tour.stop}` ends it on a scroll by hand.
- The cards get ref props instead of wrappers, because `NextWorkoutCard`'s `onLayoutY` reads its own y in the list.

Piece ① changes `progress.tsx` (the `startNext` hook, lines 136-157, and four imports) and `NextWorkoutCard.tsx` (the level). The anchors below avoid those lines.

Don't run prettier on the whole of `progress.tsx` or `WeekVolumeCard.tsx`: on main neither is prettier-clean (lines 69 and 8-13).

- [ ] **Step 1: `src/components/progress/WeekVolumeCard.tsx`**

Near main line 36, replace:

```tsx
import { SuggestionCard } from "./SuggestionCard";
```

with:

```tsx
import { SuggestionCard } from "./SuggestionCard";
import type { HintRef } from "../hints/hintController";
```

Near main line 84, replace:

```tsx
  planned,
  onAdd,
```

with:

```tsx
  planned,
  onAdd,
  balanceRef,
```

Near main line 93, replace:

```tsx
  onAdd: (card: Suggestion, onUndone: () => void) => void;
```

with:

```tsx
  onAdd: (card: Suggestion, onUndone: () => void) => void;
  /** The Progress tour's balance step (roadmap 9 ②): the push/pull bar */
  balanceRef?: HintRef;
```

Near main line 297, replace:

```tsx
      {rows.length > 0 && <BalanceBar push={push} pull={pull} past={offset < 0} />}
```

with:

```tsx
      {rows.length > 0 && (
        <View ref={balanceRef} collapsable={false}>
          <BalanceBar push={push} pull={pull} past={offset < 0} />
        </View>
      )}
```

- [ ] **Step 2: `src/components/progress/NextWorkoutCard.tsx`**

Near main line 24, replace:

```tsx
import { RoutinePickSheet } from "./RoutinePickSheet";
```

with:

```tsx
import { RoutinePickSheet } from "./RoutinePickSheet";
import type { HintRef } from "../hints/hintController";
```

Near main line 37, replace:

```tsx
  onStart,
  onLayoutY,
```

with:

```tsx
  onStart,
  onLayoutY,
  targetRef,
```

Near main line 48, replace:

```tsx
  onLayoutY?: (y: number) => void;
```

with:

```tsx
  onLayoutY?: (y: number) => void;
  /** The Progress tour's next step (roadmap 9 ②): the whole card */
  targetRef?: HintRef;
```

Near main line 72, replace:

```tsx
  return (
    <View
```

with:

```tsx
  return (
    <View
      ref={targetRef}
      collapsable={false}
```

- [ ] **Step 3: `src/components/achievements/ProgressTabCard.tsx`**

Near main line 8, replace:

```tsx
import { Chevron } from "../progress/parts";
```

with:

```tsx
import { Chevron } from "../progress/parts";
import type { HintRef } from "../hints/hintController";
```

Near main line 11, replace:

```tsx
export const ProgressTabCard = () => {
```

with:

```tsx
export const ProgressTabCard = ({
  targetRef,
}: {
  /** The Progress tour's achievements step (roadmap 9 ②) */
  targetRef?: HintRef;
}) => {
```

Near main line 16, replace:

```tsx
  return (
    <Pressable
```

with:

```tsx
  return (
    <Pressable
      ref={targetRef}
```

- [ ] **Step 4: `app/(tabs)/progress.tsx`**

Near main line 1, replace:

```tsx
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
```

with:

```tsx
import { router, useFocusEffect, useIsFocused, useLocalSearchParams } from "expo-router";
```

Near main line 3, replace:

```tsx
import { ScrollView, type ScrollViewInstance, View } from "react-native";
```

with:

```tsx
import { ScrollView, type ScrollViewInstance, useWindowDimensions, View } from "react-native";
```

Near main line 17, replace:

```tsx
import { WeekVolumeCard } from "../../src/components/progress/WeekVolumeCard";
```

with:

```tsx
import { WeekVolumeCard } from "../../src/components/progress/WeekVolumeCard";
import { CoachMark } from "../../src/components/hints/CoachMark";
import { useTour } from "../../src/components/hints/useTour";
import { HINTS, PROGRESS_TOUR } from "../../src/workout/hints";
```

Near main line 84, replace:

```tsx
  }, [data, ready]);
```

with:

```tsx
  }, [data, ready]);
  // The Progress tour (roadmap 9 ②): balance, next workout, achievements, once there is a workout.
  // It keeps its coach marks inside the list, below the title and above the tab bar
  const window = useWindowDimensions();
  const focused = useIsFocused();
  const [listEdges, setListEdges] = useState<{ top: number; bottom: number } | null>(null);
  const scrollY = useRef(0);
  const tour = useTour(
    PROGRESS_TOUR,
    ready && focused && listEdges != null && !!data && data.sets.length > 0,
    dy => scroll.current?.scrollTo({ y: Math.max(0, scrollY.current + dy) }),
    listEdges ?? undefined
  );
  const { refs: tourRefs } = tour;
```

Near main line 226, replace:

```tsx
            onAdd={addSuggestion}
```

with:

```tsx
            onAdd={addSuggestion}
            balanceRef={tourRefs.balance}
```

Near main line 236, replace:

```tsx
            onLayoutY={setNextY}
```

with:

```tsx
            onLayoutY={setNextY}
            targetRef={tourRefs.next}
```

Near main line 238, replace:

```tsx
          <ProgressTabCard />
```

with:

```tsx
          <ProgressTabCard targetRef={tourRefs.achievements} />
```

Near main line 254, replace:

```tsx
    [data, now, ready, addSuggestion, startNext]
```

with:

```tsx
    [data, now, ready, addSuggestion, startNext, tourRefs]
```

Near main line 278, replace:

```tsx
          keyboardShouldPersistTaps="handled"
```

with:

```tsx
          keyboardShouldPersistTaps="handled"
          onLayout={() =>
            scroll.current?.measureInWindow((_x, y, _width, height) =>
              setListEdges({ top: y, bottom: window.height - y - height })
            )
          }
          onScroll={e => (scrollY.current = e.nativeEvent.contentOffset.y)}
          scrollEventThrottle={16}
          // A scroll by hand ends the tour without marking anything seen
          onScrollBeginDrag={tour.stop}
```

Near main line 332, replace:

```tsx
          onDone={() => setToast(t => (t?.id === toast.id ? null : t))}
        />
      )}
```

with:

```tsx
          onDone={() => setToast(t => (t?.id === toast.id ? null : t))}
        />
      )}
      {tour.step && tour.anchor && (
        <CoachMark
          anchor={tour.anchor}
          title={HINTS[tour.step].title}
          body={HINTS[tour.step].body}
          action={{ label: tour.step === "achievements" ? "Got it" : "Next", onPress: tour.next }}
          onClose={tour.close}
        />
      )}
```

- [ ] **Step 5: Typecheck and lint**

Run: `npx tsc --noEmit -p .` → no output.
Run: `npx eslint "src/components/progress/WeekVolumeCard.tsx" "src/components/progress/NextWorkoutCard.tsx" "src/components/achievements/ProgressTabCard.tsx" "app/(tabs)/progress.tsx"` → 2 errors in `progress.tsx` (both on main), 0 in the other three.

- [ ] **Step 6: Commit**

Stage and commit with the `commit` skill:

```bash
git add mobile/src/components/progress/WeekVolumeCard.tsx mobile/src/components/progress/NextWorkoutCard.tsx mobile/src/components/achievements/ProgressTabCard.tsx "mobile/app/(tabs)/progress.tsx"
```

Message: `feat(progress): Add first-visit Progress tour`. Body: "The first Progress visit with a workout walks three coach marks: the push/pull bar, the next workout card and achievements. Missing cards are skipped; close marks all three seen; a scroll by hand ends it." Last line `Changelog: Feature`.

---


### Task 14: Training tab: Add from code

**Files:**
- Modify: `mobile/app/(tabs)/presets.tsx`

`fromCode` points at the "Add from code" row while the tab is focused on its Presets part. If the row is below the fold it doesn't open; once the list rests with the row fully on screen it does (`useHintScroll`). Tapping the row closes it.

Piece ④ edits this file too: an import after line 24, state after `counts`, a `setCountsLoaded` line in `reload`, and the `DayHeader` line. The anchors below avoid those.

- [ ] **Step 1: `app/(tabs)/presets.tsx`**

Near main line 2, replace:

```tsx
import { router, useFocusEffect } from "expo-router";
```

with:

```tsx
import { router, useFocusEffect, useIsFocused } from "expo-router";
```

Near main line 4, replace:

```tsx
import { Pressable, ScrollView, View } from "react-native";
```

with:

```tsx
import {
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  useWindowDimensions,
  View,
} from "react-native";
```

Near main line 7, replace:

```tsx
import { AddFromCodeSheet } from "../../src/components/presets/AddFromCodeSheet";
```

with:

```tsx
import { AddFromCodeSheet } from "../../src/components/presets/AddFromCodeSheet";
import { HintMark } from "../../src/components/hints/CoachMark";
import { useHintScroll } from "../../src/components/hints/hintScroll";
import { useHint } from "../../src/components/hints/useHint";
import { HINTS } from "../../src/workout/hints";
```

Near main line 171, replace:

```tsx
  const [addingFromCode, setAddingFromCode] = useState(false);
```

with:

```tsx
  const [addingFromCode, setAddingFromCode] = useState(false);
  // The fromCode coach mark (roadmap 9 ②), inside the list: below the tabs, above the tab bar
  const window = useWindowDimensions();
  const focused = useIsFocused();
  const list = useRef<ScrollViewInstance>(null);
  const [listEdges, setListEdges] = useState<{ top: number; bottom: number } | null>(null);
```

Near main line 210, replace:

```tsx
  const week = presetWeek(days, ordered, activity.events, activity.workouts, new Date());
```

with:

```tsx
  const week = presetWeek(days, ordered, activity.events, activity.workouts, new Date());
  const fromCodeHint = useHint(
    "fromCode",
    focused && part === "presets" && !addingFromCode && listEdges != null,
    listEdges ?? undefined
  );
  const { targetRef: fromCodeRef } = fromCodeHint;
  // A scroll hides it; once the list rests with the row fully on screen, it shows
  const fromCodeScroll = useHintScroll(fromCodeHint);
```

Near main line 233, replace:

```tsx
        <ScrollView className="flex-1 px-5" keyboardShouldPersistTaps="handled">
```

with:

```tsx
        <ScrollView
          ref={list}
          className="flex-1 px-5"
          keyboardShouldPersistTaps="handled"
          onLayout={() =>
            list.current?.measureInWindow((_x, y, _width, height) =>
              setListEdges({ top: y, bottom: window.height - y - height })
            )
          }
          {...fromCodeScroll.props}
        >
```

Near main line 268, replace:

```tsx
          {/* For a share link that didn't open the app (Send workouts) */}
          <Pressable
```

with:

```tsx
          {/* For a share link that didn't open the app (Send workouts) */}
          <Pressable
            ref={fromCodeRef}
```

Near main line 271, replace:

```tsx
            onPress={() => setAddingFromCode(true)}
```

with:

```tsx
            onPress={() => {
              fromCodeHint.close();
              setAddingFromCode(true);
            }}
```

Near main line 292, replace:

```tsx
      {addingFromCode && <AddFromCodeSheet onClose={() => setAddingFromCode(false)} />}
```

with:

```tsx
      {addingFromCode && <AddFromCodeSheet onClose={() => setAddingFromCode(false)} />}
      <HintMark hint={fromCodeHint} title={HINTS.fromCode.title} body={HINTS.fromCode.body} />
```

- [ ] **Step 2: Typecheck and lint**

Run: `npx tsc --noEmit -p .` → no output.
Run: `npx eslint "app/(tabs)/presets.tsx"` → 0 errors.

- [ ] **Step 3: Commit**

Stage and commit with the `commit` skill:

```bash
git add "mobile/app/(tabs)/presets.tsx"
```

Message: `feat(training): Explain Add from code`. Body: "The Training tab's Add from code row gets a coach mark the first time it is fully on screen." Last line `Changelog: Feature`.

---


### Task 15: Full check and the emulator

- [ ] **Step 1: Whole suite and typecheck.** From `mobile/`: `npx jest` → all suites pass. `npx tsc --noEmit -p .` → no output.
- [ ] **Step 2: Lint counts.** Run `npx eslint` on the 15 modified files and compare the error counts with main: `[id].tsx` 16, `Sheet.tsx` 18, `WorkoutHero.tsx` 2, `FinishPage.tsx` 2, `progress.tsx` 2, `ExerciseCard.tsx` 1, all others 0. There should be no new errors. Then run `npx eslint src/components/hints src/workout/hints.ts src/settings/hintsSeen.ts` → 0 errors.
- [ ] **Step 3: Run the app** with the `run-impulse` skill.
  - Check that `impulse.dev` is the app in front before any adb step.
  - Never tap the floating workout bubble.
  - Start from cleared app data (`adb shell pm clear` on the dev package), then get past piece ①'s first-launch flow.
- [ ] **Step 4: The spec's checks.** Screenshot each:
  - Log a set with a "left" answer and see `reserve` on its chip. After closing it, see `rest` on the countdown.
  - Open the set editor on a hold and see `steps` above the sheet, pointing at the step chips after the slide-in.
  - Finish and see `effort`, then `badge` (after the Elite reveal if one plays).
  - Open Progress and walk the tour: Next, Next, Got it.
  - Reset hints in Settings shows its toast and brings them back.
- [ ] **Step 5: The rest of the behaviour.** Check each:
  - `readiness` on a new workout's readiness card.
  - `changeStep` in the ⋯ menu of an exercise with steps.
  - `fromCode` on the Training tab.
  - A scroll hides a hint, and it comes back when the list rests with the target on screen.
  - ✕ during the tour ends it with nothing more showing on the next visit.
  - With Reduce Motion on (Android: Remove animations), the bubble appears without animation.
  - The mark never covers its target.
  - Unverified until checked here: whether the 450 ms slide-in wait is long enough.
- [ ] **Step 6: Report** anything the test added to the emulator's data.
