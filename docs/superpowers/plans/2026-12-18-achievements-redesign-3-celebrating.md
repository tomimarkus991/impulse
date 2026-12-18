# Achievements redesign 3: Celebrating — Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers-extended-cc:subagent-driven-development (if subagents available) or superpowers-extended-cc:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Celebrate a new badge by its level: a line for Beginner and Intermediate, a live card for
Advanced, a short flip for Expert, a full-screen tap-to-flip reveal for Elite. Quiet (week-based)
badges celebrate on app open. Implements section 4 of
`docs/superpowers/specs/2026-12-18-achievements-redesign-design.md`.

**Architecture:** Pure rules in `src/achievements/celebrate.ts` decide which badge gets a moment
and which kind (`line | card | flip | reveal`). One full-screen component, `CardMoment`, plays a
card, a flip or a reveal; the finish page uses it for Elite, and a root `CelebrationHost` uses it
for quiet badges. A kv-store list (`src/settings/celebrated.ts`) remembers which quiet badges have
been celebrated.

**Tech Stack:** Expo / React Native, expo-router, Reanimated, `@shopify/react-native-skia`,
`expo-haptics`, `expo-sqlite/kv-store`, Jest (`npx jest`, from `mobile/`).

**Conventions:** Work in `/Users/tomimarkus.alber/Documents/code/personal/impulse-badge-card`, on
branch `feat/badge-card`. Run every command from `mobile/`. Typecheck: `npx tsc --noEmit -p .`.
Format: `npx prettier --write <files>`. Commits: subject `type(scope): Capitalised subject of 3+
words`, last body line `Changelog: <Kind>`, no Co-authored-by. Stage files by name.
**UI files:** invoke the `design-library` skill before writing any `.tsx` (a hook checks it). The
house rules that matter here: entrances ease out and stop dead (no spring overshoot on anything
appearing), every animation respects reduced motion, icons come from `src/components/ui/Icon`,
buttons are `RealButton` (rounded rectangles, never round).

---

## Decisions this plan makes (the spec leaves them open)

