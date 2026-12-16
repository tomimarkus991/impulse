# Progress Tab Redesign Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers-extended-cc:subagent-driven-development (if subagents available) or superpowers-extended-cc:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Shrink bodyweight to one row with a weight graph screen, merge the Progress tab's 11 sections into 7, put main-lift PRs first with a tab dot and a New PR card, and move Log result onto the exercise page.

**Spec:** `docs/superpowers/specs/2026-12-16-progress-tab-redesign-design.md` (read it first; section numbers below refer to it).

**Architecture:** Pure functions decide everything (main lifts, unseen PRs, weight ranges and lines) and are unit-tested with Jest. A `useNewPr` hook lives in the tabs layout so the tab bar dot works from any tab; the Progress screen reads the same state through a context. UI changes reuse the existing cards; only `WeightChart`, `NewPrCard`, `BodyweightRow` and the year screen are new.

**Tech Stack:** Expo / React Native, expo-router, NativeWind classes, react-native-svg, react-native-gesture-handler, date-fns, drizzle (SQLite), `expo-sqlite/kv-store`, Jest (`jest-expo`).

**Conventions for every task:**
- Work in `mobile/`. Run tests with `npx jest <path>` (the `npm test` script watches). Type-check with `npx tsc --noEmit`.
- After adding a route file (Task 11), run `CI=1 npx expo start` once and stop it, so typed routes include the new route before `tsc`.
- Commit with the `/commit` skill. Messages are `type(scope): Capitalised subject of 3+ words`, body ending in `Changelog: Feature|Fix|Refactor`. No Co-authored-by.
- No per-task code reviews; one review after all tasks (Task 14).
- Text colours go in `style`, not a class: `P` sets its own text colour, so a colour class loses.

---

## File map

| File | Responsibility |
|---|---|
| `mobile/src/workout/progress/types.ts` | `ProgressSet` gains `section`, `finishedAt` |
| `mobile/src/db/progressHistory.ts` | Selects them |
| `mobile/src/workout/progress/records.ts` | Events carry `finishedAt` and `prev` |
| `mobile/src/workout/progress/mainLifts.ts` (new) | Main-lift ids (spec 2.1) |
| `mobile/src/workout/progress/newPr.ts` (new) | Dot flag and card content (spec 2.2) |
| `mobile/src/settings/prSeen.ts` (new) | kv-store for `progress.prSeenAt`, `progress.prCardDismissed` |
| `mobile/src/hooks/useNewPr.tsx` (new) | Loads history at tab-bar level; context for the Progress screen |
| `mobile/app/(tabs)/_layout.tsx` | Runs `useNewPr`, provides context, passes the dot |
| `mobile/src/components/ui/ChalkTabBar.tsx` | Draws a dot on a tab |
| `mobile/src/components/ui/Icon.tsx` | `graph` object icon |
| `mobile/src/components/progress/BodyweightRow.tsx` (was `MeasureCard.tsx`) | The one-row bodyweight card |
| `mobile/src/components/measure/WeighInSheet.tsx` | "Measure body" and the due / last-measured line |
| `mobile/src/measure/chart.ts` (new) | Weight ranges, range points, average line, change |
| `mobile/src/settings/chartRange.ts` | `progress.weightRange` |
| `mobile/src/components/measure/WeightChart.tsx` (new) | Number, range row, chart, hold readout |
| `mobile/app/measurements.tsx` | Overview: chart on top, Measurements, Sessions, Weigh-ins |
| `mobile/src/components/progress/BodyCard.tsx` | Exports `BodySpotRows` only |
| `mobile/src/components/guardrails/WatchOutCard.tsx` | Warnings + body spots in one card |
| `mobile/src/components/progress/BalanceBar.tsx` | Bare push / pull part, per shown week |
| `mobile/src/components/progress/WeekVolumeCard.tsx` | Holds the push / pull part |
| `mobile/src/components/progress/StreakCard.tsx` | "Training by year ›" row |
| `mobile/app/progress/year.tsx` (new) | The heatmap screen |
| `mobile/src/components/progress/LogResultSheet.tsx` | `exerciseId` prop |
| `mobile/app/progress/[exerciseId].tsx` | Add-result button |
| `mobile/src/components/progress/RecordCards.tsx` | Main-lift filter, outline, label row |
| `mobile/src/components/progress/NewPrCard.tsx` (new) | The New PR card |
| `mobile/app/(tabs)/progress.tsx` | New section order |

---

### Task 1: Section, finish time and previous best on progress data

**Files:**
- Modify: `mobile/src/workout/progress/types.ts:6-23`
- Modify: `mobile/src/db/progressHistory.ts:20-90`
- Modify: `mobile/src/workout/progress/records.ts`
- Test: `mobile/src/workout/progress/__tests__/records.test.ts`

- [ ] **Step 1: Write the failing tests** — append inside the existing `describe("records", ...)` in `records.test.ts` (it already has `set`, `bands`, `START` helpers):

```ts
  it("keeps the previous best and its date on a PR", () => {
    const { events } = records(
      [set("2025-03-01", [{ reps: 3, loadKg: 10 }]), set("2025-03-08", [{ reps: 3, loadKg: 15 }])],
      bands,
      START
    );
    const pr = events[0];
    expect(pr.type).toBe("pr");
    expect(pr.prev?.best.load?.kg).toBe(10);
    expect(pr.prev?.at).toBe("2025-03-01T08:00:00.000Z");
  });

  it("has no prev on a first", () => {
    const { events } = records([set("2025-03-01", [{ reps: 3, loadKg: 10 }])], bands, START);
    expect(events[0].prev).toBeUndefined();
  });

  it("keeps the previous band on a NO BAND first", () => {
    const { events } = records(
      [set("2025-03-01", [{ reps: 5, bands: band("green") }]), set("2025-03-08", [{ reps: 5 }])],
      bands,
      START
    );
    expect(events[0].type).toBe("no_band");
    const prevBand = events[0].prev?.best.band;
    expect(prevBand && !("none" in prevBand) ? prevBand.bandIds : null).toEqual(["green"]);
  });

  it("passes the workout's finish time through", () => {
    const { events } = records(
      [
        set("2025-03-01", [{ reps: 3, loadKg: 10 }]),
        set("2025-03-08", [{ reps: 3, loadKg: 15 }], { finishedAt: "2025-03-08T09:10:00.000Z" }),
      ],
      bands,
      START
    );
    expect(events[0].finishedAt).toBe("2025-03-08T09:10:00.000Z");
  });
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd mobile && npx jest src/workout/progress/__tests__/records.test.ts`
Expected: FAIL (type errors on `prev` / `finishedAt`, or `undefined` values).

- [ ] **Step 3: Add the fields to `ProgressSet`** in `types.ts`, after `completedAt`:

```ts
  /** The workout's finish, ISO; null for workouts saved without one */
  finishedAt?: string | null;
  /** The routine section the exercise was in; Notion rows say "main" by default (spec 2.1) */
  section?: Section;
```

and at the top: `import type { ExerciseKind, LoadStyle, Section } from "../../db/types";` (replace the existing `db/types` import).

- [ ] **Step 4: Select them in `loadProgressSets`** (`progressHistory.ts`): add to the `select({...})` object

```ts
      finishedAt: workoutsTable.finishedAt,
      section: workoutExercisesTable.section,
```

and to the object built per set (the `sets.get(r.setId) ?? {...}` literal):

```ts
      finishedAt: r.finishedAt,
      section: r.section as Section,
```

Import `Section` from `./types` (it is exported from `mobile/src/db/types.ts:46`).

- [ ] **Step 5: Carry them on events** in `records.ts`. Extend `ProgressEvent`:

```ts
  /** The workout's finish, for the tab dot (spec 2.2) */
  finishedAt?: string | null;
  /** The best this PR beat, before it was overwritten: pr and no_band only (spec 2.4) */
  prev?: { best: Best; at: string };
```

In the loop, right after `const prev = best.get(exerciseId);`, snapshot the old bests before anything overwrites them:

```ts
    // A copy of the bests as they were before this session, for the event's "was …" line
    const before: Best | undefined = prev ? { ...prev } : undefined;
```

In `base`, add `finishedAt: s.finishedAt ?? null,`. Replace the two pushes for `no_band` and `pr`:

```ts
    } else if (noBandFirst) {
      if (!hidden)
        events.push({ ...base(noBandSet!), type: "no_band", prev: prevOf(before, "band") });
    } else if (ordered.length) {
      events.push({
        ...base(tops[ordered[0]]!),
        type: "pr",
        kind: ordered[0],
        kinds: ordered,
        prev: prevOf(before, ordered[0]),
      });
    }
```

and add above `records`:

```ts
/** The old best of one kind with its date; none when the exercise had no value of that kind */
const prevOf = (before: Best | undefined, kind: PrKind): ProgressEvent["prev"] => {
  if (!before) return undefined;
  const v = before[kind];
  if (!v) return undefined;
  const at = "none" in v ? v.since : v.at;
  return { best: before, at };
};
```

Note: `{ ...prev }` is a shallow copy; `b.load = {...}` etc. replace the nested objects rather than mutating them, so the snapshot keeps the old values.

- [ ] **Step 6: Run the tests**

Run: `cd mobile && npx jest src/workout/progress/__tests__/records.test.ts && npx tsc --noEmit`
Expected: PASS, no type errors.

- [ ] **Step 7: Commit** — `feat(progress): Keep section, finish time and previous best` (Changelog: Feature)

---

### Task 2: Main lifts

**Files:**
- Create: `mobile/src/workout/progress/mainLifts.ts`
- Test: `mobile/src/workout/progress/__tests__/mainLifts.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "@jest/globals";
import { mainLifts } from "../mainLifts";
import type { ProgressSet } from "../types";

const set = (
  exerciseId: string,
  day: string,
  section: ProgressSet["section"],
  source: ProgressSet["source"] = "app"
): ProgressSet => ({
  setId: `${exerciseId}-${day}`,
  workoutId: `w-${day}`,
  exerciseId,
  startedAt: `${day}T08:00:00.000Z`,
  source,
  section,
  segments: [],
});

describe("mainLifts", () => {
  it("counts an exercise whose newest app workout had it in main", () => {
    expect(mainLifts([set("pull", "2025-03-01", "main")])).toEqual(new Set(["pull"]));
  });

  it("lets the newest app workout decide", () => {
    const sets = [set("dip", "2025-03-01", "main"), set("dip", "2025-03-08", "accessory")];
    expect(mainLifts(sets).has("dip")).toBe(false);
    const back = [...sets, set("dip", "2025-03-15", "main")];
    expect(mainLifts(back).has("dip")).toBe(true);
  });

  it("ignores Notion, calendar and log workouts", () => {
    const sets = [
      set("fold", "2025-03-01", "main", "notion"),
      set("hang", "2025-03-01", "main", "log"),
    ];
    expect(mainLifts(sets).size).toBe(0);
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `cd mobile && npx jest src/workout/progress/__tests__/mainLifts.test.ts`
Expected: FAIL, "Cannot find module '../mainLifts'".

- [ ] **Step 3: Implement**

```ts
import type { ProgressSet } from "./types";

/**
 * Exercises whose newest app workout had them in the routine's main section (spec 2.1). Notion,
 * calendar and log workouts don't count: imported rows default to "main", so their section says
 * nothing.
 */
export const mainLifts = (sets: ProgressSet[]): Set<string> => {
  const newest = new Map<string, { at: string; section: ProgressSet["section"] }>();
  for (const s of sets) {
    if (s.source !== "app") continue;
    const cur = newest.get(s.exerciseId);
    if (!cur || s.startedAt >= cur.at) newest.set(s.exerciseId, { at: s.startedAt, section: s.section });
  }
  return new Set([...newest].filter(([, v]) => v.section === "main").map(([id]) => id));
};
```

- [ ] **Step 4: Run it to see it pass**

Run: `cd mobile && npx jest src/workout/progress/__tests__/mainLifts.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit** — `feat(progress): Work out the main lifts` (Changelog: Feature)

---

### Task 3: Unseen PR rules

**Files:**
- Create: `mobile/src/workout/progress/newPr.ts`
- Test: `mobile/src/workout/progress/__tests__/newPr.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "@jest/globals";
import { newPrState } from "../newPr";
import type { ProgressEvent } from "../records";
import type { ProgressSet } from "../types";

const ev = (p: Partial<ProgressEvent>): ProgressEvent =>
  ({
    type: "pr",
    kind: "load",
    exerciseId: "pull",
    workoutId: "w2",
    setId: "s",
    startedAt: "2025-03-08T08:00:00.000Z",
    finishedAt: "2025-03-08T09:00:00.000Z",
    source: "app",
    values: {} as ProgressEvent["values"],
    segments: [],
    ...p,
  }) as ProgressEvent;
const appSet = (workoutId: string, startedAt: string): ProgressSet => ({
  setId: workoutId, workoutId, exerciseId: "x", startedAt, source: "app", segments: [],
});
const main = new Set(["pull"]);
const base = { events: [ev({})], sets: [appSet("w2", "2025-03-08T08:00:00.000Z")], main, dismissed: null };

describe("newPrState", () => {
  it("lights the dot for a main-lift PR finished after the last visit", () => {
    expect(newPrState({ ...base, seenAt: "2025-03-08T08:30:00.000Z" }).dot).toBe(true);
  });

  it("keeps the dot off once the tab was seen after it", () => {
    expect(newPrState({ ...base, seenAt: "2025-03-08T10:00:00.000Z" }).dot).toBe(false);
  });

  it("keeps the dot off before the first visit is recorded", () => {
    expect(newPrState({ ...base, seenAt: null }).dot).toBe(false);
  });

  it("ignores firsts, log results and lifts that aren't main", () => {
    const events = [ev({ type: "first" }), ev({ source: "log" }), ev({ exerciseId: "fold" })];
    const s = newPrState({ ...base, events, seenAt: "2025-01-01T00:00:00.000Z" });
    expect(s.dot).toBe(false);
    expect(s.card).toBeNull();
  });

  it("counts a NO BAND first as a PR", () => {
    const s = newPrState({ ...base, events: [ev({ type: "no_band" })], seenAt: "2025-01-01T00:00:00.000Z" });
    expect(s.dot).toBe(true);
  });

  it("shows the newest PR workout's PRs on the card, even after the tab was seen", () => {
    const events = [ev({ exerciseId: "pull" }), ev({ exerciseId: "dip" }), ev({ workoutId: "w1", startedAt: "2025-03-01T08:00:00.000Z" })];
    const s = newPrState({ ...base, events, main: new Set(["pull", "dip"]), seenAt: "2025-03-09T00:00:00.000Z" });
    expect(s.card?.workoutId).toBe("w2");
    expect(s.card?.events.map(e => e.exerciseId)).toEqual(["pull", "dip"]);
  });

  it("hides the card once dismissed", () => {
    expect(newPrState({ ...base, seenAt: null, dismissed: "w2" }).card).toBeNull();
  });

  it("hides the card after a later app workout", () => {
    const sets = [...base.sets, appSet("w3", "2025-03-10T08:00:00.000Z")];
    expect(newPrState({ ...base, sets, seenAt: null }).card).toBeNull();
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `cd mobile && npx jest src/workout/progress/__tests__/newPr.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 3: Implement**

```ts
import type { ProgressEvent } from "./records";
import type { ProgressSet } from "./types";

export type NewPrCardData = { workoutId: string; events: ProgressEvent[] };
export type NewPrState = { dot: boolean; card: NewPrCardData | null };

/**
 * The tab dot and the New PR card (spec 1.4, 2.2). A main-lift PR is a pr or no_band event of a
 * main lift outside a log result. `events` are newest first; `seenAt` is null until the first
 * visit is recorded, so old PRs never light the dot.
 */
export const newPrState = ({
  events,
  sets,
  main,
  seenAt,
  dismissed,
}: {
  events: ProgressEvent[];
  sets: ProgressSet[];
  main: Set<string>;
  seenAt: string | null;
  dismissed: string | null;
}): NewPrState => {
  const prs = events.filter(
    e => (e.type === "pr" || e.type === "no_band") && e.source !== "log" && main.has(e.exerciseId)
  );
  const dot = seenAt != null && prs.some(e => (e.finishedAt ?? e.startedAt) > seenAt);
  const newest = prs[0];
  if (!newest || newest.workoutId === dismissed) return { dot, card: null };
  const later = sets.some(
    s => s.source === "app" && s.workoutId !== newest.workoutId && s.startedAt > newest.startedAt
  );
  if (later) return { dot, card: null };
  return { dot, card: { workoutId: newest.workoutId, events: prs.filter(e => e.workoutId === newest.workoutId) } };
};
```