- **Which badge gets the card:** the highest-level badge the workout *unlocked*, whatever its
  level (user's choice in Task 0: always show a card). Beginner and Intermediate get a small
  still card (`size="grid"`, 120 wide); Advanced and up the large live card with their moment. A
  Shiny comeback never takes the card; it is always a line. Ties keep the `byLevel` order.
- **Finish page, "Unlocked" section:**
  - Beginner/Intermediate top: the same block with a `size="grid"` card, 120 wide.
  - Advanced and up: the moment's card on top (large, 180 wide) as today, with its "Unlocked ·
    Expert" label and context line. Advanced: no flip, the card just tilts live. Expert: the
    existing `FlipIn` (once, one haptic). Elite: no flip on the page, since the reveal already
    played.
  - Every other badge is a row: thumb card, then "New badge: Dead hang" (or "Shiny comeback: Pull-up
    +20 kg" followed by the star icon), then the level word.
  - Reopened results (`celebrate` false): same layout, no flip, no reveal, no haptic.
- **Elite reveal** (`CardMoment` with `moment="reveal"`): a full-screen view inside the finish
  page's own `Modal`, drawn over the page, never a second `Modal` (iOS may refuse to present one
  while the page is still sliding in). It plays for the first moment the page loads; a later
  reload (after the RPE is saved) never starts it partway through the page. Android back while it
  shows closes the reveal, not the page. The confetti waits until the reveal closes. Near-black backdrop (`#0b0b0b`); the card face down,
  centred, width `min(screen width × 0.62, 260)`; under it "Tap to flip" in white at 50%. The back
  is a dark slab with the 25% white rim, the Elite edge light running, and the level word. Tap →
  the card turns over (rotateY 0→180, 700 ms, ease-out cubic, faces swap at 90°) with one Success
  haptic; the badge name and "Unlocked · Elite" fade in under it and a "Continue" `RealButton`
  appears. Continue closes it, showing the finish page.
- **`CardMoment` for quiet badges:** the same screen, which `CelebrationHost` wraps in its own
  `Modal`. `card`: the card face up, live, with name,
  level and Continue. `flip`: the card turns once on open (the existing `FlipIn`), then the same.
  `reveal`: as above.
- **Reduced motion:** the reveal swaps faces with no rotation; the haptic stays. `FlipIn` already
  does this.
- **No overshoot:** `FlipIn` today eases with `Easing.back(1.4)`, which overshoots; it moves to
  `Easing.out(Easing.cubic)` (house rule: nothing that appears bounces).
- **Shiny comeback row:** the spec writes "Shiny comeback: Pull-up +20 kg ★", star last; the row
  puts the star `Icon` last too, after the text. Task 0's mockup can change this.
- **Quiet badges:** on app open and on every return to the foreground, but never during a
  workout ("nothing interrupts a set") or while a finish page is open: then the check is skipped
  and nothing is marked, and it runs again when the workout's finish page closes. `null` list (never saved)
  means first run: mark every unlocked quiet badge as celebrated, play nothing. Otherwise mark
  every newly unlocked quiet badge and play the highest one if it is Advanced or higher. Several at
  once: only the highest plays.
- **Dev preview:** in `__DEV__`, the badge detail page with `?celebrate=1` plays its badge's
  `CardMoment`, so the phone check can see every kind without earning an Elite badge.

---

## File structure

| File | Change |
|---|---|
| `src/achievements/celebrate.ts` | New: `momentOf`, `shinyHere`, `finishCelebration`, `quietToCelebrate` |
| `src/settings/celebrated.ts` | New: `getCelebrated`, `setCelebrated` (kv-store) |
| `src/components/badges/FlipIn.tsx` | Moved out of `UnlockedSection.tsx` |
| `src/components/badges/card/CardBack.tsx` | New: the face-down card |
| `src/components/achievements/CardMoment.tsx` | New: the full-screen card, flip or reveal |
| `src/components/achievements/UnlockedSection.tsx` | The moment plus lines |
| `src/components/workout/FinishPage.tsx` | Plays the Elite reveal; holds quiet celebrations |
| `src/components/achievements/CelebrationHost.tsx` | New: quiet badges on app open |
| `app/_layout.tsx` | Mounts `CelebrationHost` |
| `app/achievements/[id].tsx` | Dev-only `?celebrate=1` |

---

### Task 0: Show the design (controller, not a subagent)

The user wants a mockup before any UI change and reviews it point by point.

- [ ] Build one HTML page with mockups, at phone width, in the app's dark colours: (1) the finish
  page "Unlocked" section with an Advanced moment plus two lines, one of them a Shiny comeback;
  (2) the same with only Beginner/Intermediate lines; (3) the Elite reveal face down; (4) the same
  after the flip with Continue; (5) a quiet badge's `card` moment over a screen.
- [ ] Show it with `html_preview` then `html_render`. Ask about each point with its own
  `AskUserQuestion`, one at a time. Fold any change into this plan's decisions before Task 3.

---

### Task 1: The celebration rules

**Files:**
- Create: `src/achievements/celebrate.ts`
- Test: `src/achievements/__tests__/celebrate.test.ts`

- [ ] **Step 1: Write the failing tests**

```ts
import { describe, expect, it } from "@jest/globals";
import { finishCelebration, momentOf, quietToCelebrate, shinyHere } from "../celebrate";
import type { Level } from "../levels";
import type { Badge, BadgeState } from "../types";

const badge = (id: string, p: Partial<Badge> = {}): Badge => ({
  id,
  kind: "strength",
  name: id,
  rule: "",
  level: "beginner",
  mark: { glyph: "smart", main: "", sub: "" },
  source: { type: "balanced" },
  ...p,
});
const st = (id: string, level: Level, p: Partial<BadgeState> = {}, b: Partial<Badge> = {}) =>
  ({
    badge: badge(id, { level, ...b }),
    unlockedAt: "2026-12-18T10:00:00.000Z",
    earnedBy: { workoutId: "w" },
    progress: 1,
    label: "",
    shinyAt: null,
    shinyBy: null,
    ...p,
  }) as BadgeState;

describe("momentOf", () => {
  it("gives each level its moment (spec 4)", () => {
    expect(momentOf("beginner")).toBe("line");
    expect(momentOf("intermediate")).toBe("line");
    expect(momentOf("advanced")).toBe("card");
    expect(momentOf("expert")).toBe("flip");
    expect(momentOf("elite")).toBe("reveal");
  });
});

describe("finishCelebration", () => {
  it("gives the highest unlock the moment and lists the rest", () => {
    const r = finishCelebration([st("a", "beginner"), st("e", "expert"), st("v", "advanced")], "w");
    expect(r.top?.badge.id).toBe("e");
    expect(r.moment).toBe("flip");
    expect(r.rest.map(s => s.badge.id)).toEqual(["v", "a"]);
  });

  it("still shows the top Beginner or Intermediate unlock as a card, with no moment", () => {
    const r = finishCelebration([st("a", "beginner"), st("i", "intermediate")], "w");
    expect(r.top?.badge.id).toBe("i");
    expect(r.moment).toBe("line");
    expect(r.rest.map(s => s.badge.id)).toEqual(["a"]);
  });

  it("never gives a Shiny comeback the moment", () => {
    const comeback = st("old", "elite", {
      earnedBy: { workoutId: "before" },
      shinyAt: "2026-12-18T10:00:00.000Z",
      shinyBy: { workoutId: "w" },
    });
    expect(shinyHere(comeback, "w")).toBe(true);
    const r = finishCelebration([comeback, st("v", "advanced")], "w");
    expect(r.top?.badge.id).toBe("v");
    expect(r.rest.map(s => s.badge.id)).toEqual(["old"]);
  });
});

describe("quietToCelebrate", () => {
  const quiet = (id: string, level: Level, unlocked = true) =>
    st(id, level, unlocked ? {} : { unlockedAt: null, earnedBy: null }, { quiet: true });

  it("marks every unlocked quiet badge on first run and plays nothing", () => {
    const r = quietToCelebrate(
      [quiet("q1", "elite"), quiet("q2", "beginner", false), st("loud", "elite")],
      null
    );
    expect(r).toEqual({ celebrated: ["q1"], play: null });
  });

  it("plays the highest new quiet badge from Advanced up", () => {
    const r = quietToCelebrate(
      [quiet("old", "elite"), quiet("q1", "advanced"), quiet("q2", "expert")],
      ["old"]
    );
    expect(r.celebrated).toEqual(["old", "q1", "q2"]);
    expect(r.play?.badge.id).toBe("q2");
  });

  it("marks but doesn't play a new Beginner or Intermediate quiet badge", () => {
    const r = quietToCelebrate([quiet("q1", "intermediate")], []);
    expect(r).toEqual({ celebrated: ["q1"], play: null });
  });

  it("does nothing when nothing is new", () => {
    expect(quietToCelebrate([quiet("q1", "elite")], ["q1"])).toEqual({
      celebrated: ["q1"],
      play: null,
    });
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `npx jest src/achievements/__tests__/celebrate.test.ts`
Expected: FAIL, "Cannot find module '../celebrate'".

- [ ] **Step 3: Write `src/achievements/celebrate.ts`**

```ts
import { byLevel } from "./grid";
import type { Level } from "./levels";
import type { BadgeState } from "./types";

/** How a new badge is celebrated (spec 4). */
export type Moment = "line" | "card" | "flip" | "reveal";

export const momentOf = (level: Level): Moment =>
  level === "elite"
    ? "reveal"
    : level === "expert"
      ? "flip"
      : level === "advanced"
        ? "card"
        : "line";

/** Made Shiny by this workout, not unlocked by it: "Shiny comeback" (spec 2.5). */
export const shinyHere = (s: BadgeState, workoutId: string) =>
  s.shinyBy?.workoutId === workoutId && s.earnedBy?.workoutId !== workoutId;

/**
 * A workout's unlocks on the finish page: the highest unlock from Advanced up gets its moment,
 * everything else is a line, highest level first. A Shiny comeback is always a line.
 */
export const finishCelebration = (unlocks: BadgeState[], workoutId: string) => {
  const sorted = byLevel(unlocks);
  const top = sorted.find(s => !shinyHere(s, workoutId)) ?? null;
  return {
    top,
    moment: top ? momentOf(top.badge.level) : ("line" as Moment),
    rest: sorted.filter(s => s !== top),
  };
};

/**
 * Quiet badges on app open (spec 4). `celebrated` is the saved list, or null before the first
 * save: then every unlocked quiet badge is marked without playing, so old ones don't fire.
 */
export const quietToCelebrate = (
  states: BadgeState[],
  celebrated: string[] | null
): { celebrated: string[]; play: BadgeState | null } => {
  const quiet = states.filter(s => s.badge.quiet && s.unlockedAt != null);
  if (celebrated == null) return { celebrated: quiet.map(s => s.badge.id), play: null };
  const seen = new Set(celebrated);
  const fresh = quiet.filter(s => !seen.has(s.badge.id));
  const top = byLevel(fresh)[0];
  return {
    celebrated: [...celebrated, ...fresh.map(s => s.badge.id)],
    play: top && momentOf(top.badge.level) !== "line" ? top : null,
  };
};
```

- [ ] **Step 4: Run the tests** — `npx jest src/achievements/__tests__/celebrate.test.ts` — PASS.

- [ ] **Step 5: Commit** — `feat(achievements): Decide how each new badge is celebrated`,
  `Changelog: Feature`.

---

### Task 2: The celebrated list

**Files:**
- Create: `src/settings/celebrated.ts`
- Test: `src/settings/__tests__/celebrated.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it, jest } from "@jest/globals";