- [ ] **Step 4: Run it to see it pass**

Run: `cd mobile && npx jest src/workout/progress/__tests__/newPr.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit** — `feat(progress): Decide when a new PR shows` (Changelog: Feature)

---

### Task 4: Tab dot and the shared New PR state

**Files:**
- Create: `mobile/src/settings/prSeen.ts`
- Create: `mobile/src/hooks/useNewPr.tsx`
- Modify: `mobile/app/(tabs)/_layout.tsx`
- Modify: `mobile/src/components/ui/ChalkTabBar.tsx`

- [ ] **Step 1: Stored values** — `prSeen.ts`, following `settings/chartRange.ts`:

```ts
import { Storage } from "expo-sqlite/kv-store";

const SEEN = "progress.prSeenAt";
const DISMISSED = "progress.prCardDismissed";

const read = (key: string): string | null => {
  try {
    return Storage.getItemSync(key);
  } catch {
    return null;
  }
};
const write = (key: string, value: string) => {
  try {
    Storage.setItemSync(key, value);
  } catch {
    // Not saved: the dot or card may show once more
  }
};

/** When the Progress tab was last opened, ISO; null before the first time (spec 2.2) */
export const getPrSeenAt = () => read(SEEN);
export const setPrSeenAt = (iso: string) => write(SEEN, iso);
/** The workout whose New PR card was closed with ✕ */
export const getPrCardDismissed = () => read(DISMISSED);
export const setPrCardDismissed = (workoutId: string) => write(DISMISSED, workoutId);
```

- [ ] **Step 2: The hook and context** — `useNewPr.tsx`:

```tsx
import { useFocusEffect } from "expo-router";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AppState } from "react-native";
import { cachedEquipment, cachedFirstWorkoutAt, cachedProgressSets } from "../db/historyCache";
import { getPrCardDismissed, getPrSeenAt, setPrCardDismissed, setPrSeenAt } from "../settings/prSeen";
import { mainLifts } from "../workout/progress/mainLifts";
import { newPrState, type NewPrCardData } from "../workout/progress/newPr";
import { records } from "../workout/progress/records";
import type { BandInfo, ProgressSet } from "../workout/progress/types";

type Raw = { sets: ProgressSet[]; bands: Map<string, BandInfo>; firstWorkoutAt: string | null };

export type NewPr = {
  dot: boolean;
  card: NewPrCardData | null;
  /** The Progress tab gained focus: the dot clears */
  markSeen: () => void;
  dismiss: (workoutId: string) => void;
};

/**
 * The tab dot and New PR card state, at the tab bar so the dot shows from any tab (spec 2.2).
 * Reloads when the tabs regain focus (e.g. the workout screen closed) and when the app returns
 * from the background; the cached loaders make an unchanged reload free.
 */
export const useNewPr = (): NewPr => {
  const [raw, setRaw] = useState<Raw | null>(null);
  const [seenAt, setSeenAt] = useState(getPrSeenAt);
  const [dismissed, setDismissed] = useState(getPrCardDismissed);

  // What the last load got back: the same cached results mean nothing changed (as in useProgress)
  const last = useRef<unknown[]>([]);
  const load = useCallback(() => {
    Promise.all([cachedProgressSets(), cachedEquipment(), cachedFirstWorkoutAt()] as const)
      .then(loaded => {
        if (loaded.every((v, i) => v === last.current[i])) return;
        last.current = [...loaded];
        const [sets, equipment, firstWorkoutAt] = loaded;
        setRaw({
          sets,
          bands: new Map(
            equipment.map(b => [b.id, { id: b.id, name: b.name, assistKg: b.assistKg, strength: b.strength }])
          ),
          firstWorkoutAt,
        });
      })
      .catch(() => {});
  }, []);

  useFocusEffect(load);
  useEffect(() => {
    const sub = AppState.addEventListener("change", s => s === "active" && load());
    return () => sub.remove();
  }, [load]);

  // First run after the update: start counting from now, so old PRs don't light the dot
  useEffect(() => {
    if (seenAt != null) return;
    const now = new Date().toISOString();
    setPrSeenAt(now);
    setSeenAt(now);
  }, [seenAt]);

  const state = useMemo(() => {
    if (!raw) return { dot: false, card: null };
    const { events } = records(raw.sets, raw.bands, raw.firstWorkoutAt);
    return newPrState({ events, sets: raw.sets, main: mainLifts(raw.sets), seenAt, dismissed });
  }, [raw, seenAt, dismissed]);

  const markSeen = useCallback(() => {
    const now = new Date().toISOString();
    setPrSeenAt(now);
    setSeenAt(now);
  }, []);
  const dismiss = useCallback((workoutId: string) => {
    setPrCardDismissed(workoutId);
    setDismissed(workoutId);
  }, []);

  return { ...state, markSeen, dismiss };
};

const NewPrContext = createContext<NewPr | null>(null);
export const NewPrProvider = NewPrContext.Provider;
/** The tabs layout's New PR state; null outside the tabs */
export const useNewPrContext = () => useContext(NewPrContext);
```

- [ ] **Step 3: Dot on the tab bar** — in `ChalkTabBar.tsx`:
  - Add a `dot?: boolean` prop to `TabButton`. Render the dot as a **sibling** of the icon's `Animated.View`, inside the `Pressable` — not inside the `Animated.View`, whose opacity is 0.3 on unpicked tabs (`ChalkTabBar.tsx:62-65`), which would dim the dot exactly when it matters. Position it over the icon's top-right (the tab is centred, so offset from the centre):

```tsx
        {dot && (
          <View
            accessibilityLabel="New PR"
            style={{
              position: "absolute",
              top: ICON_TOP - 4,
              left: "50%",
              marginLeft: ICON_SIZE / 2 - 4,
              width: 12,
              height: 12,
              borderRadius: 6,
              backgroundColor: "#FFD60A",
              borderWidth: 2,
              borderColor: "#171818",
            }}
          />
        )}
```

  - `ChalkTabBar` takes `dots?: Partial<Record<string, boolean>>` next to the `BottomTabBarProps` (type it as `BottomTabBarProps & { dots?: … }`) and passes `dot={!!dots?.[route.name]}` to each `TabButton`.

- [ ] **Step 4: Wire the layout** — `app/(tabs)/_layout.tsx`:

```tsx
import { Tabs } from "expo-router/js-tabs";
import React from "react";
import { ChalkTabBar } from "../../src/components/ui/ChalkTabBar";
import { NewPrProvider, useNewPr } from "../../src/hooks/useNewPr";

export default function TabsLayout() {
  const newPr = useNewPr();
  return (
    <NewPrProvider value={newPr}>
      <Tabs
        screenOptions={{ headerShown: false }}
        tabBar={props => <ChalkTabBar {...props} dots={{ progress: newPr.dot }} />}
      >
        <Tabs.Screen name="index" />
        <Tabs.Screen name="progress" />
        <Tabs.Screen name="coach" />
        <Tabs.Screen name="presets" />
      </Tabs>
    </NewPrProvider>
  );
}
```

- [ ] **Step 5: Type-check and run all tests**

Run: `cd mobile && npx tsc --noEmit && npx jest`
Expected: no errors; all suites pass.

- [ ] **Step 6: Commit** — `feat(progress): Show a dot on Progress after a new PR` (Changelog: Feature)

---

### Task 5: Graph icon, bodyweight row and the + sheet

**Files:**
- Modify: `mobile/src/components/ui/Icon.tsx` (the `OBJECTS` map)
- Rename + rewrite: `mobile/src/components/progress/MeasureCard.tsx` → `BodyweightRow.tsx`
- Modify: `mobile/src/components/measure/WeighInSheet.tsx`

- [ ] **Step 1: Icon** — add to `OBJECTS` after `trend`:

```tsx
  /** Axes with a rising line: opens a chart */
  graph: {
    tones: [GREY[0], BLUE[0]],
    draw: ({ a, b }) => (
      <G>
        <Path d="M7 6v19.5h19.5" stroke={a} strokeWidth={3.2} {...S} />
        <Path d="M11.5 19.5l4.5-5 4 3 6-7.5" stroke={b} strokeWidth={3.2} {...S} />
      </G>
    ),
  },