jest.mock("expo-sqlite/kv-store", () => require("../../test/kvStoreMock"));

import { getCelebrated, setCelebrated } from "../celebrated";

describe("celebrated", () => {
  it("is null until saved, then keeps the list", () => {
    expect(getCelebrated()).toBeNull();
    setCelebrated(["a", "b"]);
    expect(getCelebrated()).toEqual(["a", "b"]);
    setCelebrated([]);
    expect(getCelebrated()).toEqual([]);
  });
});
```

- [ ] **Step 2: Run it to see it fail** — `npx jest src/settings/__tests__/celebrated.test.ts`
  — FAIL, module not found.

- [ ] **Step 3: Write `src/settings/celebrated.ts`**

```ts
import { Storage } from "expo-sqlite/kv-store";

const KEY = "achievements.celebrated";

/**
 * The quiet badges already celebrated on this phone (spec 4), or null if never saved: the first
 * run after the update, or a fresh install. Unreadable counts as never saved.
 */
export const getCelebrated = (): string[] | null => {
  try {
    const raw = Storage.getItemSync(KEY);
    if (raw == null) return null;
    const list = JSON.parse(raw);
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === "string") : null;
  } catch {
    return null;
  }
};

export const setCelebrated = (ids: string[]) => {
  try {
    Storage.setItemSync(KEY, JSON.stringify(ids));
  } catch {
    // Not saved: the next app open marks them again, without playing (first run rule)
  }
};
```

- [ ] **Step 4: Run the test** — PASS.

- [ ] **Step 5: Commit** — `feat(achievements): Remember which quiet badges were celebrated`,
  `Changelog: Feature`.

---

### Task 3: The card moment

**Files:**
- Create: `src/components/badges/FlipIn.tsx` (moved from `UnlockedSection.tsx:72-87`)
- Create: `src/components/badges/card/CardBack.tsx`
- Create: `src/components/achievements/CardMoment.tsx`
- Modify: `src/components/achievements/UnlockedSection.tsx` (import `FlipIn` from its new file)

Invoke `design-library` first.

- [ ] **Step 1: Move `FlipIn`** into `src/components/badges/FlipIn.tsx`, exported, with its
  easing changed to `Easing.out(Easing.cubic)` and its doc comment corrected to "Expert, once, with
  one haptic" (it says "Holo and up"). Import it in `UnlockedSection.tsx`.

- [ ] **Step 2: Write `CardBack`** — props `{ level: Level; width: number }`; height
  `Math.round(width * 1434 / 1024)`, radius 22, as `BadgeCard`'s large size
  (`src/components/badges/BadgeCard.tsx:14-16`). A Skia `Canvas`:
  - a vertical `LinearGradient` slab `#26262a` → `#111113`, clipped to the rounded rect;
  - `EdgeLight` (`src/components/badges/card/layers.tsx:73`) with `level` 2 for elite, 1 for
    expert, none below, driven by `useCardMotion({ animate: true, tilt: false })`;
  - the 25% white rim, exactly as `BadgeCard.tsx` draws it.
  Over it, centred, the level word (`LEVEL_NAME[level]`) in uppercase, `Rubik-SemiBold`, 13 px,
  letter spacing 2, white at 55%.