```

- [ ] **Step 2: Bodyweight row** — `git mv src/components/progress/MeasureCard.tsx src/components/progress/BodyweightRow.tsx`, then replace its contents:

```tsx
import { router } from "expo-router";
import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { useMeasureData } from "../../hooks/useMeasureData";
import { changeColor, dayAndTime, signed, trendSummary } from "../../measure/display";
import { isAfternoon, weightTrend } from "../../measure/rules";
import { WeighInSheet } from "../measure/WeighInSheet";
import { P } from "../P";
import { Icon } from "../ui/Icon";

const SquareButton = ({
  label,
  blue,
  onPress,
  children,
}: {
  label: string;
  blue?: boolean;
  onPress: () => void;
  children: React.ReactNode;
}) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={label}
    onPress={onPress}
    hitSlop={4}
    className="size-10 items-center justify-center rounded-xl active:opacity-60"
    style={{ backgroundColor: blue ? "#0A84FF" : "#3a3a39" }}
  >
    {children}
  </Pressable>
);

/** The Progress tab's bodyweight (spec 1.2): the latest weight in one row, a graph and a + */
export const BodyweightRow = () => {
  const data = useMeasureData();
  const [weighing, setWeighing] = useState(false);
  if (!data) return null;
  const { weighIns, now } = data;
  const [latest, prev] = weighIns;
  const trend = latest ? trendSummary(weightTrend(weighIns, now)) : null;
  const change = latest && prev ? latest.kg - prev.kg : null;

  return (
    <View className="rounded-[18px] bg-[#222221] py-3 pl-3.5 pr-3 flex-row items-center gap-2.5">
      <View className="flex-1">
        {latest ? (
          <>
            <View className="flex-row items-center gap-2">
              <P className="text-[12.5px] text-[#a1a1a6]">{`Bodyweight · ${dayAndTime(latest.at, now)}`}</P>
              {isAfternoon(latest.at) && (
                <View className="rounded-full px-2 py-0.5 bg-[#2c2c2b]">
                  <P className="text-[11px] text-[#a1a1a6]" fontFamily="Rubik-Medium">
                    afternoon
                  </P>
                </View>
              )}
            </View>
            <View className="flex-row items-baseline gap-1.5">
              <P className="text-[28px]" fontFamily="Rubik-SemiBold">
                {latest.kg.toFixed(1)}
              </P>
              <P className="text-[15px] text-[#a1a1a6]">kg</P>
              {change != null && (
                <P className="text-[13px] ml-1" fontFamily="Rubik-Medium" style={{ color: changeColor(change) }}>
                  {signed(change)}
                </P>
              )}
            </View>
            {trend && <P className="text-[12.5px] text-[#a1a1a6]">{trend}</P>}
          </>
        ) : (
          <P className="text-[15px] text-[#a1a1a6]">No weigh-ins yet</P>
        )}
      </View>
      <SquareButton label="Bodyweight chart" onPress={() => router.push("/measurements")}>
        <Icon name="graph" size={26} />
      </SquareButton>
      <SquareButton label="Add bodyweight" blue onPress={() => setWeighing(true)}>
        <Icon name="add" size={22} color="#FFFFFF" />
      </SquareButton>
      {weighing && <WeighInSheet onClose={() => setWeighing(false)} />}
    </View>
  );
};
```

Update the two imports in `app/(tabs)/progress.tsx` (`MeasureCard` → `BodyweightRow`); Task 13 rewrites that file anyway, so a minimal rename is enough to keep `tsc` green now. Check `grep -rn "MeasureCard" mobile/src mobile/app` returns nothing else.

- [ ] **Step 3: Measure body in the sheet** — in `WeighInSheet.tsx`:
  - Imports: `router` from `expo-router`, `loadSessions` from `../../db/measurements`, `dueLabel, lastMeasured` from `../../measure/display`, `measureDue` from `../../measure/rules`.
  - After `latest`: `const sessions = useMemo(() => (id ? [] : loadSessions()), [id]);`, `const lastCalm = sessions.find(s => !s.pumped);`, `const due = !!lastCalm && measureDue(sessions, now);`
  - After the Save button, only when `!id`:

```tsx
      {!id && (
        <>
          <P className="text-center text-[13px] text-[#8e8e93]">or</P>
          <RealButton
            variant="neutral"
            title="Measure body"
            onPress={() => {
              onClose();
              router.push("/measure");
            }}
          />
          {due && lastCalm ? (
            <P className="text-center text-[13px]" style={{ color: "#0A84FF" }} fontFamily="Rubik-Medium">
              {dueLabel(lastCalm.at, now)}
            </P>
          ) : (
            sessions[0] && (
              <P className="text-center text-[13px] text-[#8e8e93]">{lastMeasured(sessions[0].at)}</P>
            )
          )}
        </>
      )}
```

  - Change the Save button's title to `id ? "Save" : "Save weight"`.

- [ ] **Step 4: Type-check** — `cd mobile && npx tsc --noEmit` → no errors.

- [ ] **Step 5: Commit** — `feat(measure): Fit bodyweight into one row` (Changelog: Feature)

---

### Task 6: Weight ranges and lines

**Files:**
- Create: `mobile/src/measure/chart.ts`
- Modify: `mobile/src/settings/chartRange.ts`
- Test: `mobile/src/measure/__tests__/chart.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "@jest/globals";
import {
  availableWeightRanges,
  weightAverageLine,
  weightRangeChange,
  weightRangeStart,
  weighInsInRange,
} from "../chart";

const now = new Date("2026-12-16T12:00:00");
// Oldest first, mornings
const w = (day: string, kg: number) => ({ at: `${day}T07:00:00`, kg });
const list = [w("2024-03-01", 91), w("2026-10-01", 86), w("2026-12-10", 84.6), w("2026-12-12", 84.4), w("2026-12-14", 84.2)];

describe("weight chart", () => {
  it("starts a range that many months back, All at nothing", () => {
    expect(weightRangeStart("3M", now)?.getMonth()).toBe(8);
    expect(weightRangeStart("3Y", now)?.getFullYear()).toBe(2023);
    expect(weightRangeStart("All", now)).toBeNull();
  });

  it("keeps the weigh-ins inside the range", () => {
    expect(weighInsInRange(list, "1M", now).map(x => x.kg)).toEqual([84.6, 84.4, 84.2]);
    expect(weighInsInRange(list, "All", now)).toHaveLength(5);
  });

  it("greys out ranges with nothing in them", () => {
    expect(availableWeightRanges([w("2024-03-01", 91)], now)).toEqual(["3Y", "All"]);
  });

  it("changes from the first weigh-in in range to the latest", () => {
    expect(weightRangeChange(weighInsInRange(list, "All", now))).toBeCloseTo(-6.8);
    expect(weightRangeChange([w("2026-12-14", 84.2)])).toBeNull();
  });

  it("draws the 7-day average once it has 3 mornings", () => {
    const line = weightAverageLine(list, new Date("2026-12-10T00:00:00"), now);
    expect(line.at(-1)?.average).toBe(84.4);
    expect(line[0].day.getDate()).toBe(14);
  });

  it("steps weekly when asked and still ends on the last day", () => {
    const line = weightAverageLine(list, new Date("2026-11-01T00:00:00"), now, true);
    expect(line.at(-1)?.day.getDate()).toBe(16);
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `cd mobile && npx jest src/measure/__tests__/chart.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 3: Implement** `chart.ts`:

```ts
import { addDays, differenceInCalendarDays, startOfDay, subMonths } from "date-fns";
import { round1, weightTrend } from "./rules";

export const WEIGHT_RANGES = ["1M", "3M", "6M", "1Y", "3Y", "All"] as const;
export type WeightRange = (typeof WEIGHT_RANGES)[number];
const MONTHS: Record<Exclude<WeightRange, "All">, number> = { "1M": 1, "3M": 3, "6M": 6, "1Y": 12, "3Y": 36 };

type Weigh = { at: string; kg: number };

/** Where a range begins, counting back from now; All has no start (spec 2.3) */
export const weightRangeStart = (range: WeightRange, now: Date) =>
  range === "All" ? null : subMonths(now, MONTHS[range]);

/** The weigh-ins inside the range, in the order given */
export const weighInsInRange = <T extends Weigh>(list: T[], range: WeightRange, now: Date) => {
  const start = weightRangeStart(range, now);
  return start ? list.filter(x => new Date(x.at) >= start) : list;
};

/** Ranges with at least one weigh-in; All always */
export const availableWeightRanges = (list: Weigh[], now: Date): WeightRange[] =>
  WEIGHT_RANGES.filter(r => r === "All" || weighInsInRange(list, r, now).length > 0);

/** Latest minus the first in range, oldest-first input; null under two weigh-ins */
export const weightRangeChange = (oldestFirst: Weigh[]) =>
  oldestFirst.length < 2 ? null : round1(oldestFirst.at(-1)!.kg - oldestFirst[0].kg);

/**
 * The 7-day average per day from `from` to `to`, days without one left out. `weekly` (3Y and All,
 * spec 2.3) steps a week at a time so a long range stays cheap; `to` itself is always included,
 * so the line ends today.
 */
export const weightAverageLine = (list: Weigh[], from: Date, to: Date, weekly = false) => {
  const start = startOfDay(from);
  const days = differenceInCalendarDays(to, start);
  const step = weekly ? 7 : 1;
  const out: { day: Date; average: number }[] = [];
  const add = (day: Date) => {
    const average = weightTrend(list, day).average;
    if (average != null) out.push({ day, average });
  };
  for (let i = 0; i < days; i += step) add(addDays(start, i));
  add(startOfDay(to));
  return out;
};

/** 3Y and All draw a weekly line */
export const isWeeklyRange = (range: WeightRange) => range === "3Y" || range === "All";
```

- [ ] **Step 4: Run it to see it pass** — same command → PASS. If the `weightAverageLine` expectations miss by a day, check `weightTrend`'s window (`rules.ts:75-81`: the 7 days ending the given day) and fix the test's expected day, not the window.

- [ ] **Step 5: Remembered range** — append to `settings/chartRange.ts`:

```ts
const WEIGHT_KEY = "progress.weightRange";

/** The weight chart's last picked range; All until one is picked */
export const getWeightRange = (): WeightRange => {
  try {
    const saved = Storage.getItemSync(WEIGHT_KEY);
    return WEIGHT_RANGES.find(r => r === saved) ?? "All";
  } catch {
    return "All";
  }
};

export const setWeightRange = (range: WeightRange) => {
  try {
    Storage.setItemSync(WEIGHT_KEY, range);
  } catch {
    // Not saved: the chart opens on All next time
  }
};
```

with `import { WEIGHT_RANGES, type WeightRange } from "../measure/chart";`.

- [ ] **Step 6: Commit** — `feat(measure): Add weight chart ranges` (Changelog: Feature)

---

### Task 7: Weight chart and the weight screen

**Files:**
- Create: `mobile/src/components/measure/WeightChart.tsx`
- Modify: `mobile/app/measurements.tsx:56-183, 211-229`

- [ ] **Step 1: The chart component.** It draws the latest number with the range change, the range row, the plot and the hold readout. Reuse `dateTicks`, `gridLines`, `nearestIndex` from `src/workout/progress/chart.ts`; follow `ProgressChart.tsx` for the gesture (`Gesture.Pan().activateAfterLongPress(200).runOnJS(true)`, `Haptics.selectionAsync()` on each new point).

```tsx
import { format } from "date-fns";
import * as Haptics from "expo-haptics";
import React, { useMemo, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Svg, { Circle, Line, Polyline, Text as SvgText } from "react-native-svg";
import type { SelectWeighIn } from "../../db/types";
import {
  availableWeightRanges,
  isWeeklyRange,
  WEIGHT_RANGES,
  weightAverageLine,
  weightRangeChange,
  weightRangeStart,
  weighInsInRange,
  type WeightRange,
} from "../../measure/chart";
import { changeColor, signed } from "../../measure/display";
import { isAfternoon } from "../../measure/rules";
import { getWeightRange, setWeightRange } from "../../settings/chartRange";
import { dateTicks, gridLines, nearestIndex } from "../../workout/progress/chart";
import { P } from "../P";

const BLUE = "#0A84FF";
const H = 170;
const TOP = 10;
const BOTTOM = 20;
const GUTTER = 30;
const SIDE = 6;

/** The weight screen's top (spec 1.3): latest weight, change over the range, range row, chart */
export const WeightChart = ({ weighIns, now, width }: { weighIns: SelectWeighIn[]; now: Date; width: number }) => {
  const oldestFirst = useMemo(() => [...weighIns].reverse(), [weighIns]);
  const ranges = useMemo(() => availableWeightRanges(oldestFirst, now), [oldestFirst, now]);
  const [picked, setPicked] = useState<WeightRange>(getWeightRange);
  const range = ranges.includes(picked) ? picked : "All";
  const points = useMemo(() => weighInsInRange(oldestFirst, range, now), [oldestFirst, range, now]);
  const start = weightRangeStart(range, now) ?? (points[0] ? new Date(points[0].at) : now);
  const line = useMemo(
    () => weightAverageLine(oldestFirst, start, now, isWeeklyRange(range)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [oldestFirst, start.getTime(), now, range]
  );
  const [held, setHeld] = useState<number | null>(null);

  const latest = weighIns[0];
  const change = weightRangeChange(points);
  const t0 = start.getTime();
  const t1 = now.getTime();
  const values = [...points.map(p => p.kg), ...line.map(p => p.average)];
  const lo = Math.min(...values) - 0.5;
  const hi = Math.max(...values) + 0.5;
  const x = (t: number) => (t1 === t0 ? width / 2 : GUTTER + SIDE + ((t - t0) / (t1 - t0)) * (width - GUTTER - SIDE * 2));
  const y = (v: number) => TOP + ((hi - v) / (hi - lo)) * (H - BOTTOM - TOP);
  const xs = points.map(p => x(Date.parse(p.at)));

  const xsRef = useRef(xs);
  xsRef.current = xs;
  const heldRef = useRef<number | null>(null);
  const gesture = useMemo(() => {
    const snap = (fx: number) => {
      const k = nearestIndex(xsRef.current, fx);
      if (k < 0 || k === heldRef.current) return;
      heldRef.current = k;
      setHeld(k);
      Haptics.selectionAsync().catch(() => {});
    };
    return Gesture.Pan()
      .activateAfterLongPress(200)
      .runOnJS(true)
      .onStart(e => snap(e.x))
      .onUpdate(e => snap(e.x))
      .onFinalize(() => {
        heldRef.current = null;
        setHeld(null);
      });
  }, []);

  if (!latest) return <P className="px-1 text-[15px] text-[#a1a1a6]">No weigh-ins yet</P>;
  const h = held != null ? points[held] : null;

  return (
    <View>
      <View className="flex-row items-baseline gap-1.5 px-1">
        <P className="text-[34px]" fontFamily="Rubik-SemiBold">
          {(h ?? latest).kg.toFixed(1)}
        </P>
        <P className="text-[15px] text-[#a1a1a6]">kg</P>
        {h ? (
          <P className="text-[14px] ml-1.5 text-[#a1a1a6]">
            {`${format(new Date(h.at), "EEE d MMM yyyy · HH:mm")}${isAfternoon(h.at) ? " · afternoon" : ""}`}
          </P>
        ) : (
          change != null && (
            <P className="text-[14px] ml-1.5" fontFamily="Rubik-Medium" style={{ color: changeColor(change) }}>
              {`${signed(change)} kg since ${format(new Date(points[0].at), isWeeklyRange(range) ? "MMM yyyy" : "d MMM")}`}
            </P>
          )
        )}
      </View>
      <View className="flex-row gap-1 h-7 my-2">
        {WEIGHT_RANGES.map(r => {
          const enabled = ranges.includes(r);
          const on = r === range;
          return (
            <Pressable
              key={r}
              accessibilityRole="button"
              accessibilityState={{ selected: on, disabled: !enabled }}
              disabled={!enabled}
              onPress={() => {
                setPicked(r);
                setWeightRange(r);
              }}
              className="flex-1 items-center justify-center rounded-lg"
              style={{ backgroundColor: on ? "#3a3a39" : "#222221", opacity: enabled ? 1 : 0.35 }}
            >
              <P className="text-[13px]" fontFamily="Rubik-Medium" style={{ color: on ? "#FFFFFF" : "#a1a1a6" }}>
                {r}
              </P>
            </Pressable>
          );
        })}
      </View>
      {width > 0 && (
        <GestureDetector gesture={gesture}>
          <View>
            <Svg width={width} height={H}>
              {gridLines(lo, hi, false).map(v => (
                <React.Fragment key={v}>
                  <Line x1={GUTTER} x2={width} y1={y(v)} y2={y(v)} stroke="#2c2c2b" />
                  <SvgText x={0} y={y(v) + 4} fill="#6b6b6e" fontSize={10}>
                    {v}
                  </SvgText>
                </React.Fragment>
              ))}
              {points.map((p, i) => (
                <Circle key={p.id} cx={xs[i]} cy={y(p.kg)} r={i === held ? 4 : 1.8} fill={BLUE} opacity={i === held ? 1 : 0.35} />
              ))}
              {line.length > 1 && (
                <Polyline
                  points={line.map(p => `${x(p.day.getTime())},${y(p.average)}`).join(" ")}
                  fill="none"
                  stroke={BLUE}
                  strokeWidth={2.2}
                  strokeLinejoin="round"
                />
              )}
              {line.length > 0 && <Circle cx={x(line.at(-1)!.day.getTime())} cy={y(line.at(-1)!.average)} r={3.5} fill={BLUE} />}
              {(t1 > t0 ? dateTicks(t0, t1) : []).map(t => (
                <SvgText key={t.t} x={Math.min(x(t.t), width - 40)} y={H - 4} fill="#6b6b6e" fontSize={10}>
                  {t.label}
                </SvgText>
              ))}
            </Svg>
          </View>
        </GestureDetector>
      )}
      <P className="text-[12px] text-[#8e8e93] px-1 mt-1">● weigh-in   ━ 7-day average · hold to read a day</P>
    </View>
  );
};
```

- [ ] **Step 2: The overview** — in `app/measurements.tsx`:
  - Remove the `weightWaist` line and the whole "Bodyweight" `Pressable` (`:68-107`), and the now-unused imports (`historyChanges`, `weightAndWaist`, `weightTrend`). Add imports: `WeightChart` from `../src/components/measure/WeightChart`, `WeighInSheet` is already imported, `measureDue` from `../src/measure/rules`, `dueLabel` and `lastMeasured` from `../src/measure/display`.
  - Add `const [width, setWidth] = useState(0);` and `const [editing, setEditing] = useState<SelectWeighIn | null>(null);` to `Overview`, and as the first child of its `ScrollView`:

```tsx
      <View onLayout={e => setWidth(e.nativeEvent.layout.width)}>
        <WeightChart weighIns={weighIns} now={now} width={width} />
      </View>
```

  - Rename the "Spots" label to "Measurements" with a link on the right:

```tsx
<Label
  left="Measurements"
  right={
    <Pressable accessibilityRole="link" hitSlop={8} onPress={() => router.push("/measure")} className="active:opacity-60">
      <P className="text-[13px]" style={{ color: "#0A84FF" }} fontFamily="Rubik-Medium">
        Measure
      </P>
    </Pressable>
  }
/>
```

  - Under the site rows (inside the same card, after the `rows.map`), the due / last line moved from the old `MeasureCard` (`lastCalm = sessions.find(s => !s.pumped)`, `due = !!lastCalm && measureDue(sessions, now)`; `dueLabel` in blue opening `/measure`, else `lastMeasured(sessions[0].at)` in `#8e8e93`, `mt-3 text-[13px]`). Show the Measurements section when `rows.length > 0 || sessions.length > 0`; with no rows the card holds only "Measure every few weeks to see change" (`text-[14px] text-[#a1a1a6]`).
  - After Sessions, the Weigh-ins section:

```tsx
      {weighIns.length > 0 && (
        <View>
          <Label left="Weigh-ins" />
          <View className="rounded-[18px] bg-[#222221] p-3">
            {weighIns.slice(0, 5).map((w, i) => (
              <Pressable
                key={w.id}
                accessibilityRole="button"
                accessibilityLabel={`${w.kg.toFixed(1)} kg, edit`}
                onPress={() => setEditing(w)}
                className={`flex-row items-center gap-2 active:opacity-60 ${rowBorder(i)}`}
              >
                <View className="flex-1 flex-row flex-wrap items-center gap-2">
                  <P className="text-[15px]">{format(new Date(w.at), "EEE d MMM · HH:mm")}</P>
                  {isAfternoon(w.at) && <Tag label="afternoon" />}
                </View>
                <P className="text-[15px]" fontFamily="Rubik-SemiBold" style={{ fontVariant: ["tabular-nums"] }}>
                  {`${w.kg.toFixed(1)} kg`}
                </P>
              </Pressable>
            ))}
            <Pressable
              accessibilityRole="link"
              onPress={() => router.push({ pathname: "/measurements", params: { view: "weight" } })}
              className="flex-row items-center mt-3 pt-3 border-t border-[#2c2c2b] active:opacity-60"
            >
              <P className="flex-1 text-[15px]" style={{ color: "#0A84FF" }}>
                {`All ${weighIns.length} weigh-ins`}
              </P>
              <Chevron />
            </Pressable>
          </View>
        </View>
      )}
```

  - At the end of `Overview`'s fragment (wrap the `ScrollView` in `<>…</>`), the edit sheet: `{editing && <WeighInSheet id={editing.id} initialKg={editing.kg} at={editing.at} onClose={() => setEditing(null)} />}`.
  - In `MeasurementsScreen`, the overview's title becomes "Bodyweight": `const title = siteKey ? siteOf(siteKey).label : "Bodyweight";`.

- [ ] **Step 3: Type-check** — `cd mobile && npx tsc --noEmit` → no errors.

- [ ] **Step 4: Commit** — `feat(measure): Chart bodyweight over time` (Changelog: Feature)

---

### Task 8: One Watch out card

**Files:**
- Modify: `mobile/src/components/progress/BodyCard.tsx`
- Modify: `mobile/src/components/guardrails/WatchOutCard.tsx`

- [ ] **Step 1: Rows only** — in `BodyCard.tsx`, replace the exported `BodyCard` with `BodySpotRows`, which renders the same `Pressable` rows without the `Label` and card wrapper, and takes `first: boolean` to know whether its first row needs the divider:

```tsx
/** Spots felt in the last 8 weeks as Watch out rows (spec 1.5) */
export const BodySpotRows = ({
  rows,
  now,
  onOpen,
  divideFirst,
}: {
  rows: BodyRow[];
  now: Date;
  onOpen: (key: string) => void;
  /** Rows sit under warnings, so the first one needs a divider too */
  divideFirst: boolean;
}) => (
  <>
    {bodySpots(rows, now).map((s, i) => (
      <Pressable
        key={s.key}
        accessibilityRole="button"
        accessibilityLabel={`${s.label}${s.ongoing ? ", still there" : ""}`}
        onPress={() => onOpen(s.key)}
        className={`flex-row items-center gap-2.5 active:opacity-60 ${i > 0 || divideFirst ? "mt-3 pt-3 border-t border-[#2c2c2b]" : ""}`}
      >
        {/* same children as the old BodyCard row: label, "still there", MiniChart, Chevron */}
      </Pressable>
    ))}
  </>
);
```

Move the old row's children in unchanged. Remove the `Label` import if unused.

- [ ] **Step 2: Merge** — `WatchOutCard` takes `body?: { rows: BodyRow[]; now: Date; onOpen: (key: string) => void }`:

```tsx
  const watched = all.filter(w => !w.startOnly);
  const spots = body ? bodySpots(body.rows, body.now) : [];
  const count = watched.length + spots.length;
  if (!count) return null;
```

The label becomes `Watch out · ${count}`, and after the warnings' `map`, inside the card:

```tsx
        {body && spots.length > 0 && (
          <BodySpotRows rows={body.rows} now={body.now} onOpen={body.onOpen} divideFirst={watched.length > 0} />
        )}
```

- [ ] **Step 3: Type-check** — `npx tsc --noEmit` will now fail in `progress.tsx` on the old `BodyCard` import. Fix it there with the smallest change (pass `body` to `WatchOutCard`, drop `bodyCard`); Task 13 finalises the file.

- [ ] **Step 4: Commit** — `feat(progress): Merge body spots into Watch out` (Changelog: Feature)

---

### Task 9: Push / pull inside the week card

**Files:**
- Modify: `mobile/src/components/progress/BalanceBar.tsx`
- Modify: `mobile/src/components/progress/WeekVolumeCard.tsx`

- [ ] **Step 1: Bare bar** — `BalanceBar` drops its own card and label and reads as the week card's last part:

```tsx
/** The shown week's push sets against pull sets, as the week card's last part */
export const BalanceBar = ({ push, pull }: { push: number; pull: number }) => {
  const total = push + pull;
  const pushPct = total ? Math.round((push / total) * 100) : 0;
  return (
    <View className="mt-3 pt-3 border-t border-[#3a3a39]">
      {total ? (
        <>
          <View className="flex-row justify-between">
            <P className="text-[13px]" style={{ color: "#FF9F0A" }}>{`Push ${pushPct}% · ${push}`}</P>
            <P className="text-[13px]" style={{ color: "#64D2FF" }}>{`${pull} · Pull ${100 - pushPct}%`}</P>
          </View>
          <View className="flex-row h-2.5 rounded-full overflow-hidden mt-1.5">
            <View style={{ flex: push, backgroundColor: "#FF9F0A" }} />
            <View style={{ flex: pull, backgroundColor: "#64D2FF" }} />
          </View>
        </>
      ) : (
        <P className="text-[13px] text-[#a1a1a6]">No push or pull sets that week</P>
      )}
    </View>
  );
};
```

- [ ] **Step 2: Into the card** — in `WeekVolumeCard`, take `push` and `pull` from the call that is already there: `const { rows, push, pull } = weeklyVolume(sets, exercises, shown, credits);` and render `{rows.length > 0 && <BalanceBar push={push} pull={pull} />}` as the card's last child (an empty week already says "No sets that week").

- [ ] **Step 2b: Test push / pull for a past week** — in `mobile/src/workout/progress/__tests__/weeklyVolume.test.ts`, using that file's existing set and exercise helpers, add a case with one push set two weeks ago and one pull set this week: `weeklyVolume(sets, exercises, <a date two weeks ago>, [])` returns `push: 1, pull: 0`, and with today's date `push: 0, pull: 1`. Run `cd mobile && npx jest src/workout/progress/__tests__/weeklyVolume.test.ts` → PASS.

- [ ] **Step 3: Type-check**, then remove the separate `<BalanceBar …/>` from `progress.tsx` so it isn't shown twice.

- [ ] **Step 4: Commit** — `feat(progress): Show push and pull in the week card` (Changelog: Feature)

---

### Task 10: Add a result from the exercise page

**Files:**
- Modify: `mobile/src/components/progress/LogResultSheet.tsx:106-125`
- Modify: `mobile/app/progress/[exerciseId].tsx`

- [ ] **Step 1: Preselected exercise** — `LogResultSheet` takes `exerciseId?: string`. Change the exercises load to:

```tsx
    loadExercises().then(all => {
      const usable = all.filter(e => e.kind === "reps" || e.kind === "time");
      setExercises(usable);
      const given = exerciseId ? usable.find(e => e.id === exerciseId) : undefined;
      if (given) {
        setExercise(given);
        setText(String(startFor(given.kind)));
      }
    });
```

`setExercise` and `setText` are declared further down; move the `useEffect` below their `useState` lines so it reads them after they exist (hooks order stays fixed either way).

- [ ] **Step 2: The button** — in `[exerciseId].tsx`, add `const [logging, setLogging] = useState(false);`. Right after the chart card's closing `</View>`:

```tsx
        {(exercise.kind === "reps" || exercise.kind === "time") && (
          <View>
            <Pressable
              accessibilityRole="button"
              onPress={() => setLogging(true)}
              className="flex-row items-center justify-center gap-2 rounded-2xl py-3.5 bg-[#2c2c2b] active:opacity-60"
              style={{ borderWidth: 1, borderStyle: "dashed", borderColor: "#6b6b6e" }}
            >
              <Icon name="add" size={18} color="#0A84FF" />
              <P className="text-[15px]" fontFamily="Rubik-SemiBold">
                Add a result from outside a workout
              </P>
            </Pressable>
            <P className="text-[12.5px] text-[#8e8e93] mt-1.5 px-1">
              A max test at the park counts for PRs and shows as a purple flag
            </P>
          </View>
        )}
```

and at the screen's end, next to the other sheets:

```tsx
      {logging && (
        <LogResultSheet
          exerciseId={exerciseId}
          onClose={() => setLogging(false)}
          onSaved={() => {
            setLogging(false);
            reload();
          }}
        />
      )}
```

Import `Icon` and `LogResultSheet` if not imported.

- [ ] **Step 3: Type-check** — no errors.

- [ ] **Step 4: Commit** — `feat(progress): Add results from the exercise page` (Changelog: Feature)

---

### Task 11: Training by year screen

**Files:**
- Create: `mobile/app/progress/year.tsx`
- Modify: `mobile/src/components/progress/StreakCard.tsx`

- [ ] **Step 1: The screen**

```tsx
import { useLocalSearchParams } from "expo-router";
import React, { useMemo, useRef } from "react";
import { ScrollView, type ScrollViewInstance } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { TrainingDaysCard, type HeatFocus } from "../../src/components/progress/TrainingDaysCard";
import { ScreenHeader } from "../../src/components/ui/ScreenHeader";
import { useProgress } from "../../src/hooks/useProgress";

/** Training by year (spec 1.6); `from` / `to` (ISO) outline a run, e.g. the record streak */
export default function YearScreen() {
  const { from, to } = useLocalSearchParams<{ from?: string; to?: string }>();
  const { data } = useProgress();
  const scroll = useRef<ScrollViewInstance>(null);
  // Built once on mount: the card ignores a focus older than 1.5 s (TrainingDaysCard.tsx:194)
  const focus = useMemo<HeatFocus | null>(
    () => (from && to ? { from: new Date(from), to: new Date(to), at: Date.now() } : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data != null]
  );
  const now = useMemo(() => new Date(), []);
  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <ScreenHeader title="Training by year" />
      <ScrollView ref={scroll} contentContainerClassName="px-4 pb-10">
        {data && (
          <TrainingDaysCard
            focus={focus}
            sets={data.sets}
            workoutStarts={data.workoutStarts}
            illness={data.illness}
            now={now}
            onReveal={y => scroll.current?.scrollTo({ y: y - 8, animated: true })}
          />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
```

Check `ScreenHeader`'s props in `src/components/ui/ScreenHeader.tsx` and match how `app/progress/latest.tsx` uses it.

- [ ] **Step 2: Register and type the route** — in `mobile/app/_layout.tsx`, next to `<Stack.Screen name="progress/latest" … />` (around `:218`), add `<Stack.Screen name="progress/year" options={{ headerShown: false }} />`; without it the root Stack draws a native header above `ScreenHeader`. Then `cd mobile && CI=1 npx expo start`, wait for "Waiting on", stop it.

- [ ] **Step 3: Streak card row** — `StreakCard` gets `onYear?: () => void`. As its last child:

```tsx
      {onYear && (
        <Pressable
          accessibilityRole="button"
          onPress={onYear}
          className="flex-row items-center mt-3 pt-3 border-t border-[#3a3a39] active:opacity-60"
        >
          <P className="flex-1 text-[15px]">Training by year</P>
          <Chevron />
        </Pressable>
      )}
```

(import `Chevron` from `./parts`).

- [ ] **Step 4: Type-check** — no errors.

- [ ] **Step 5: Commit** — `feat(progress): Move training by year to its own screen` (Changelog: Feature)

---

### Task 12: New PR card and main-lift records

**Files:**
- Create: `mobile/src/components/progress/NewPrCard.tsx`
- Modify: `mobile/src/components/progress/RecordCards.tsx`

- [ ] **Step 1: The card**

```tsx
import { LinearGradient } from "expo-linear-gradient";
import React from "react";
import { Pressable, View } from "react-native";
import { bestText, eventValue, when } from "../../workout/progress/format";
import type { ProgressEvent } from "../../workout/progress/records";
import type { ProgressExercise } from "../../workout/progress/types";
import { P } from "../P";
import { Icon } from "../ui/Icon";

const YELLOW = "#FFD60A";
const MAX = 3;

/** "was +22.5 kg · 3 weeks ago" from the event's previous best (spec 2.4) */
const wasText = (e: ProgressEvent, names: Map<string, string>, now: Date) => {
  if (!e.prev) return null;
  // NO BAND: "was Red + Green" — the date of the old band says little
  if (e.type === "no_band") return `was ${bestText("band", e.prev.best, names)}`;
  return `was ${bestText(e.kind!, e.prev.best, names)} · ${when(e.prev.at, now)}`;
};

/** The New PR card at the top of the tab (spec 1.4) */
export const NewPrCard = ({
  events,
  exercises,
  bandNames,
  now,
  onOpen,
  onMore,
  onClose,
}: {
  events: ProgressEvent[];
  exercises: Map<string, ProgressExercise>;
  bandNames: Map<string, string>;
  now: Date;
  onOpen: (exerciseId: string) => void;
  onMore: () => void;
  onClose: () => void;
}) => {
  const known = events.filter(e => exercises.has(e.exerciseId));
  const shown = known.slice(0, MAX);
  if (!shown.length) return null;
  const more = known.length - shown.length;
  return (
    <LinearGradient
      colors={["#3a3000", "#222221"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 0.8, y: 0.8 }}
      style={{ borderRadius: 18, padding: 14, borderWidth: 1, borderColor: "#FFD60A55" }}
    >
      <View className="flex-row items-center justify-between">
        <P className="text-[13px]" style={{ color: YELLOW, letterSpacing: 0.8 }} fontFamily="Rubik-SemiBold">
          🏆 NEW PR
        </P>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" hitSlop={10} onPress={onClose}>
          <Icon name="close" size={18} color="#8e8e93" />
        </Pressable>
      </View>
      {shown.map((e, i) => {
        const was = wasText(e, bandNames, now);
        return (
          <Pressable
            key={e.exerciseId}
            accessibilityRole="button"
            onPress={() => onOpen(e.exerciseId)}
            className={`active:opacity-60 ${i > 0 ? "mt-3 pt-3 border-t border-[#FFD60A33]" : "mt-1.5"}`}
          >
            <P className="text-[17px]" fontFamily="Rubik-SemiBold">
              {exercises.get(e.exerciseId)!.name}
            </P>
            <P className="text-[30px]" style={{ color: YELLOW }} fontFamily="Rubik-Bold">
              {eventValue(e, bandNames)}
            </P>
            {was && <P className="text-[13px] text-[#a1a1a6]">{was}</P>}
          </Pressable>
        );
      })}
      {more > 0 && (
        <Pressable accessibilityRole="link" onPress={onMore} className="mt-3 active:opacity-60">
          <P className="text-[13px]" style={{ color: "#0A84FF" }} fontFamily="Rubik-Medium">
            {`+${more} more`}
          </P>
        </Pressable>
      )}
    </LinearGradient>
  );
};
```

Before using `expo-linear-gradient`, check `mobile/package.json`. If it isn't installed, use a plain `View` with `backgroundColor: "#2a2510"` instead of adding a dependency.

- [ ] **Step 2: Records** — `RecordCards` takes `main: Set<string>`, `highlight: string | null` (a workout id) and `onSeeAll: () => void`:
  - Filter before the per-exercise dedupe: `if (!main.has(e.exerciseId)) return false;`.
  - Wrap the output in a `View` with `<Label left="Records · main lifts" right={<Pressable …><P style={{ color: "#0A84FF" }}>See all ›</P></Pressable>} />` (same link look as the old Latest label).
  - With no main-lift cards, still render the label if `events.length > 0`, so See all is reachable; render nothing at all when `events` is empty.
  - A card whose `e.workoutId === highlight` gets `style={{ borderWidth: 1.5, borderColor: "#FFD60A" }}`.

- [ ] **Step 3: Keep tsc green** — in `progress.tsx`'s existing `records` memo, pass `main={mainLifts(data.sets)}`, `highlight={null}` and `onSeeAll={() => router.push("/progress/latest")}` for now (Task 13 wires the real highlight). Import `mainLifts` from `../../src/workout/progress/mainLifts`; `router` is already imported. Run `npx tsc --noEmit` → no errors.

- [ ] **Step 4: Commit** — `feat(progress): Celebrate a new main-lift PR` (Changelog: Feature)

---

### Task 13: Reassemble the Progress tab

**Files:**
- Modify: `mobile/app/(tabs)/progress.tsx`
- Modify: `mobile/src/components/progress/LatestFeed.tsx` (only if an export becomes unused)

- [ ] **Step 1: Rewrite the screen** to spec 1.1's order. Key points:
  - Header: the "Progress" title only. Remove `RealButton`, `LogResultSheet`, `logging`, `reload`.
  - `const newPr = useNewPrContext();` and `useFocusEffect(useCallback(() => newPr?.markSeen(), [newPr?.markSeen]))`.
  - `const main = useMemo(() => (data ? mainLifts(data.sets) : new Set<string>()), [data]);`
  - Order inside the `ScrollView` (`gap-3`):
    1. `newPr?.card && <NewPrCard events={newPr.card.events} exercises={data.exercises} bandNames={data.bandNames} now={now} onOpen={open} onMore={() => router.push("/progress/latest")} onClose={() => newPr.dismiss(newPr.card!.workoutId)} />`
    2. `<BodyweightRow />`
    3. `<WatchOutCard watched={…} onOpen={…} body={body ? { rows: body.rows, now: body.now, onOpen: key => router.push({ pathname: "/progress/body/[spot]", params: { spot: key } }) } : undefined} />`
    4. `<RecordCards events={data.events} exercises={data.exercises} bandNames={data.bandNames} main={main} highlight={newPr?.card?.workoutId ?? null} onOpen={open} onSeeAll={() => router.push("/progress/latest")} />` — if it stays inside the `records` `useMemo`, its deps become `[data, main, newPr?.card?.workoutId]`, or the outline outlives ✕.
    5. `<StreakCard … onRecordPress={(from, to) => router.push({ pathname: "/progress/year", params: { from: from.toISOString(), to: to.toISOString() } })} onYear={() => router.push("/progress/year")} />`
    6. `<WeekVolumeCard … />` (push / pull inside)
    7. `<ProgressTabCard />`
    8. `<ExerciseList … />` with the existing `listY` scroll behaviour.
  - Remove `LatestFeed`, `TrainingDaysCard`, `BalanceBar`, `heatFocus`, `daysY` and their imports. Keep the `ready` / `BelowPlaceholder` trick for the cards below the first screen (streak onward), and update `PLACEHOLDER_HEIGHTS` to the new heights: streak ~230, week ~380, achievements ~70, list 600. Measure on the phone in Task 14 and adjust.
  - The no-sets state: `<BodyweightRow />`, the "Log a workout to see your progress here" line, and the Watch out card with `body`.

- [ ] **Step 2: Clean up** — `grep -rn "LatestFeed\|BalanceBar\|BodyCard\b\|MeasureCard" mobile/src mobile/app`. Only `latest.tsx` should still use `LatestRow` / `Timeline`. Delete the `LatestFeed` component export if nothing uses it now (keep `LatestRow` and `Timeline`).

- [ ] **Step 3: Type-check and all tests**

Run: `cd mobile && npx tsc --noEmit && npx jest`
Expected: no errors, every suite passes.

- [ ] **Step 4: Commit** — `feat(progress): Regroup the Progress tab` (Changelog: Feature)

---

### Task 14: Verify on the phone, then one review

- [ ] **Step 1: Phone** — check over adb with impulse.dev in front (not the preview build). If needed, copy the dev db with its `-wal` / `-shm` files. Check:
  - Tab order and spacing.
  - Bodyweight row: graph opens the weight screen; + opens the sheet; Measure body opens the measure flow.
  - Weight screen: every range, greyed ranges, hold readout, Measurements link, Weigh-ins rows edit, "All N weigh-ins".
  - Log a set heavier than a main lift's best in a short workout and finish it. The yellow dot should be on Progress from the Calendar tab. Opening the tab clears the dot and shows the card with "was …". ✕ hides it.
  - Records shows only main lifts, and See all lists everything.
  - Streak → "Training by year" and the record tap outlines the run.
  - Week card: paging back moves the push / pull numbers.
  - Exercise page: add a result with the exercise already picked; it shows as a purple flag.
  - Adjust `PLACEHOLDER_HEIGHTS` from what you see.
- [ ] **Step 2: Review** — run one review over all commits of this plan against the spec (`/code-review` since the commit before Task 1). Fix what it finds, re-run `npx tsc --noEmit && npx jest`, and commit the fixes.