- [ ] **Step 3: Write `CardMoment`** — props
  `{ state: BadgeState; moment: "card" | "flip" | "reveal"; onDone: () => void }`.
  - Not a `Modal`: a full-screen view (`StyleSheet.absoluteFill`, background `#0b0b0b`,
    content centred) entering with `FadeIn.duration(280)`. Callers place it: the finish page
    inside its own `Modal`, `CelebrationHost` inside a `Modal` of its own.
  - Android back is the caller's: inside a `Modal`, back goes to that Modal's `onRequestClose`
    and `BackHandler` never hears it. Each caller's `Modal` closes the moment on back.
  - Card width `Math.min(useWindowDimensions().width * 0.62, 260)`.
  - `card`: `<BadgeCard state size="large" width />`.
  - `flip`: the same inside `<FlipIn flip>`.
  - `reveal`: both faces stacked absolutely in one box the card's size. A shared value `turn`
    starts at 0. The back gets `rotateY(turn)` and `opacity: turn < 90 ? 1 : 0`, the front
    `rotateY(turn - 180)` and `opacity: turn < 90 ? 0 : 1`, both with `perspective: 800`, in
    `useAnimatedStyle`. Don't use `backfaceVisibility`: Android ignores it on rotated parents and
    a Skia canvas never hides its back. A `Pressable` over the box: on the
    first press, Success haptic (`Haptics.notificationAsync(...).catch(() => {})`), then
    `turn.value = withTiming(180, { duration: 700, easing: Easing.out(Easing.cubic) })`, or set
    it to 180 at once with reduced motion (`useReducedMotion()`); later presses do nothing. Mount
    the front `BadgeCard` only once flipped is true, so its motion clock starts on the turn.
  - Under the card: before the flip (reveal only) "Tap to flip", 15 px, white at 50%. After it
    (or at once for `card`/`flip`): the badge name (`Catamaran-ExtraBold`, 24 px, white,
    centred, 2 lines max) and "Unlocked · {LEVEL_NAME}" (13 px uppercase, `#8e8e93`, letter
    spacing 0.8), fading in with `FadeIn.duration(280)`.
  - At the bottom, after the flip: `RealButton` `variant="success"` `title="Continue"`
    `onPress={onDone}`, padded by the safe-area bottom inset plus 12.

- [ ] **Step 4: Typecheck and test** — `npx tsc --noEmit -p . && npx jest` — PASS.

- [ ] **Step 5: Commit** — `feat(achievements): Add the full-screen card, flip and reveal`,
  `Changelog: Feature`.

---

### Task 4: The finish page by level

**Files:**
- Modify: `src/components/achievements/UnlockedSection.tsx`
- Modify: `src/components/workout/FinishPage.tsx:186,430-440`

Invoke `design-library` first.

- [ ] **Step 1: `UnlockedSection`** — use `finishCelebration(unlocks, workoutId)` and import
  `shinyHere` from `src/achievements/celebrate.ts` (delete the local copy, `:23-24`; keep
  `useWorkoutUnlocks` using the imported one).
  - If `top`: the existing top block (`:103-127`) for `top`. Its card is
    `size="large" width={180}` when `moment !== "line"`, else `size="grid" width={120}`. Its
    `FlipIn` gated on
    `celebrate && moment === "flip"` (Advanced doesn't flip; Elite already revealed). The
    comeback branch of its label goes, since a comeback is never `top`.
  - Then one row per `rest` badge, as today's rows (`:128-144`), with the text
    `New badge: ${name}`, or for `shinyHere` `Shiny comeback: ${name}` followed by the star
    `Icon` (size 13). The level word stays on the right (for a comeback, "Shiny" as today).
  - Remove the now unused `levelRank` import.

- [ ] **Step 2: `FinishPage`** — import `finishCelebration` from
  `../../achievements/celebrate`, `CardMoment` from `../achievements/CardMoment` and
  `holdCelebrations` from `../achievements/CelebrationHost` (Task 5 writes it; until then this
  task leaves the hold out, and Task 5 Step 3 adds it). After `useWorkoutUnlocks` (`:186`):

```tsx
const celebration = finishCelebration(unlocks, workout.id);
// The reveal plays for the first unlocks the page loads, never for a later reload (RPE saved)
const [reveal, setReveal] = useState<BadgeState | null>(null);
const firstLoad = useRef(true);
useEffect(() => {
  if (!firstLoad.current || !loaded) return;
  firstLoad.current = false;
  if (celebrateOnOpen && celebration.moment === "reveal") setReveal(celebration.top);
}, [loaded, unlocks]);
```

  Inside the `Modal`, as the last child of its root view (over the page and the button):

```tsx
{reveal && <CardMoment state={reveal} moment="reveal" onDone={() => setReveal(null)} />}
```

  Gate the confetti (`:596`) on `celebrate && !reveal`, so it plays when the reveal closes.
  Change the page `Modal`'s `onRequestClose` (`:533`) to
  `reveal ? () => setReveal(null) : headBack`, so Android back closes the reveal first.
  `loaded`: `useWorkoutUnlocks` (`UnlockedSection.tsx:32`) gains a `loaded: boolean` in its
  result, false until the first `loadAchievements` settles (true after a failed load too). The
  ref is spent on that first load, empty or not, so a later reload never starts the reveal.
  Destructure it at `:186`: `const { unlocks, context, loaded } = useWorkoutUnlocks(...)`.

- [ ] **Step 3: Typecheck and test** — `npx tsc --noEmit -p . && npx jest` — PASS.

- [ ] **Step 4: Commit** — `feat(achievements): Celebrate finish page badges by level`,
  `Changelog: Feature`.

---

### Task 5: Quiet badges on app open

**Files:**
- Create: `src/components/achievements/CelebrationHost.tsx`
- Modify: `app/_layout.tsx:228-232`, `src/components/workout/FinishPage.tsx`
- Modify: `app/achievements/[id].tsx:45,87`

- [ ] **Step 1: Write `CelebrationHost`**

```tsx
import React, { useEffect, useState } from "react";
import { AppState } from "react-native";
import { momentOf, quietToCelebrate } from "../../achievements/celebrate";
import { loadAchievements } from "../../achievements/load";
import type { BadgeState } from "../../achievements/types";
import { getCelebrated, setCelebrated } from "../../settings/celebrated";
import { CardMoment } from "./CardMoment";

let held = false;
let checkNow: (() => void) | null = null;

/** The finish page holds celebrations while open; letting go checks again. */
export const holdCelebrations = (hold: boolean) => {
  held = hold;
  if (!hold) checkNow?.();
};

/**
 * Quiet badges unlock when their week ends, not in a workout (spec 4): check on app open and on
 * every return to the foreground, and play the highest new one from Advanced up over the screen.
 */
export const CelebrationHost = () => {
  const [play, setPlay] = useState<BadgeState | null>(null);
  useEffect(() => {
    let running = false;
    const check = async () => {
      if (running) return;
      running = true;
      try {
        // Nothing interrupts a set (spec 4): not during a workout, nor over its finish page
        if (held || (await getActiveWorkout())) return;
        const { states } = await loadAchievements();
        const saved = getCelebrated();
        const r = quietToCelebrate(states, saved);
        if (saved == null || r.celebrated.length !== saved.length) setCelebrated(r.celebrated);
        // The finish page may have opened while achievements loaded
        if (r.play && !held) setPlay(r.play);
      } catch (e) {
        console.warn("Celebrations: achievements failed to load", e);
      } finally {
        running = false;
      }
    };
    checkNow = check;
    check();
    const sub = AppState.addEventListener("change", s => {
      if (s === "active") check();
    });
    return () => {
      checkNow = null;
      sub.remove();
    };
  }, []);
  if (!play) return null;
  const moment = momentOf(play.badge.level);
  return (
    <Modal transparent statusBarTranslucent animationType="none" onRequestClose={() => setPlay(null)}>
      <CardMoment
        state={play}
        moment={moment === "line" ? "card" : moment}
        onDone={() => setPlay(null)}
      />
    </Modal>
  );
};
```

  Its imports add `Modal` from `react-native` and `getActiveWorkout` from
  `../../db/workoutSession` (`src/db/workoutSession.ts:109`, `status = "active"`).

- [ ] **Step 2: Mount it** in `app/_layout.tsx` after `<LightOfferNotificationOpener />`.

- [ ] **Step 3: Hold during the finish page** — in `FinishPage`, import `holdCelebrations` and:

```tsx
useEffect(() => {
  holdCelebrations(true);
  return () => holdCelebrations(false);
}, []);
```

- [ ] **Step 4: Dev preview** — in `app/achievements/[id].tsx`, read `celebrate` from
  `useLocalSearchParams<{ id: string; celebrate?: string }>()` (`:45`) and, right there, before
  the early return at `:50` (hooks must keep their order), add
  `const [preview, setPreview] = useState(__DEV__ && celebrate === "1");`. When `preview` and the
  state is loaded, render `CardMoment` inside a transparent `Modal` with `momentOf(level)`
  (`line` → `card`); `onDone` and the Modal's `onRequestClose` set `preview` false.

- [ ] **Step 5: Typecheck and test** — `npx tsc --noEmit -p . && npx jest` — PASS.

- [ ] **Step 6: Commit** — `feat(achievements): Celebrate quiet badges on app open`,
  `Changelog: Feature`.

---

### Task 6: Docs

- [ ] Spec: section 4, add this plan's decisions (which badge gets the moment, the finish page
  rows, the reveal screen, quiet badges on every foregrounding). Build order: mark plan 3 built,
  with the phone check open.
- [ ] Roadmap `docs/superpowers/specs/2026-12-02-roadmap.md`: achievements row and next steps,
  plan 3 built; open: the phone check of plans 2 and 3, the tilt in a release build.
- [ ] Tick this plan's tasks in its `.tasks.json` (leave Task 7 pending).
- [ ] Commit: `docs(achievements): Mark celebrating as built`, `Changelog: Docs`.

---

### Task 7: Phone check (controller, only when the user says the phone is free)

Ask first. Drive the dev app over adb (`com.tomimarkus991.impulse.dev`); before every screenshot
check Impulse is on top (`adb shell dumpsys activity activities | grep topResumedActivity`).
Metro must serve this checkout.

- [ ] Plan 2's check (its Task 6): the grid, large cards per level, Shiny, thumbs, reduced
  motion, no "failed to compile" in logcat.
- [ ] `project-impulse-dev://achievements/<id>?celebrate=1` for an Advanced, an Expert and an
  Elite badge: card, flip, reveal (tap, haptic, Continue). Screenshot each.
- [ ] Turn on Remove animations: the reveal swaps faces with no turn.
- [ ] Report to the user with the screenshots.
