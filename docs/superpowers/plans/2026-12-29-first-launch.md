# First Launch Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers-extended-cc:subagent-driven-development (if subagents available) or superpowers-extended-cc:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A one-time first-launch flow (welcome, level, where you train, goal, notifications), an empty week card in
place of "Pull is behind" until the first finished workout, suggestions ranked by the user's level, and the
notification prompt moved off app launch, as `docs/superpowers/specs/2026-12-28-first-launch-design.md` (roadmap 9,
piece ①) describes.

**Architecture:** Two pure modules carry the rules and the tests: `src/workout/levelRank.ts` (distance of a library
tag from the user's level, used by `suggestExercises` and `nextWorkout`) and `src/onboarding/flow.ts` (the flow's
steps, answers and what each tap saves). Two kv-store modules hold the answers (`src/settings/profile.ts`) and the
done flag (`src/settings/onboarding.ts`). The tabs layout redirects to `app/onboarding.tsx` until the flag is set;
`RootLayout` sets it silently for installs that already have workouts. The nudge hook gains `empty` and `first`, which
feed a new `EmptyWeekCard` on the calendar.

**Tech Stack:** Expo / React Native, expo-router (typed routes), TypeScript, NativeWind, drizzle on expo-sqlite,
expo-sqlite/kv-store, Reanimated, Jest (`npx jest`).

**Conventions (read once):**
- Run everything from `mobile/`. Tests: `npx jest <path>`. Types: `npx tsc --noEmit -p .` (no output = pass).
- Commits: "Commit with the `commit` skill" and the message given. Format `type(scope): Capitalised subject`, a body,
  last line `Changelog: Feature|Fix|Refactor|Chore`. Never a Co-authored-by line.
- Test files that touch dates set `process.env.TZ = "Europe/Tallinn";` on line 1, then import from `@jest/globals`.
- Comments say why, in the house style: short, plain sentences.
- This piece is built before pieces ②, ④ and ③ (the sibling specs `2026-12-28-goal-draft-design.md`,
  `2026-12-28-first-workout-guide-design.md`, `2026-12-28-feature-hints-design.md`). Nothing here depends on them.
  "Build my own" only opens the Workouts tab; ④'s guide comes later.
- Branch `fix/persona-bugs` (not merged) adds an `events` argument to `isFreeDay` inside `loadNextNudge`
  (`src/db/nextWorkout.ts`). If it lands first, keep its `events` line when Task 5 edits that function.

---

## Spec deviations

1. **No component tests for the onboarding screens.** The repo has no React renderer for Jest (`mobile/package.json`
   has neither `@testing-library/react-native` nor `react-test-renderer`, and no `*.test.tsx` exists). The screens'
   logic (Balanced and the other goals clearing each other, Skip saving nothing, Back, Gym moving on at once) goes
   into the pure `src/onboarding/flow.ts`, which returns what each tap saves, and is tested there
   (`src/onboarding/__tests__/flow.test.ts`). The screens themselves are checked on the emulator.
2. **Weigh-in line on the Notifications screen.** The weigh-in days fix is commit `f6a9c049` on branch
   `fix/persona-bugs` (`weighInDays` in `notificationSettings.ts`, default Monday). Merge that branch before this
   plan. The line reads "A weigh-in reminder on Mondays (change the days in Settings)". If the branch hasn't merged
   when Task 10 runs, stop and ask.
3. **`NextWorkoutCard` gets no empty-history guard.** The Progress tab already renders its "Log a workout" view
   instead of the card whenever `data.sets.length === 0` (`app/(tabs)/progress.tsx:264`), and `data.sets` is
   `cachedProgressSets()` (`src/hooks/useProgress.ts:64`). The card only gains the level.
4. **The empty week needs its own flag.** "Hidden while a workout is in progress" and "hidden when a session is planned
   this week" are not facts about the suggestion, so `useNextNudge` gains `empty: boolean` next to `first`. It comes
   from a new `loadWeekEmpty(now)` and a pure `isEmptyWeek` in `src/workout/progress/nextWorkout.ts`. The
   in-progress check reads the `kind: "active"` entries `loadPlannedSessions` already returns
   (`src/db/plannedSessions.ts:79-137`), so one cached source covers both rules.
5. **Fresh-install DB tests go in a new file**, `src/db/__tests__/firstWorkoutDb.test.ts`, not
   `nextWorkoutDb.test.ts`. That file's `startNextWorkout` test leaves an active workout and a "Pull" routine with
   rows in the shared in-memory DB, and `markDataChanged` is mocked there, so the history caches never refresh
   within the file. A fresh install needs a fresh DB.
6. **`levelDistance(level, tag, loadStyle)`** takes the load style as a third argument, which the weighted-exercise
   rule needs. `exerciseLevelDistance(level, exercise)` reads the tag through `libraryInfo` for callers.
7. **`useStartNextWorkout(onFail)`** takes the caller's "Couldn't start" toast as a callback. The calendar has no
   toast today (`app/(tabs)/index.tsx`), so it gets its own `WorkoutToast`. Progress keeps its own toast.
8. **Goal order** follows `GOALS` (`src/workout/progress/patternModes.ts:44-66`): Balanced, Handstand push-up, Front
   lever, Pull-up strength, Legs / running. The spec lists them in a different order but names `GOALS` as the source.
9. Small path fixes: the nudge hook is `src/hooks/useNextNudge.tsx` (not `.ts`). The start callback is
   `progress.tsx:136-157` (with its `useEvent` and ref). The finished-only filter is `progressHistory.ts:57`.

---

## File structure

| File | Responsibility |
|---|---|
| `mobile/src/workout/levelRank.ts` (create) | `Level`, `LEVELS`, `levelDistance`, `exerciseLevelDistance` |
| `mobile/src/workout/__tests__/levelRank.test.ts` (create) | Bands, null tags, weighted at 0, no level |
| `mobile/src/settings/profile.ts` (create) | `profile.level` / `profile.place`: parse, get, set, hooks, labels, Settings text |
| `mobile/src/settings/__tests__/profile.test.ts` (create) | Parsing and round trips |
| `mobile/src/settings/onboarding.ts` (create) | `onboarding.done`: `isOnboardingDone`, `markOnboardingDone` |
| `mobile/src/settings/__tests__/onboarding.test.ts` (create) | The flag |
| `mobile/src/workout/exerciseSuggestions.ts` (modify) | `suggestExercises` takes a level |
| `mobile/src/components/exercises/ExercisePicker.tsx` (modify) | Passes the level |
| `mobile/src/workout/progress/nextWorkout.ts` (modify) | `level` input; `isEmptyWeek` |
| `mobile/src/components/progress/NextWorkoutCard.tsx` (modify) | Passes the level |
| `mobile/src/db/nextWorkout.ts` (modify) | `loadNextNudge` null with nothing finished + level; `loadFirstWorkout`; `loadWeekEmpty` |
| `mobile/src/db/__tests__/firstWorkoutDb.test.ts` (create) | Fresh install: no nudge, Pull suggestion, empty week |
| `mobile/src/notifications/nextWorkoutNudge.ts` (modify) | Passes the level |
| `mobile/src/hooks/useNextNudge.tsx` (modify) | Level; `empty` and `first` |
| `mobile/src/hooks/useStartNextWorkout.ts` (create) | The shared start callback |
| `mobile/app/(tabs)/progress.tsx` (modify) | Uses the hook |
| `mobile/src/components/calendar/EmptyWeekCard.tsx` (create) | The card |
| `mobile/app/(tabs)/index.tsx` (modify) | Places the card, its toast |
| `mobile/src/notifications/dailyDigest.ts` (modify) | `setupNotifications` stops asking; `askNotifications` |
| `mobile/src/notifications/rescheduleReminders.ts` (create) | The launch reschedule list |
| `mobile/src/notifications/__tests__/notificationPermission.test.ts` (create) | Ask vs set up |
| `mobile/app/_layout.tsx` (modify) | Uses both; existing installs skip the flow; `onboarding` screen |
| `mobile/app/settings.tsx` (modify) | `askNotifications`; level and place rows and sheets |
| `mobile/src/onboarding/flow.ts` (create) | Steps, answers, what each tap saves |
| `mobile/src/onboarding/__tests__/flow.test.ts` (create) | The flow's rules |
| `mobile/src/components/onboarding/LevelOptions.tsx` (create) | Three level rows (flow and Settings) |
| `mobile/src/components/onboarding/PlaceFields.tsx` (create) | Gym / Home / Both chips and gear chips (flow and Settings) |
| `mobile/src/components/onboarding/PlaceSheet.tsx` (create) | Settings' place sheet |
| `mobile/src/components/onboarding/GoalOptions.tsx` (create) | The goal rows |
| `mobile/app/onboarding.tsx` (create) | The flow screen |
| `mobile/app/(tabs)/_layout.tsx` (modify) | Redirect while the flow isn't done |

---

### Task 1: Level distance

**Files:**
- Create: `mobile/src/workout/levelRank.ts`
- Test: `mobile/src/workout/__tests__/levelRank.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "@jest/globals";
import { exerciseLevelDistance, levelDistance } from "../levelRank";

const TAGS = ["beginner", "intermediate", "advanced", "expert", "elite"] as const;
const distances = (level: Parameters<typeof levelDistance>[0]) =>
  TAGS.map(t => levelDistance(level, t, "bodyweight"));

// A library id (Pistol squat, tagged advanced) and an id the library doesn't have (the user's own)
const PISTOL = "d6d4e589-9336-41b7-824f-019bc6b389e3";
const OWN = "my-own-exercise";

describe("levelDistance", () => {
  it("is 0 inside each level's band and counts the steps outside it", () => {
    expect(distances("new")).toEqual([0, 0, 1, 2, 3]);
    expect(distances("some")).toEqual([1, 0, 0, 1, 2]);
    expect(distances("advanced")).toEqual([2, 1, 0, 0, 0]);
  });

  it("is 0 with no level set", () => {
    expect(distances(null)).toEqual([0, 0, 0, 0, 0]);
    expect(distances(undefined)).toEqual([0, 0, 0, 0, 0]);
  });

  it("is 0 for an untagged exercise", () => {
    expect(levelDistance("advanced", null, "bodyweight")).toBe(0);
  });

  it("is 0 for a weighted exercise, whose kg makes it harder", () => {
    expect(levelDistance("advanced", "beginner", "external")).toBe(0);
    expect(levelDistance("new", "advanced", "external")).toBe(0);
  });
});

describe("exerciseLevelDistance", () => {
  it("reads the tag from the library", () => {
    expect(exerciseLevelDistance("new", { id: PISTOL, loadStyle: "bodyweight" })).toBe(1);
    expect(exerciseLevelDistance("advanced", { id: PISTOL, loadStyle: "bodyweight" })).toBe(0);
  });

  it("is 0 for the user's own exercise, which has no tag", () => {
    expect(exerciseLevelDistance("advanced", { id: OWN, loadStyle: "bodyweight" })).toBe(0);
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `npx jest src/workout/__tests__/levelRank.test.ts`
Expected: FAIL, `Cannot find module '../levelRank'`.

- [ ] **Step 3: Implement** `mobile/src/workout/levelRank.ts`

```ts
import { libraryInfo, type LibraryInfo } from "../db/seed/library";

/** How much the user has trained, from the first-launch steps or Settings */
export type Level = "new" | "some" | "advanced";
export const LEVELS: Level[] = ["new", "some", "advanced"];

type Tag = NonNullable<LibraryInfo["level"]>;
const RANK: Record<Tag, number> = { beginner: 0, intermediate: 1, advanced: 2, expert: 3, elite: 4 };
/** The tags that fit each level. The library's tags are rough (Push-up is intermediate), so the bands overlap */
const BAND: Record<Level, [number, number]> = { new: [0, 1], some: [1, 2], advanced: [2, 4] };

/**
 * How far an exercise's library tag is from the user's level: 0 inside the level's band, else the
 * steps outside it. It only reorders suggestions, never hides one. No level, no tag (the user's own
 * exercises) and a weighted exercise count as 0: a weighted lift's tag says how hard the movement is
 * to learn, while the kg is what makes it harder.
 */
export const levelDistance = (
  level: Level | null | undefined,
  tag: LibraryInfo["level"],
  loadStyle: string
) => {
  if (!level || !tag || loadStyle === "external") return 0;
  const r = RANK[tag];
  const [lo, hi] = BAND[level];
  return r < lo ? lo - r : r > hi ? r - hi : 0;
};

/** levelDistance with the exercise's tag read from the library. */
export const exerciseLevelDistance = (
  level: Level | null | undefined,
  e: { id: string; loadStyle: string }
) => levelDistance(level, libraryInfo(e.id)?.level ?? null, e.loadStyle);
```

- [ ] **Step 4: Run it to see it pass**

Run: `npx jest src/workout/__tests__/levelRank.test.ts`
Expected: PASS, 6 tests.

- [ ] **Step 5: Commit** with the `commit` skill:
  `feat(progress): Add level distance for suggestions`
  Body: "The library's level tags, compared with the user's level, give a distance that only reorders suggestions. Weighted exercises and untagged ones count as 0." Last line `Changelog: Feature`.

---

### Task 2: Profile and onboarding stores

**Files:**
- Create: `mobile/src/settings/profile.ts`, `mobile/src/settings/onboarding.ts`
- Test: `mobile/src/settings/__tests__/profile.test.ts`, `mobile/src/settings/__tests__/onboarding.test.ts`

- [ ] **Step 1: Write the failing tests**

`profile.test.ts`:

```ts
import { describe, expect, it, jest } from "@jest/globals";

jest.mock("expo-sqlite/kv-store", () => require("../../test/kvStoreMock"));

import { Storage } from "../../test/kvStoreMock";
import {
  getLevel,
  getPlace,
  levelText,
  parseLevel,
  parsePlace,
  placeText,
  setLevel,
  setPlace,
} from "../profile";

const place = (v: unknown) => parsePlace(JSON.stringify(v));

describe("parseLevel", () => {
  it("reads the three levels", () => {
    expect(parseLevel("new")).toBe("new");
    expect(parseLevel("some")).toBe("some");
    expect(parseLevel("advanced")).toBe("advanced");
  });
  it("is unset when missing or broken", () => {
    expect(parseLevel(null)).toBeNull();
    expect(parseLevel("pro")).toBeNull();
    expect(parseLevel("")).toBeNull();
  });
});

describe("parsePlace", () => {
  it("is unset when missing, unreadable or an unknown place", () => {
    expect(parsePlace(null)).toBeNull();
    expect(parsePlace("{nope")).toBeNull();
    expect(parsePlace("42")).toBeNull();
    expect(place({ place: "cave", gear: [] })).toBeNull();
  });
  it("keeps no gear for the gym", () => {
    expect(place({ place: "gym", gear: ["bar"] })).toEqual({ place: "gym", gear: [] });
  });
  it("keeps known gear once each, in the chips' order", () => {
    expect(place({ place: "home", gear: ["rings", "bar", "laser", "bar"] })).toEqual({
      place: "home",
      gear: ["bar", "rings"],
    });
    expect(place({ place: "both" })).toEqual({ place: "both", gear: [] });
  });
});

describe("get and set", () => {
  it("round-trips the level and the place", () => {
    setLevel("some");
    expect(getLevel()).toBe("some");
    setPlace({ place: "home", gear: ["dips", "bar"] });
    expect(getPlace()).toEqual({ place: "home", gear: ["bar", "dips"] });
  });
  it("reads a broken saved value as unset", () => {
    Storage.setItemSync("profile.level", "pro");
    Storage.setItemSync("profile.place", "{nope");
    expect(getLevel()).toBeNull();
    expect(getPlace()).toBeNull();
  });
});

describe("Settings text", () => {
  it("names the level, or says it isn't set", () => {
    expect(levelText("new")).toBe("New to this");
    expect(levelText(null)).toBe("Not set");
  });
  it("names the place and the home gear", () => {
    expect(placeText(null)).toBe("Not set");
    expect(placeText({ place: "gym", gear: [] })).toBe("Gym");
    expect(placeText({ place: "home", gear: ["bar", "rings"] })).toBe("Home · Pull-up bar, Rings");
    expect(placeText({ place: "both", gear: [] })).toBe("Gym and home");
  });
});
```

`onboarding.test.ts`:

```ts
import { describe, expect, it, jest } from "@jest/globals";

jest.mock("expo-sqlite/kv-store", () => require("../../test/kvStoreMock"));

import { isOnboardingDone, markOnboardingDone } from "../onboarding";

describe("onboarding flag", () => {
  it("is not done on a fresh install, and done once marked", () => {
    expect(isOnboardingDone()).toBe(false);
    markOnboardingDone();
    expect(isOnboardingDone()).toBe(true);
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `npx jest src/settings/__tests__/profile.test.ts src/settings/__tests__/onboarding.test.ts`
Expected: FAIL, `Cannot find module '../profile'` and `'../onboarding'`.

- [ ] **Step 3: Implement** `mobile/src/settings/profile.ts`

```ts
import { useSyncExternalStore } from "react";
import { Storage } from "expo-sqlite/kv-store";
import { LEVELS, type Level } from "../workout/levelRank";

export { LEVELS } from "../workout/levelRank";
export type { Level } from "../workout/levelRank";

export type PlaceKind = "gym" | "home" | "both";
export type Gear = "bar" | "rings" | "dips" | "parallettes" | "bands" | "weights";
/** Where the user trains, from the first-launch steps or Settings. Saved only: nothing filters by it yet */
export type Place = { place: PlaceKind; gear: Gear[] };

export const LEVEL_LABEL: Record<Level, string> = {
  new: "New to this",
  some: "Some experience",
  advanced: "Advanced",
};
export const LEVEL_HINT: Record<Level, string> = {
  new: "Under 6 months, or starting again",
  some: "Training steadily for 6 months or more",
  advanced: "Years in, working toward specific goals",
};
/** The choice chips' words */
export const PLACE_LABEL: Record<PlaceKind, string> = { gym: "Gym", home: "Home", both: "Both" };
export const GEAR_LABEL: Record<Gear, string> = {
  bar: "Pull-up bar",
  rings: "Rings",
  dips: "Dip bars",
  parallettes: "Parallettes",
  bands: "Bands",
  weights: "Weights",
};
const PLACES = Object.keys(PLACE_LABEL) as PlaceKind[];
const GEAR = Object.keys(GEAR_LABEL) as Gear[];

const LEVEL_KEY = "profile.level";
const PLACE_KEY = "profile.place";

/** A saved level; anything else (missing, broken) is unset */
export const parseLevel = (raw: string | null): Level | null =>
  LEVELS.includes(raw as Level) ? (raw as Level) : null;

/** The gear in the chips' order, each once, unknown ones dropped */
export const inGearOrder = (gear: readonly unknown[]): Gear[] => GEAR.filter(g => gear.includes(g));

/** A saved place; anything unreadable is unset. The gym keeps no gear list */
export const parsePlace = (raw: string | null): Place | null => {
  if (raw == null) return null;
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof v !== "object" || v == null) return null;
  const { place, gear } = v as Record<string, unknown>;
  if (!PLACES.includes(place as PlaceKind)) return null;
  return {
    place: place as PlaceKind,
    gear: place === "gym" || !Array.isArray(gear) ? [] : inGearOrder(gear),
  };
};

/** Settings' subtitle for the level */
export const levelText = (l: Level | null) => (l ? LEVEL_LABEL[l] : "Not set");

/** Settings' subtitle for the place: "Gym", "Home · Pull-up bar, Rings" or "Not set" */
export const placeText = (p: Place | null) => {
  if (!p) return "Not set";
  const where = p.place === "both" ? "Gym and home" : PLACE_LABEL[p.place];
  return p.gear.length ? `${where} · ${p.gear.map(g => GEAR_LABEL[g]).join(", ")}` : where;
};

const read = <T>(key: string, parse: (raw: string | null) => T, fallback: T) => {
  try {
    return parse(Storage.getItemSync(key));
  } catch {
    return fallback;
  }
};

export const getLevel = () => read(LEVEL_KEY, parseLevel, null);
export const getPlace = () => read(PLACE_KEY, parsePlace, null);

// Settings and the suggestions redraw when either changes
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
// undefined until first read; null is a real "not set"
let level: Level | null | undefined;
let place: Place | null | undefined;

const write = (key: string, value: string) => {
  try {
    Storage.setItemSync(key, value);
  } catch {
    // Not saved: the next launch reads the old value
  }
  listeners.forEach(l => l());
};

export const setLevel = (l: Level) => {
  level = l;
  write(LEVEL_KEY, l);
};

export const setPlace = (p: Place) => {
  place = { place: p.place, gear: p.place === "gym" ? [] : inGearOrder(p.gear) };
  write(PLACE_KEY, JSON.stringify(place));
};

/** The level, redrawing the caller when it changes. The same value until then, as useSyncExternalStore needs */
export const useLevel = () =>
  useSyncExternalStore(subscribe, () => (level === undefined ? (level = getLevel()) : level));

/** The place, redrawing the caller when it changes */
export const usePlace = () =>
  useSyncExternalStore(subscribe, () => (place === undefined ? (place = getPlace()) : place));
```

- [ ] **Step 4: Implement** `mobile/src/settings/onboarding.ts`

```ts
import { Storage } from "expo-sqlite/kv-store";

const KEY = "onboarding.done";

/**
 * Whether the first-launch steps are behind the user. A store that can't be read counts as done,
 * so nobody gets stuck in the flow.
 */
export const isOnboardingDone = () => {
  try {
    return Storage.getItemSync(KEY) === "1";
  } catch {
    return true;
  }
};

/** Leaving the flow's last screen, either way, or an install that already has workouts */
export const markOnboardingDone = () => {
  try {
    Storage.setItemSync(KEY, "1");
  } catch {
    // Not saved: the flow shows once more next launch
  }
};
```

- [ ] **Step 5: Run the tests**

Run: `npx jest src/settings`
Expected: PASS, all suites.

- [ ] **Step 6: Commit** with the `commit` skill:
  `feat(settings): Store training level and place`
  Body: "Adds profile.level and profile.place with parsing, hooks and the Settings wording, and the onboarding.done flag the first-launch flow will set." Last line `Changelog: Feature`.

---

### Task 3: Level in the picker's suggestions

**Files:**
- Modify: `mobile/src/workout/exerciseSuggestions.ts:28-63`
- Modify: `mobile/src/components/exercises/ExercisePicker.tsx:44,663-668`
- Test: `mobile/src/workout/__tests__/exerciseSuggestions.test.ts`

- [ ] **Step 1: Write the failing test** (append to `exerciseSuggestions.test.ts`; its `ex`, `PULL_UP` and `library`
  stay as they are)

```ts
// Library ids with their tags: Pistol squat advanced (seed 66), Bodyweight Squat beginner (157),
// Explosive pull-up advanced (2); Pull-up is intermediate (0)
const PISTOL = "d6d4e589-9336-41b7-824f-019bc6b389e3";
const BW_SQUAT = "76a059ae-1d97-5568-8a4f-3a8bd55d9833";
const EXPLOSIVE = "53367f45-dbb7-40a7-b5df-ef20e956c27c";

describe("suggestExercises with a level", () => {
  const legs = [ex(BW_SQUAT, "Bodyweight Squat", "legs"), ex(PISTOL, "Pistol squat", "legs")];
  const pulls = [
    ex(PULL_UP, "Pull-up", "vertical_pull"),
    ex(EXPLOSIVE, "Explosive pull-up", "vertical_pull"),
  ];
  const names = (list: SelectExercise[]) => list.map(e => e.name);

  it("puts the easier exercise first for someone new", () => {
    expect(names(suggestExercises("Legs", legs, []))).toEqual(["Pistol squat", "Bodyweight Squat"]);
    expect(names(suggestExercises("Legs", legs, [], 32, "new"))).toEqual([
      "Bodyweight Squat",
      "Pistol squat",
    ]);
  });

  it("puts the harder exercise first for someone advanced", () => {
    expect(names(suggestExercises("Pull", pulls, []))).toEqual(["Pull-up", "Explosive pull-up"]);
    expect(names(suggestExercises("Pull", pulls, [], 32, "advanced"))).toEqual([
      "Explosive pull-up",
      "Pull-up",
    ]);
  });

  it("never removes an exercise", () => {
    const all = suggestExercises("Pull", library, [], 10);
    for (const level of ["new", "some", "advanced"] as const) {
      expect(suggestExercises("Pull", library, [], 10, level)).toHaveLength(all.length);
    }
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `npx jest src/workout/__tests__/exerciseSuggestions.test.ts -t "with a level"`
Expected: FAIL, the "new" and "advanced" orders equal the default order.

- [ ] **Step 3: Implement** in `exerciseSuggestions.ts`: add `import { exerciseLevelDistance, type Level } from "./levelRank";`
  under the existing imports, then change the doc comment, signature and queue sort of `suggestExercises`:

```ts
/**
 * Up to `max` exercises for the preset, skipping ones already in it and archived ones.
 * A preset named Warm-up gets the library's warm-up exercises, in seed order.
 * Patterns take turns, so "Upper body" gets both pulls and pushes rather than only pulls.
 * The app's own exercises come first in their seed order; the user's own follow by name.
 * With a level, the exercises nearer it come first in each pattern (levelRank); none is dropped.
 */
export const suggestExercises = (
  presetTitle: string,
  exercises: SelectExercise[],
  addedIds: string[],
  max = 32,
  level: Level | null = null
): SelectExercise[] => {
```

  and inside it (the warm-up branch stays as it is):

```ts
  const queues = patterns.map(p =>
    exercises
      .filter(e => e.pattern === p && !e.archived && !added.has(e.id))
      .sort(
        (a, b) =>
          exerciseLevelDistance(level, a) - exerciseLevelDistance(level, b) ||
          rank(a) - rank(b) ||
          a.name.localeCompare(b.name)
      )
  );
```

- [ ] **Step 4: Pass the level from the picker.** In `ExercisePicker.tsx` add
  `import { useLevel } from "../../settings/profile";` next to the `exerciseSuggestions` import (line 44). Inside
  `ExerciseList` (starts line 467), just above `const suggestions = useMemo(`, add `const level = useLevel();`, and
  change the memo to:

```tsx
  const suggestions = useMemo(() => {
    if (trimmed || filterCount > 0) return [];
    const hidden = hiddenKey ? hiddenKey.split(",") : [];
    if (suggested) return suggested.items.filter(e => !hidden.includes(e.id));
    return suggestFor ? suggestExercises(suggestFor, exercises, hidden, undefined, level) : [];
  }, [suggestFor, suggested, trimmed, filterCount, exercises, hiddenKey, level]);
```

- [ ] **Step 5: Run the tests and typecheck**

Run: `npx jest src/workout/__tests__/exerciseSuggestions.test.ts` → PASS.
Run: `npx tsc --noEmit -p .` → no output.

- [ ] **Step 6: Commit** with the `commit` skill:
  `feat(exercises): Rank picker suggestions by level`
  Body: "Suggested for X puts exercises nearer the user's level first inside each pattern. Warm-up suggestions and the set of exercises stay the same." Last line `Changelog: Feature`.

---

### Task 4: Level in the next workout, and the empty week rule

**Files:**
- Modify: `mobile/src/workout/progress/nextWorkout.ts:1-11,76-96,215-231` and append `isEmptyWeek`
- Modify: `mobile/src/components/progress/NextWorkoutCard.tsx:5,53-69`
- Test: `mobile/src/workout/progress/__tests__/nextWorkout.test.ts`

- [ ] **Step 1: Write the failing tests** (append to `nextWorkout.test.ts`; add `isEmptyWeek` to the `../nextWorkout`
  import)

```ts
describe("nextWorkout with a level", () => {
  // Library ids, so their tags are read: Pistol squat is advanced, the diagonal bound beginner
  const PISTOL = "d6d4e589-9336-41b7-824f-019bc6b389e3";
  const BOUND = "379f1246-850f-57a8-8618-4c6e6913f72e";
  const input = {
    ...base,
    exercises: new Map<string, ProgressExercise>([
      ...exercises,
      [PISTOL, ex(PISTOL, "legs")],
      [BOUND, ex(BOUND, "legs")],
    ]),
    seedOrder: new Map([
      [PISTOL, 0],
      [BOUND, 1],
    ]),
  };
  const ids = (w: NextWorkout | null) => w?.exercises.map(e => e.id);

  it("puts exercises nearer the level first among ones never done", () => {
    const s = full(["legs"]);
    expect(ids(nextWorkout({ ...input, sets: s }))).toEqual([PISTOL, BOUND]);
    expect(ids(nextWorkout({ ...input, sets: s, level: "new" }))).toEqual([BOUND, PISTOL]);
    expect(ids(nextWorkout({ ...input, sets: s, level: "advanced" }))).toEqual([PISTOL, BOUND]);
  });

  it("keeps an exercise done recently in its place", () => {
    // Done 10 days ago: outside the 7-day count, but still the latest done
    const s = full(["legs"]).concat(sets(PISTOL, "2026-12-14T10:00:00Z", 2));
    expect(ids(nextWorkout({ ...input, sets: s, level: "new" }))).toEqual([PISTOL, BOUND]);
  });
});

describe("isEmptyWeek", () => {
  // now is Thursday 24 Dec; the week ends Monday 28 Dec
  it("is empty with nothing finished and nothing planned", () => {
    expect(isEmptyWeek({ sets: [], planned: [], now })).toBe(true);
  });

  it("isn't once anything is finished", () => {
    expect(isEmptyWeek({ sets: [set("pullup", "2026-12-20T10:00:00Z")], planned: [], now })).toBe(false);
  });

  it("isn't with a session planned from today to the week's end", () => {
    expect(isEmptyWeek({ sets: [], planned: [event("2026-12-26T10:00:00Z", [])], now })).toBe(false);
  });

  it("is with only past, skipped or next week's sessions", () => {
    const planned = [
      event("2026-12-23T10:00:00Z", []),
      event("2026-12-26T10:00:00Z", [], true),
      event("2026-12-29T10:00:00Z", []),
    ];
    expect(isEmptyWeek({ sets: [], planned, now })).toBe(true);
  });

  it("isn't while a workout is in progress", () => {
    const active: PlannedSession = { kind: "active", start: "2026-12-20T10:00:00Z", rows: [] };
    expect(isEmptyWeek({ sets: [], planned: [active], now })).toBe(false);
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `npx jest src/workout/progress/__tests__/nextWorkout.test.ts -t "level|isEmptyWeek"`
Expected: FAIL, the "new" order is `[PISTOL, BOUND]`, and `isEmptyWeek is not a function`.

- [ ] **Step 3: Implement the level** in `nextWorkout.ts`. Change the first import to
  `import { addWeeks, format, startOfDay, startOfWeek } from "date-fns";` and add
  `import { exerciseLevelDistance, type Level } from "../levelRank";` after the `../guardrails/volume` import.
  Add one sentence to the `nextWorkout` doc comment, after "then the library's easiest.":
  "Among those never done, the ones nearer the user's `level` come first (levelRank)." Add the input:

```ts
  picked,
  level,
}: {
  // …existing fields…
  picked?: number | null;
  /** The user's level: reorders exercises never done, never hides one */
  level?: Level | null;
}): NextWorkout | null => {
```

  and replace the pool's sort (lines 215-231):

```ts
  // Each pattern's exercises: the latest done first, then nearest the level, then the library's
  // order, none the routine has. Done ones keep their place: the level only orders the new ones
  const rank = (e: ProgressExercise) => lastDone.get(e.id) ?? "";
  const pool = (pattern: string) =>
    [...exercises.values()]
      .filter(
        e =>
          !e.archived &&
          e.pattern === pattern &&
          !isWarmup(e.id) &&
          !inRoutine.has(e.id) &&
          (lastDone.has(e.id) || seedOrder.has(e.id))
      )
      .sort(
        (a, b) =>
          rank(b).localeCompare(rank(a)) ||
          exerciseLevelDistance(level, a) - exerciseLevelDistance(level, b) ||
          (seedOrder.get(a.id) ?? Infinity) - (seedOrder.get(b.id) ?? Infinity)
      );
```

- [ ] **Step 4: Implement `isEmptyWeek`** (append after `isFreeDay`)

```ts
/**
 * The calendar's empty week card: nothing finished yet (`sets` holds finished workouts only), no
 * workout in progress, and no session planned from today to the week's end, so "empty" is never wrong.
 */
export const isEmptyWeek = ({
  sets,
  planned,
  now,
}: {
  sets: ProgressSet[];
  planned: PlannedSession[];
  now: Date;
}) => {
  if (sets.length) return false;
  const from = startOfDay(now).getTime();
  const end = addWeeks(startOfWeek(now, { weekStartsOn: 1 }), 1).getTime();
  return !planned.some(p => {
    if (p.kind === "active") return true;
    const t = Date.parse(p.start);
    return !p.skipped && t >= from && t < end;
  });
};
```

- [ ] **Step 5: Pass the level from the Progress card.** In `NextWorkoutCard.tsx` add
  `import { useLevel } from "../../settings/profile";` after the `trainingGoal` import, then:

```tsx
  const goal = useTrainingGoal();
  const modes = useMemo(() => modesOf(goal), [goal]);
  const level = useLevel();
  const w = useMemo(
    () =>
      nextWorkout({
        sets,
        exercises,
        routines,
        seedOrder: SEED_ORDER,
        now,
        modes,
        credits,
        planned,
        picked,
        level,
      }),
    [sets, exercises, routines, now, modes, credits, planned, picked, level]
  );
```

- [ ] **Step 6: Run the tests and typecheck**

Run: `npx jest src/workout/progress/__tests__/nextWorkout.test.ts` → PASS (all, the old ones too).
Run: `npx tsc --noEmit -p .` → no output.

- [ ] **Step 7: Commit** with the `commit` skill:
  `feat(progress): Rank next workout exercises by level`
  Body: "Exercises never done are ordered by the user's level between most recently done and seed order, so the ones already trained keep their place. Adds isEmptyWeek for the calendar's empty week card." Last line `Changelog: Feature`.

---

### Task 5: Loaders: no nudge before the first finished workout, the first workout, the empty week

**Files:**
- Modify: `mobile/src/db/nextWorkout.ts:1-22,69-111`
- Modify: `mobile/src/notifications/nextWorkoutNudge.ts:5,30-37`
- Modify: `mobile/src/hooks/useNextNudge.tsx:7,38-43`
- Test: `mobile/src/db/__tests__/firstWorkoutDb.test.ts` (create; see Spec deviation 5)

- [ ] **Step 1: Write the failing test**

```ts
process.env.TZ = "Europe/Tallinn";

import { beforeAll, describe, expect, it, jest } from "@jest/globals";
import { db } from "../../../app/_layout";
import { REST_COLOR, REST_TITLE } from "../../utils/presets";
import { loadFirstWorkout, loadNextNudge, loadWeekEmpty } from "../nextWorkout";
import { presetsTable } from "../schema";
import { seedExercises } from "../seed/seedExercises";

// The app's database, swapped for an in-memory one with every migration run
jest.mock("../../../app/_layout", () => ({ db: require("../testing/memoryDb").memoryDb() }));
jest.mock("../../sync/upload", () => ({ markDataChanged: () => {} }));
jest.mock("../../data/onDataChanged", () => ({ onDataChanged: () => {} }));
jest.mock("expo-crypto", () => ({ randomUUID: () => require("crypto").randomUUID() }));
jest.mock("expo-sqlite/kv-store", () => require("../../test/kvStoreMock"));

// A Tuesday
const now = new Date(2026, 11, 29, 12);

describe("a fresh install", () => {
  // The starter presets and the library, as RootLayout makes them; nothing logged or planned
  beforeAll(async () => {
    db.insert(presetsTable)
      .values([
        { id: 1, title: "Push", color: "#312E81", pinned: true, position: 1 },
        { id: 2, title: "Pull", color: "#BE6404", pinned: true, position: 2 },
        { id: 3, title: "Legs", color: "#1e3a8a", pinned: true, position: 3 },
        { id: 4, title: REST_TITLE, color: REST_COLOR, pinned: true, position: 4 },
      ])
      .run();
    await seedExercises();
  });

  it("has no next-workout nudge before anything is finished", async () => {
    expect(await loadNextNudge(now, {}, null)).toBeNull();
  });

  it("offers Pull, on the starter Pull preset, as the first workout", async () => {
    const w = await loadFirstWorkout(now, {}, null);
    expect(w?.family).toBe("pull");
    expect(w?.routine).toMatchObject({ id: 2, title: "Pull" });
    expect(w?.exercises.length).toBeGreaterThan(0);
  });

  it("calls the week empty", async () => {
    expect(await loadWeekEmpty(now)).toBe(true);
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `npx jest src/db/__tests__/firstWorkoutDb.test.ts`
Expected: FAIL: the nudge is a Pull workout, not null; `loadFirstWorkout is not a function`.

- [ ] **Step 3: Implement** in `src/db/nextWorkout.ts`. Imports: add `isEmptyWeek` to the
  `../workout/progress/nextWorkout` import, add `import type { Level } from "../workout/levelRank";`, and change
  `import type { ExerciseKind, LoadStyle } from "./types";` to
  `import type { ExerciseKind, LoadStyle, SelectExercise } from "./types";`. Then replace `loadNextNudge` (lines
  69-111) with:

```ts
const toExercises = (rows: SelectExercise[]) =>
  new Map<string, ProgressExercise>(
    rows.map(e => [
      e.id,
      {
        id: e.id,
        name: e.name,
        pattern: e.pattern,
        kind: e.kind as ExerciseKind,
        perSide: e.perSide,
        loadStyle: e.loadStyle as LoadStyle,
        image: e.image,
        archived: e.archived,
      },
    ])
  );

/**
 * The nudge for the calendar banner, the Progress tab dot and the notification: the next workout
 * on a free day at `now`, else null. Null too before the first finished workout: nothing can be
 * behind yet, and the calendar's empty week card speaks instead. Reads the Progress tab's cached history.
 */
export const loadNextNudge = async (
  now: Date,
  modes: PatternModes,
  level: Level | null
): Promise<NextWorkout | null> => {
  const [sets, rows, credits, away, routines, planned] = await Promise.all([
    cachedProgressSets(),
    cachedExercises(),
    cachedTimerCredits(),
    cachedPausedDays(),
    cachedSuggestionRoutines(),
    cachedPlannedSessions(),
  ]);
  if (!sets.length) return null;
  if (!isFreeDay({ planned, sets, away, now })) return null;
  return nextWorkout({
    sets,
    exercises: toExercises(rows),
    routines,
    seedOrder: SEED_ORDER,
    now,
    modes,
    credits,
    planned,
    level,
  });
};

/**
 * The empty week card's ready workout: the next workout on any day, while nothing is finished yet.
 * Null once something is. On a fresh install it is Pull, on the starter Pull preset (families order).
 */
export const loadFirstWorkout = async (
  now: Date,
  modes: PatternModes,
  level: Level | null
): Promise<NextWorkout | null> => {
  const [sets, rows, credits, routines, planned] = await Promise.all([
    cachedProgressSets(),
    cachedExercises(),
    cachedTimerCredits(),
    cachedSuggestionRoutines(),
    cachedPlannedSessions(),
  ]);
  if (sets.length) return null;
  return nextWorkout({
    sets,
    exercises: toExercises(rows),
    routines,
    seedOrder: SEED_ORDER,
    now,
    modes,
    credits,
    planned,
    level,
  });
};

/** Whether the calendar shows the empty week card (isEmptyWeek). */
export const loadWeekEmpty = async (now: Date) => {
  const [sets, planned] = await Promise.all([cachedProgressSets(), cachedPlannedSessions()]);
  return isEmptyWeek({ sets, planned, now });
};
```

- [ ] **Step 4: Pass the level from the two callers.**
  `nextWorkoutNudge.ts`: add `import { getLevel } from "../settings/profile";` after the `trainingGoal` import; after
  `const modes = modesOf(getTrainingGoal());` add `const level = getLevel();`; change the call to
  `const w = await loadNextNudge(date, modes, level);`.
  `useNextNudge.tsx`: add `import { useLevel } from "../settings/profile";` after the `trainingGoal` import, and:

```tsx
  const goal = useTrainingGoal();
  const level = useLevel();
  const load = useCallback(() => {
    loadNextNudge(new Date(), modesOf(goal), level)
      .then(setWorkout)
      .catch(() => {});
  }, [goal, level]);
```

- [ ] **Step 5: Run the tests and typecheck**

Run: `npx jest src/db/__tests__/firstWorkoutDb.test.ts src/db/__tests__/nextWorkoutDb.test.ts` → PASS.
Run: `npx tsc --noEmit -p .` → no output.

- [ ] **Step 6: Commit** with the `commit` skill:
  `feat(progress): Hold the nudge until a workout is finished`
  Body: "loadNextNudge returns null before the first finished workout, which hides the banner, the Progress dot and the next-workout notification. Adds loadFirstWorkout and loadWeekEmpty for the empty week card, and passes the level to the nudge." Last line `Changelog: Feature`.

---

### Task 6: The nudge hook's empty week, and a shared start

**Files:**
- Modify: `mobile/src/hooks/useNextNudge.tsx`
- Create: `mobile/src/hooks/useStartNextWorkout.ts`
- Modify: `mobile/app/(tabs)/progress.tsx:18,25-26,40,136-157`

- [ ] **Step 1: `useNextNudge.tsx`.** Change the loader import to
  `import { loadFirstWorkout, loadNextNudge, loadWeekEmpty } from "../db/nextWorkout";`, then replace the
  `NextNudge` type and the hook's opening, from its doc comment through the `load` callback (the
  `const [workout, setWorkout]` state goes; the `SEEN` helpers, the two effects, `markSeen` and the context stay):

```tsx
export type NextNudge = {
  /** The suggested next workout on a free day, else null */
  workout: NextWorkout | null;
  /** Nothing finished yet, nothing running and nothing planned this week: the calendar's empty week card */
  empty: boolean;
  /** The empty week card's ready workout; null once anything is finished */
  first: NextWorkout | null;
  /** The Progress tab's dot: a nudge the tab hasn't been opened on today */
  dot: boolean;
  /** The Progress tab gained focus: the dot clears until tomorrow */
  markSeen: () => void;
};

type Loaded = Pick<NextNudge, "workout" | "empty" | "first">;

/**
 * The next-workout nudge at the tab bar, so the calendar banner, the empty week card and the
 * Progress dot show from any tab. Reloads when the tabs regain focus, the app returns from the
 * background or the goal or level changes; the cached loaders make an unchanged reload free.
 */
export const useNextNudge = (): NextNudge => {
  const [loaded, setLoaded] = useState<Loaded>({ workout: null, empty: false, first: null });
  const [seen, setSeen] = useState(readSeen);
  const goal = useTrainingGoal();
  const level = useLevel();
  const load = useCallback(() => {
    const now = new Date();
    const modes = modesOf(goal);
    Promise.all([
      loadNextNudge(now, modes, level),
      loadWeekEmpty(now),
      loadFirstWorkout(now, modes, level),
    ])
      .then(([workout, empty, first]) => setLoaded({ workout, empty, first }))
      .catch(() => {});
  }, [goal, level]);
```

  and the return:

```tsx
  return useMemo(
    () => ({ ...loaded, dot: !!loaded.workout && seen !== today(), markSeen }),
    [loaded, seen, markSeen]
  );
```

- [ ] **Step 2: Create `src/hooks/useStartNextWorkout.ts`** (moved from `progress.tsx:136-157`)

```ts
import { router } from "expo-router";
import { useCallback, useRef } from "react";
import { ensureNoActiveWorkout } from "../components/workout/useStartWorkout";
import { startNextWorkout } from "../db/nextWorkout";
import type { NextWorkout } from "../workout/progress/nextWorkout";
import { useEvent } from "./EventContext";

/**
 * Start on a suggested workout (the Progress card, the calendar's empty week card): asks about a
 * workout already running, starts the routine with the suggestion's exercises and opens it.
 * `onFail` shows the caller's "Couldn't start" toast.
 */
export const useStartNextWorkout = (onFail: () => void) => {
  const { reloadEvents, reloadWorkoutStatus } = useEvent();
  // A second tap before the workout is made would start two
  const starting = useRef(false);
  // The latest callback, without rebuilding the start: memoised cards hold it
  const fail = useRef(onFail);
  fail.current = onFail;
  return useCallback(
    async (w: NextWorkout) => {
      if (!w.routine || starting.current) return;
      starting.current = true;
      try {
        if (!(await ensureNoActiveWorkout(reloadWorkoutStatus))) return;
        const id = await startNextWorkout(w.routine.id, w.exercises);
        reloadEvents();
        reloadWorkoutStatus();
        if (id) router.push(`/workout/${id}`);
        else fail.current();
      } catch {
        fail.current();
      } finally {
        starting.current = false;
      }
    },
    [reloadEvents, reloadWorkoutStatus]
  );
};
```

- [ ] **Step 3: Use it in `progress.tsx`.** Replace lines 136-157 (from `const { reloadEvents, reloadWorkoutStatus } = useEvent();`
  through the closing `);` of `startNext`) with:

```tsx
  const startNext = useStartNextWorkout(() =>
    setToast({ id: toastId.current++, title: "Couldn't start", detail: "Try again" })
  );
```

  Remove the now unused imports `ensureNoActiveWorkout` (line 18), `startNextWorkout` (line 25), `useEvent`
  (line 26) and `type NextWorkout` (line 40). Add
  `import { useStartNextWorkout } from "../../src/hooks/useStartNextWorkout";` after the `useProgress` import.
  `useRef` stays (the scroll and toast refs use it).

- [ ] **Step 4: Typecheck and run the suites near it**

Run: `npx tsc --noEmit -p .` → no output.
Run: `npx jest src/db src/workout/progress` → PASS.

- [ ] **Step 5: Commit** with the `commit` skill:
  `feat(progress): Share the next workout start`
  Body: "The start on the Progress card moves into useStartNextWorkout so the calendar's empty week card can use it too. The nudge hook now also loads whether the week is empty and the first workout to offer." Last line `Changelog: Feature`.

---

### Task 7: The empty week card on the calendar

**Files:**
- Create: `mobile/src/components/calendar/EmptyWeekCard.tsx`
- Modify: `mobile/app/(tabs)/index.tsx:11,25,166-169,212`

- [ ] **Step 1: Create the card**

```tsx
import { router } from "expo-router";
import React from "react";
import { View } from "react-native";
import Animated, { Easing, FadeIn } from "react-native-reanimated";
import { useNextNudgeContext } from "../../hooks/useNextNudge";
import { useStartNextWorkout } from "../../hooks/useStartNextWorkout";
import { FAMILY_LABEL } from "../../workout/progress/nextWorkout";
import { P } from "../P";
import { RealButton } from "../ui/RealButton";

/**
 * In place of the next-workout banner until the first finished workout: a ready workout to start,
 * or the Workouts tab to build one. Hidden while a workout runs or one is planned this week
 * (isEmptyWeek). Start shows only when the suggestion has a routine; it has none only when every
 * routine is archived.
 */
export const EmptyWeekCard = ({ onFail }: { onFail: () => void }) => {
  const nudge = useNextNudgeContext();
  const start = useStartNextWorkout(onFail);
  if (!nudge?.empty) return null;
  const w = nudge.first;
  return (
    <Animated.View
      entering={FadeIn.duration(250).easing(Easing.out(Easing.cubic))}
      className="mx-4 mb-2 rounded-xl bg-[#2c2c2b] px-3.5 py-3"
    >
      <P className="text-[12px] text-[#8e8e93] uppercase" style={{ letterSpacing: 0.8 }}>
        Your week is empty
      </P>
      <P className="text-[17px] mt-0.5" fontFamily="Rubik-SemiBold">
        Start with a ready workout
      </P>
      <View className="flex-row flex-wrap gap-2 mt-3">
        {w?.routine && (
          <RealButton
            title={`Start ${FAMILY_LABEL[w.family]}`}
            icon="play"
            size="pillSm"
            onPress={() => start(w)}
          />
        )}
        <RealButton
          variant="neutral"
          title="Build my own"
          size="pillSm"
          onPress={() => router.navigate("/(tabs)/presets")}
        />
      </View>
    </Animated.View>
  );
};
```

- [ ] **Step 2: Place it on the calendar.** In `index.tsx`: add
  `import { EmptyWeekCard } from "../../src/components/calendar/EmptyWeekCard";` after the `NextNudgeBanner` import,
  and `import { type Toast, WorkoutToast } from "../../src/components/workout/WorkoutToast";` after the
  `LightOfferOpener` import. In the component, after `const { setSelectedDate } = useSelect();`:

```tsx
  // "Couldn't start" from the empty week card
  const [toast, setToast] = useState<Toast | null>(null);
```

  Replace lines 166-169 with:

```tsx
          {/* The banner and the empty week card only fit the page that shows today; at most one shows */}
          {(view === "week"
            ? isSameWeek(currentWeek, new Date(), WEEK)
            : isSameMonth(currentMonth, new Date())) && (
            <>
              <EmptyWeekCard
                onFail={() =>
                  setToast({ id: Date.now(), title: "Couldn't start", detail: "Try again" })
                }
              />
              <NextNudgeBanner />
            </>
          )}
```

  and after `{pick && <EndPickBar pick={pick} onDone={() => endPick(true)} />}` add:

```tsx
          {toast && (
            <WorkoutToast
              key={toast.id}
              toast={toast}
              onDone={() => setToast(t => (t?.id === toast.id ? null : t))}
            />
          )}
```

- [ ] **Step 3: Typecheck**

Run: `npx tsc --noEmit -p .` → no output.

- [ ] **Step 4: Commit** with the `commit` skill:
  `feat(calendar): Show an empty week card`
  Body: "Until the first finished workout the calendar offers the first suggested workout and a way to build one, in place of a 'Pull is behind' that can't be true yet." Last line `Changelog: Feature`.

---

### Task 8: Ask for notifications only when the user says so

**Files:**
- Modify: `mobile/src/notifications/dailyDigest.ts:21-79`
- Create: `mobile/src/notifications/rescheduleReminders.ts`
- Modify: `mobile/app/_layout.tsx:28-44,182-207`
- Modify: `mobile/app/settings.tsx:22-26,112-148`
- Test: `mobile/src/notifications/__tests__/notificationPermission.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { beforeEach, describe, expect, it, jest } from "@jest/globals";

// dailyDigest's own imports, cut down to what setting up and asking touch
jest.mock("../../../app/_layout", () => ({ db: {} }));
jest.mock("expo-sqlite/kv-store", () => require("../../test/kvStoreMock"));
jest.mock("expo-notifications", () => ({
  AndroidImportance: { DEFAULT: 3, HIGH: 4 },
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(async () => {}),
  deleteNotificationChannelAsync: jest.fn(async () => {}),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
}));
jest.mock("../../workout/restTimerStore", () => ({
  OLD_REST_CHANNEL_IDS: [],
  REST_CHANNEL_ID: "rest",
  REST_NOTIFICATION_TYPE: "rest",
}));
jest.mock("../../workout/unfinishedReminder", () => ({ UNFINISHED_CHANNEL_ID: "unfinished" }));
jest.mock("../bodyLogNotifications", () => ({
  BODY_LOG_CHANNEL_ID: "body",
  setupBodyLogCategory: async () => {},
}));
jest.mock("../lightOfferNotifications", () => ({
  LIGHT_OFFER_CHANNEL_ID: "light",
  setupLightOfferCategory: async () => {},
}));

import * as Notifications from "expo-notifications";
import { askNotifications, setupNotifications } from "../dailyDigest";

const N = Notifications as unknown as Record<string, jest.Mock<(...a: unknown[]) => unknown>>;
const permission = (granted: boolean, canAskAgain = true) =>
  N.getPermissionsAsync.mockImplementation(async () => ({ granted, canAskAgain }));

beforeEach(() => jest.clearAllMocks());

describe("setupNotifications", () => {
  it("never brings up the prompt, and says whether it's allowed", async () => {
    permission(false);
    expect(await setupNotifications()).toBe(false);
    permission(true);
    expect(await setupNotifications()).toBe(true);
    expect(N.requestPermissionsAsync).not.toHaveBeenCalled();
  });
});

describe("askNotifications", () => {
  it("asks when it may, and returns the answer", async () => {
    permission(false);
    N.requestPermissionsAsync.mockImplementation(async () => ({ granted: true }));
    expect(await askNotifications()).toBe(true);
    expect(N.requestPermissionsAsync).toHaveBeenCalledTimes(1);
  });

  it("doesn't ask again once allowed, or once the system won't show the prompt", async () => {
    permission(true);
    expect(await askNotifications()).toBe(true);
    permission(false, false);
    expect(await askNotifications()).toBe(false);
    expect(N.requestPermissionsAsync).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `npx jest src/notifications/__tests__/notificationPermission.test.ts`
Expected: FAIL, `requestPermissionsAsync` was called by `setupNotifications`, and `askNotifications is not a function`.
(If the file fails to load on another native import of `dailyDigest.ts`, mock that module the same way.)

- [ ] **Step 3: Split asking from setting up** in `dailyDigest.ts`. Add a doc comment to `setupNotifications`, change
  the category comment, and replace the permission block at its end (lines 68-78):

```ts
/**
 * At launch: the notification handler, Android's channels and the reminders' buttons. It never asks
 * for permission (the first-launch Allow button and Settings do, with askNotifications); it returns
 * whether notifications are allowed.
 */
export const setupNotifications = async () => {
```

```ts
  // A failed category only loses the reminder's buttons
  await setupBodyLogCategory().catch(e => console.warn("Failed to set body log buttons", e));
  await setupLightOfferCategory().catch(e => console.warn("Failed to set light offer buttons", e));

  return (await Notifications.getPermissionsAsync()).granted;
};

/**
 * Brings up the system's permission prompt when it still can (Android shows it only once asked):
 * the first-launch Allow button and the Settings switches. True when notifications are allowed.
 */
export const askNotifications = async () => {
  const permissions = await Notifications.getPermissionsAsync();
  if (permissions.granted || !permissions.canAskAgain) return permissions.granted;
  return (await Notifications.requestPermissionsAsync()).granted;
};
```

- [ ] **Step 4: Create `src/notifications/rescheduleReminders.ts`** (the list from `RootLayoutNav`)

```ts
import { syncUnfinishedReminder } from "../workout/unfinishedReminder";
import { rescheduleBodyLogReminders } from "./bodyLogNotifications";
import { rescheduleDailyDigest } from "./dailyDigest";
import { rescheduleLightOffers } from "./lightOfferNotifications";
import { rescheduleNextWorkoutNudge } from "./nextWorkoutNudge";
import { rescheduleWeighInReminders } from "./weighInNotifications";

/**
 * Every scheduled reminder, redone from the data and settings as they are now: at launch, on return
 * to the app, and right after the first-launch Allow. Each one skips itself without permission.
 */
export const rescheduleReminders = () => {
  rescheduleDailyDigest();
  rescheduleBodyLogReminders();
  rescheduleLightOffers();
  rescheduleNextWorkoutNudge();
  rescheduleWeighInReminders();
  // Notifications may have just been allowed; retry a reminder that couldn't be set
  syncUnfinishedReminder();
};
```

- [ ] **Step 5: Use it in `_layout.tsx`.** Replace lines 28-44 (the notification, `uploadSnapshot` and
  `unfinishedReminder` imports) with:

```tsx
import { setupNotifications } from "../src/notifications/dailyDigest";
import { rescheduleReminders } from "../src/notifications/rescheduleReminders";
import { MEASURE_TYPE } from "../src/notifications/measureReminder";
import { watchWeighIns } from "../src/notifications/weighInNotifications";
import { WEIGH_IN_TYPE } from "../src/notifications/weighInReminder";
import { LightOfferNotificationOpener } from "../src/components/workout/LightOfferOpener";
import { uploadSnapshot } from "../src/sync/upload";
import {
  PAUSED_NOTIFICATION_TYPE,
  UNFINISHED_NOTIFICATION_TYPE,
} from "../src/workout/unfinishedReminder";
```

  and, in `RootLayoutNav`'s effect, the two reschedule lists:

```tsx
    (async () => {
      // Channels only: the permission is asked on the first-launch steps or a Settings switch
      await setupNotifications();
      rescheduleReminders();
      uploadSnapshot();
    })();

    const subscription = AppState.addEventListener("change", state => {
      if (state === "active") {
        // Notifications may have been allowed in the system settings meanwhile
        rescheduleReminders();
        uploadSnapshot();
      }
    });
```

- [ ] **Step 6: Let Settings bring up the prompt.** In `settings.tsx` change the `dailyDigest` import's
  `setupNotifications` to `askNotifications`, and the three call sites (lines 114, 132, 141) from
  `await setupNotifications()` to `await askNotifications()`. Nothing else changes there.

- [ ] **Step 7: Run the tests and typecheck**

Run: `npx jest src/notifications` → PASS.
Run: `npx tsc --noEmit -p .` → no output.

- [ ] **Step 8: Commit** with the `commit` skill:
  `fix(notifications): Ask for permission only when asked`
  Body: "Launch no longer brings up the notification prompt with no reason given. setupNotifications only sets up channels and buttons; askNotifications asks, from Settings' switches and soon the first-launch Allow button. The launch reschedule list moves into rescheduleReminders." Last line `Changelog: Fix`.

---

### Task 9: The flow's rules

**Files:**
- Create: `mobile/src/onboarding/flow.ts`
- Test: `mobile/src/onboarding/__tests__/flow.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "@jest/globals";
import { advance, START, toggleGoalPick, type Flow, type FlowAction, type Save } from "../flow";

const at = (step: Flow["step"], more: Partial<Flow> = {}): Flow => ({ ...START, step, ...more });
const run = (f: Flow, ...actions: FlowAction[]) => {
  let flow = f;
  const saves: Save[] = [];
  for (const a of actions) {
    const r = advance(flow, a);
    flow = r.flow;
    if (r.save) saves.push(r.save);
  }
  return { flow, saves };
};

describe("the steps", () => {
  it("goes welcome, level, place, goal, notifications, done", () => {
    const steps: Flow["step"][] = [];
    let f = START;
    for (let i = 0; i < 5; i++) {
      f = advance(f, { type: "next" }).flow;
      steps.push(f.step);
    }
    expect(steps).toEqual(["level", "place", "goal", "notify", "done"]);
  });

  it("goes back one screen, and stays on Welcome", () => {
    expect(run(at("goal"), { type: "back" }).flow.step).toBe("place");
    expect(run(START, { type: "back" }).flow.step).toBe("welcome");
  });
});

describe("Skip", () => {
  it("moves on and saves nothing on every question", () => {
    for (const step of ["level", "place", "goal", "notify"] as const) {
      const { saves } = run(at(step), { type: "next" });
      expect(saves).toEqual([]);
    }
  });

  it("saves nothing even after a half-made answer", () => {
    const { saves, flow } = run(
      at("place"),
      { type: "place", place: "home" },
      { type: "gear", gear: ["bar"] },
      { type: "next" }
    );
    expect(saves).toEqual([]);
    expect(flow.step).toBe("goal");
  });
});

describe("Level", () => {
  it("saves the picked level and moves on", () => {
    const { saves, flow } = run(at("level"), { type: "level", level: "advanced" });
    expect(saves).toEqual([{ kind: "level", level: "advanced" }]);
    expect(flow.step).toBe("place");
  });
});

describe("Where you train", () => {
  it("saves Gym with no gear and moves on at once", () => {
    const { saves, flow } = run(at("place"), { type: "place", place: "gym" });
    expect(saves).toEqual([{ kind: "place", place: { place: "gym", gear: [] } }]);
    expect(flow.step).toBe("goal");
  });

  it("asks for home gear first, then saves it on Next", () => {
    const picked = run(at("place"), { type: "place", place: "both" });
    expect(picked.saves).toEqual([]);
    expect(picked.flow.step).toBe("place");
    const { saves, flow } = run(
      picked.flow,
      { type: "gear", gear: ["rings", "bar"] },
      { type: "placeNext" }
    );
    expect(saves).toEqual([{ kind: "place", place: { place: "both", gear: ["rings", "bar"] } }]);
    expect(flow.step).toBe("goal");
  });

  it("clears the gear when Gym is picked after Home", () => {
    const { saves } = run(
      at("place"),
      { type: "place", place: "home" },
      { type: "gear", gear: ["bar"] },
      { type: "place", place: "gym" }
    );
    expect(saves).toEqual([{ kind: "place", place: { place: "gym", gear: [] } }]);
  });
});

describe("Goal", () => {
  it("lets Balanced and the other goals clear each other", () => {
    expect(toggleGoalPick(["hspu", "legs"], "balanced")).toEqual(["balanced"]);
    expect(toggleGoalPick(["balanced"], "pull_up")).toEqual(["pull_up"]);
    expect(toggleGoalPick(["pull_up"], "hspu")).toEqual(["hspu", "pull_up"]);
    expect(toggleGoalPick(["hspu", "pull_up"], "hspu")).toEqual(["pull_up"]);
    expect(toggleGoalPick(["balanced"], "balanced")).toEqual([]);
  });

  it("saves the picks on Next, Balanced as no goals", () => {
    const named = run(at("goal"), { type: "goal", goal: "front_lever" }, { type: "goalNext" });
    expect(named.saves).toEqual([{ kind: "goal", goal: { goals: ["front_lever"] } }]);
    expect(named.flow.step).toBe("notify");
    const balanced = run(at("goal"), { type: "goal", goal: "balanced" }, { type: "goalNext" });
    expect(balanced.saves).toEqual([{ kind: "goal", goal: { goals: [] } }]);
  });

  it("waits on Next with nothing picked", () => {
    const { saves, flow } = run(at("goal"), { type: "goalNext" });
    expect(saves).toEqual([]);
    expect(flow.step).toBe("goal");
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `npx jest src/onboarding/__tests__/flow.test.ts`
Expected: FAIL, `Cannot find module '../flow'`.

- [ ] **Step 3: Implement `src/onboarding/flow.ts`**

```ts
import type { Gear, Level, Place, PlaceKind } from "../settings/profile";
import { inGoalOrder, type GoalSetting, type NamedGoal } from "../workout/progress/patternModes";

/** The first-launch screens in order; "done" closes the flow onto the Calendar */
export const STEPS = ["welcome", "level", "place", "goal", "notify", "done"] as const;
export type Step = (typeof STEPS)[number];
/** The question screens, one progress dot and a Skip each */
export const QUESTIONS: Step[] = ["level", "place", "goal", "notify"];

/** The goal screen's picks: Balanced, or the Progress tab's named goals (Custom isn't offered) */
export type GoalPick = "balanced" | NamedGoal;

export type Flow = { step: Step; place: PlaceKind | null; gear: Gear[]; goals: GoalPick[] };
export const START: Flow = { step: "welcome", place: null, gear: [], goals: [] };

/** What a tap saves at once, so answers given before the app is killed stay */
export type Save =
  | { kind: "level"; level: Level }
  | { kind: "place"; place: Place }
  | { kind: "goal"; goal: GoalSetting };

export type FlowAction =
  /** Get started, Skip, Not now, and after Allow */
  | { type: "next" }
  /** Android back */
  | { type: "back" }
  | { type: "level"; level: Level }
  | { type: "place"; place: PlaceKind }
  | { type: "gear"; gear: Gear[] }
  | { type: "placeNext" }
  | { type: "goal"; goal: GoalPick }
  | { type: "goalNext" };

const after = (s: Step): Step => STEPS[Math.min(STEPS.indexOf(s) + 1, STEPS.length - 1)];
const before = (s: Step): Step => STEPS[Math.max(STEPS.indexOf(s) - 1, 0)];

const named = (picked: GoalPick[]) => picked.filter((g): g is NamedGoal => g !== "balanced");

/** Picking Balanced clears the other goals, and picking another goal clears Balanced. */
export const toggleGoalPick = (picked: GoalPick[], id: GoalPick): GoalPick[] => {
  if (id === "balanced") return picked.includes("balanced") ? [] : ["balanced"];
  const goals = named(picked);
  return inGoalOrder(goals.includes(id) ? goals.filter(g => g !== id) : [...goals, id]);
};

/** The flow after a tap, and what to save. Skip saves nothing, so its answer stays unset. */
export const advance = (f: Flow, a: FlowAction): { flow: Flow; save: Save | null } => {
  switch (a.type) {
    case "next":
      return { flow: { ...f, step: after(f.step) }, save: null };
    case "back":
      return { flow: { ...f, step: before(f.step) }, save: null };
    case "level":
      return { flow: { ...f, step: after(f.step) }, save: { kind: "level", level: a.level } };
    case "place":
      // The gym needs no list of gear, so it moves on at once
      if (a.place === "gym")
        return {
          flow: { ...f, place: "gym", gear: [], step: after(f.step) },
          save: { kind: "place", place: { place: "gym", gear: [] } },
        };
      return { flow: { ...f, place: a.place }, save: null };
    case "gear":
      return { flow: { ...f, gear: a.gear }, save: null };
    case "placeNext":
      if (!f.place) return { flow: f, save: null };
      return {
        flow: { ...f, step: after(f.step) },
        save: { kind: "place", place: { place: f.place, gear: f.place === "gym" ? [] : f.gear } },
      };
    case "goal":
      return { flow: { ...f, goals: toggleGoalPick(f.goals, a.goal) }, save: null };
    case "goalNext":
      if (!f.goals.length) return { flow: f, save: null };
      return {
        flow: { ...f, step: after(f.step) },
        save: { kind: "goal", goal: { goals: inGoalOrder(named(f.goals)) } },
      };
  }
};
```

  (`setPlace` puts the gear in chip order when it saves, so the flow keeps the order the chips gave.)

- [ ] **Step 4: Run it to see it pass**

Run: `npx jest src/onboarding` → PASS.

- [ ] **Step 5: Commit** with the `commit` skill:
  `feat(onboarding): Add first launch flow steps`
  Body: "A pure model of the first-launch screens: the order, Back, Skip saving nothing, Gym moving on at once, and Balanced and the other goals clearing each other. Each answer comes back as a save to make at once." Last line `Changelog: Feature`.

---

### Task 10: The flow screen, shown once

**Files:**
- Create: `mobile/src/components/onboarding/LevelOptions.tsx`, `PlaceFields.tsx`, `GoalOptions.tsx`
- Create: `mobile/app/onboarding.tsx`
- Modify: `mobile/app/(tabs)/_layout.tsx`
- Modify: `mobile/app/_layout.tsx:21,74-89,229-248`

- [ ] **Step 1: `src/components/onboarding/LevelOptions.tsx`** (also used by Settings in Task 11)

```tsx
import React from "react";
import { Pressable, View } from "react-native";
import { LEVEL_HINT, LEVEL_LABEL, LEVELS, type Level } from "../../settings/profile";
import { P } from "../P";
import { Icon } from "../ui/Icon";

/** The three levels as rows, the picked one ticked: the first-launch question and Settings' sheet. */
export const LevelOptions = ({
  value,
  onPick,
}: {
  value: Level | null;
  onPick: (level: Level) => void;
}) => (
  <View className="rounded-[18px] bg-[#2c2c2b] overflow-hidden">
    {LEVELS.map((l, i) => (
      <Pressable
        key={l}
        accessibilityRole="button"
        accessibilityLabel={`${LEVEL_LABEL[l]}. ${LEVEL_HINT[l]}`}
        accessibilityState={{ selected: value === l }}
        onPress={() => onPick(l)}
        className="flex-row items-center gap-3 px-4 py-3 min-h-[64px] active:opacity-70"
        style={i > 0 ? { borderTopWidth: 1, borderTopColor: "#3a3a39" } : undefined}
      >
        <View className="flex-1">
          <P className="text-[17px]" fontFamily="Rubik-Medium">
            {LEVEL_LABEL[l]}
          </P>
          <P className="text-[13px] text-[#8e8e93] mt-0.5">{LEVEL_HINT[l]}</P>
        </View>
        {value === l && <Icon name="check" size={18} color="#0A84FF" />}
      </Pressable>
    ))}
  </View>
);
```

- [ ] **Step 2: `src/components/onboarding/PlaceFields.tsx`**

```tsx
import React from "react";
import { View } from "react-native";
import { GEAR_LABEL, PLACE_LABEL, type Gear, type PlaceKind } from "../../settings/profile";
import { P } from "../P";
import { ChoiceChips, MultiChips, optionsOf } from "../ui/Chips";

const PLACE_OPTIONS = optionsOf(PLACE_LABEL);
const GEAR_OPTIONS = optionsOf(GEAR_LABEL);

/** Gym / Home / Both, and the home gear once Home or Both is picked: the first-launch question and Settings. */
export const PlaceFields = ({
  place,
  gear,
  onPlace,
  onGear,
}: {
  place: PlaceKind | null;
  gear: Gear[];
  onPlace: (place: PlaceKind) => void;
  onGear: (gear: Gear[]) => void;
}) => (
  <View className="gap-6">
    <ChoiceChips options={PLACE_OPTIONS} value={place} onChange={onPlace} />
    {place && place !== "gym" && (
      <View className="gap-3">
        <P className="text-[17px]" fontFamily="Rubik-SemiBold">
          What do you have at home?
        </P>
        <MultiChips options={GEAR_OPTIONS} values={gear} onChange={onGear} />
      </View>
    )}
  </View>
);
```

- [ ] **Step 3: `src/components/onboarding/GoalOptions.tsx`**

```tsx
import React from "react";
import { Pressable, View } from "react-native";
import type { GoalPick } from "../../onboarding/flow";
import { GOALS } from "../../workout/progress/patternModes";
import { P } from "../P";
import { Icon } from "../ui/Icon";

// The Progress tab goal sheet's goals without Custom, whose switches don't fit a first question
const CHOICES = GOALS.flatMap(g =>
  g.id === "custom" ? [] : [{ id: g.id as GoalPick, label: g.label }]
);

/** The goal question's rows, several at once (flow.ts's toggleGoalPick decides what clears what). */
export const GoalOptions = ({
  picked,
  onToggle,
}: {
  picked: GoalPick[];
  onToggle: (goal: GoalPick) => void;
}) => (
  <View className="rounded-[18px] bg-[#2c2c2b] overflow-hidden">
    {CHOICES.map((g, i) => {
      const on = picked.includes(g.id);
      return (
        <Pressable
          key={g.id}
          accessibilityRole="button"
          accessibilityLabel={g.label}
          accessibilityState={{ selected: on }}
          onPress={() => onToggle(g.id)}
          className="flex-row items-center gap-3 px-4 min-h-[56px] active:opacity-70"
          style={i > 0 ? { borderTopWidth: 1, borderTopColor: "#3a3a39" } : undefined}
        >
          <P className="flex-1 text-[17px]">{g.label}</P>
          {on && <Icon name="check" size={18} color="#0A84FF" />}
        </Pressable>
      );
    })}
  </View>
);
```

- [ ] **Step 4: `app/onboarding.tsx`**

```tsx
import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import { BackHandler, Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { P } from "../src/components/P";
import { GoalOptions } from "../src/components/onboarding/GoalOptions";
import { LevelOptions } from "../src/components/onboarding/LevelOptions";
import { PlaceFields } from "../src/components/onboarding/PlaceFields";
import { Icon } from "../src/components/ui/Icon";
import { RealButton } from "../src/components/ui/RealButton";
import { askNotifications } from "../src/notifications/dailyDigest";
import { rescheduleReminders } from "../src/notifications/rescheduleReminders";
import {
  advance,
  QUESTIONS,
  START,
  type Flow,
  type FlowAction,
  type Save,
} from "../src/onboarding/flow";
import { markOnboardingDone } from "../src/settings/onboarding";
import { setLevel, setPlace } from "../src/settings/profile";
import { setTrainingGoal } from "../src/settings/trainingGoal";

// What the app sends, as Settings' Notifications section lists them
const NUDGES = [
  "A daily summary of what's planned",
  "A reminder when a planned workout hasn't started",
  "The next workout on a free day",
  "A weigh-in reminder on Mondays (change the days in Settings)",
];

// Saved as each answer is given, so a flow killed halfway keeps them
const persist = (s: Save) => {
  if (s.kind === "level") setLevel(s.level);
  else if (s.kind === "place") setPlace(s.place);
  else setTrainingGoal(s.goal);
};

const Title = ({ children }: { children: string }) => (
  <P className="text-[28px] leading-[34px]" fontFamily="Rubik-SemiBold">
    {children}
  </P>
);

/**
 * The first-launch steps (roadmap 9 ①), once on a fresh install before the tabs: welcome, level,
 * where you train, goal and notifications. Leaving the last screen either way marks them done.
 */
export default function OnboardingScreen() {
  const [flow, setFlow] = useState<Flow>(START);
  const [asking, setAsking] = useState(false);
  const run = (a: FlowAction) => {
    const r = advance(flow, a);
    if (r.save) persist(r.save);
    setFlow(r.flow);
  };

  // Back goes to the previous screen; on Welcome it leaves the app as usual
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (flow.step === "welcome") return false;
      setFlow(f => advance(f, { type: "back" }).flow);
      return true;
    });
    return () => sub.remove();
  }, [flow.step]);

  useEffect(() => {
    if (flow.step !== "done") return;
    markOnboardingDone();
    router.replace("/");
  }, [flow.step]);

  const allow = async () => {
    setAsking(true);
    try {
      // Android shows its prompt only now, once the user said yes here
      await askNotifications();
      rescheduleReminders();
    } catch (e) {
      console.warn("Failed to ask for notifications", e);
    }
    setFlow(f => advance(f, { type: "next" }).flow);
  };

  if (flow.step === "done") return <SafeAreaView className="flex-1 bg-background" />;
  const q = QUESTIONS.indexOf(flow.step);

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      {q >= 0 && (
        <View className="flex-row items-center justify-center px-5 min-h-[48px]">
          <View
            className="flex-row gap-2"
            accessibilityLabel={`Question ${q + 1} of ${QUESTIONS.length}`}
          >
            {QUESTIONS.map((s, i) => (
              <View
                key={s}
                className="size-2 rounded-full"
                style={{ backgroundColor: i <= q ? "#0A84FF" : "#48484a" }}
              />
            ))}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Skip this question"
            onPress={() => run({ type: "next" })}
            disabled={asking}
            hitSlop={12}
            className="absolute right-5 active:opacity-70"
          >
            <P className="text-[16px] text-[#a1a1a6]">Skip</P>
          </Pressable>
        </View>
      )}
      {flow.step === "welcome" ? (
        <View className="flex-1 justify-end gap-10 px-6 pb-6">
          <View className="gap-3">
            <Title>Plan, log and balance your training</Title>
            <P className="text-[17px] text-[#a1a1a6]">
              {"Bodyweight or gym. See what's behind and what to train next."}
            </P>
          </View>
          <View className="gap-3">
            <RealButton title="Get started" onPress={() => run({ type: "next" })} />
            <P className="text-[13px] text-center text-[#8e8e93]">4 quick questions · skip any</P>
          </View>
        </View>
      ) : (
        <ScrollView contentContainerClassName="flex-grow gap-6 px-5 pt-6 pb-8">
          {flow.step === "level" && (
            <>
              <Title>How much have you trained?</Title>
              <LevelOptions value={null} onPick={level => run({ type: "level", level })} />
              <P className="text-[13px] text-center text-[#8e8e93]">Change it any time in Settings</P>
            </>
          )}
          {flow.step === "place" && (
            <>
              <Title>Where do you train?</Title>
              <PlaceFields
                place={flow.place}
                gear={flow.gear}
                onPlace={place => run({ type: "place", place })}
                onGear={gear => run({ type: "gear", gear })}
              />
              {flow.place && flow.place !== "gym" && (
                <RealButton title="Next" onPress={() => run({ type: "placeNext" })} />
              )}
            </>
          )}
          {flow.step === "goal" && (
            <>
              <View className="gap-1">
                <Title>What are you working toward?</Title>
                <P className="text-[15px] text-[#8e8e93]">Pick one or more</P>
              </View>
              <GoalOptions picked={flow.goals} onToggle={goal => run({ type: "goal", goal })} />
              <RealButton
                title="Next"
                disabled={!flow.goals.length}
                onPress={() => run({ type: "goalNext" })}
              />
            </>
          )}
          {flow.step === "notify" && (
            <>
              <Title>Want a nudge?</Title>
              <View className="gap-3">
                {NUDGES.map(n => (
                  <View key={n} className="flex-row items-center gap-3">
                    <Icon name="bell" size={18} />
                    <P className="flex-1 text-[16px] text-[#d1d1d6]">{n}</P>
                  </View>
                ))}
              </View>
              <View className="gap-3 mt-auto">
                <RealButton
                  title="Allow notifications"
                  icon="bell"
                  disabled={asking}
                  onPress={allow}
                />
                <RealButton
                  variant="neutral"
                  title="Not now"
                  disabled={asking}
                  onPress={() => run({ type: "next" })}
                />
              </View>
            </>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
```

- [ ] **Step 5: Redirect from the tabs.** Replace `app/(tabs)/_layout.tsx` with:

```tsx
import { Redirect } from "expo-router";
import { Tabs } from "expo-router/js-tabs";
import React from "react";
import { ChalkTabBar } from "../../src/components/ui/ChalkTabBar";
import { NewPrProvider, useNewPr } from "../../src/hooks/useNewPr";
import { NextNudgeProvider, useNextNudge } from "../../src/hooks/useNextNudge";
import { isOnboardingDone } from "../../src/settings/onboarding";

export default function TabsLayout() {
  // A fresh install answers the first-launch questions before the tabs. RootLayout can't redirect:
  // it renders nothing until it's initialised, so no navigator exists yet
  if (!isOnboardingDone()) return <Redirect href="/onboarding" />;
  return <TabsWithDots />;
}

const TabsWithDots = () => {
  const newPr = useNewPr();
  const nudge = useNextNudge();
  return (
    <NewPrProvider value={newPr}>
      <NextNudgeProvider value={nudge}>
        <Tabs
          screenOptions={{ headerShown: false }}
          tabBar={props => <ChalkTabBar {...props} dots={{ progress: newPr.dot || nudge.dot }} />}
        >
          <Tabs.Screen name="index" />
          <Tabs.Screen name="progress" />
          <Tabs.Screen name="coach" />
          <Tabs.Screen name="presets" />
        </Tabs>
      </NextNudgeProvider>
    </NewPrProvider>
  );
};
```

- [ ] **Step 6: `app/_layout.tsx`.** Change `import { presetsTable } from "../src/db/schema";` to
  `import { presetsTable, workoutsTable } from "../src/db/schema";`, add
  `import { isOnboardingDone, markOnboardingDone } from "../src/settings/onboarding";` after the `REST_COLOR` import,
  and in the first-run effect, between `syncLeftRightCheck();` and `setInitialized(true);`:

```tsx
      // An install updating from before the first-launch steps already has workouts: it skips them
      if (!isOnboardingDone()) {
        const anyWorkout = await db.select({ id: workoutsTable.id }).from(workoutsTable).limit(1);
        if (anyWorkout.length) markOnboardingDone();
      }
```

  and in the `Stack`, after the `(tabs)` screen:

```tsx
                    <Stack.Screen
                      name="onboarding"
                      options={{ headerShown: false, gestureEnabled: false }}
                    />
```

- [ ] **Step 7: Regenerate typed routes, then typecheck.** Run `CI=1 npx expo start` from `mobile/`, wait until it
  prints the Metro URL (it rewrites `.expo/types/router.d.ts` with `/onboarding`), stop it with Ctrl-C. If Metro
  already runs on the port, starting it in that checkout has the same effect.

Run: `npx tsc --noEmit -p .` → no output.
Run: `npx jest src/onboarding src/settings` → PASS.

- [ ] **Step 8: Commit** with the `commit` skill:
  `feat(onboarding): Show first launch questions once`
  Body: "A fresh install opens on welcome, level, where you train, goal and notifications before the tabs, and Allow is where the permission prompt now comes up. Each answer saves at once; an install that already has workouts skips the flow." Last line `Changelog: Feature`.

---

### Task 11: Level and place in Settings

**Files:**
- Create: `mobile/src/components/onboarding/PlaceSheet.tsx`
- Modify: `mobile/app/settings.tsx` (imports, state, Training section at lines 390-396, sheets after line 534)

- [ ] **Step 1: `src/components/onboarding/PlaceSheet.tsx`**

```tsx
import React, { useState } from "react";
import { setPlace, type Gear, type Place, type PlaceKind } from "../../settings/profile";
import { P } from "../P";
import { RealButton } from "../ui/RealButton";
import { Sheet } from "../ui/Sheet";
import { PlaceFields } from "./PlaceFields";

/** Settings' "Where you train": the first-launch choice again, saved with Save. */
export const PlaceSheet = ({ place, onClose }: { place: Place | null; onClose: () => void }) => {
  const [kind, setKind] = useState<PlaceKind | null>(place?.place ?? null);
  const [gear, setGear] = useState<Gear[]>(place?.gear ?? []);
  return (
    <Sheet visible onClose={onClose}>
      <P className="text-xl" fontFamily="Rubik-SemiBold">
        Where do you train?
      </P>
      <PlaceFields place={kind} gear={gear} onPlace={setKind} onGear={setGear} />
      <RealButton
        title="Save"
        disabled={!kind}
        onPress={() => {
          if (kind) setPlace({ place: kind, gear });
          onClose();
        }}
      />
    </Sheet>
  );
};
```

- [ ] **Step 2: `app/settings.tsx`.** Add imports after the `ClockSheet` import:

```tsx
import { Sheet } from "../src/components/ui/Sheet";
import { LevelOptions } from "../src/components/onboarding/LevelOptions";
import { PlaceSheet } from "../src/components/onboarding/PlaceSheet";
import {
  levelText,
  placeText,
  setLevel,
  useLevel,
  usePlace,
} from "../src/settings/profile";
```

  In the component, after `const overlayAllowed = useOverlayAllowed();`:

```tsx
  const level = useLevel();
  const place = usePlace();
  /** The Training section's level or place sheet */
  const [profileSheet, setProfileSheet] = useState<"level" | "place" | null>(null);
```

  At the top of `<Section title="Training">`, before the Equipment row:

```tsx
          <Row
            icon="stats"
            title="Your level"
            subtitle={levelText(level)}
            onPress={() => setProfileSheet("level")}
          />
          <Divider />
          <Row
            icon="marker"
            title="Where you train"
            subtitle={placeText(place)}
            onPress={() => setProfileSheet("place")}
          />
          <Divider />
```

  and after the `{notice && (…)}` block, before `</SafeAreaView>`:

```tsx
      {profileSheet === "level" && (
        <Sheet visible onClose={() => setProfileSheet(null)}>
          <P className="text-xl" fontFamily="Rubik-SemiBold">
            Your level
          </P>
          <LevelOptions
            value={level}
            onPick={l => {
              setLevel(l);
              setProfileSheet(null);
            }}
          />
        </Sheet>
      )}
      {profileSheet === "place" && (
        <PlaceSheet place={place} onClose={() => setProfileSheet(null)} />
      )}
```

- [ ] **Step 3: Typecheck**

Run: `npx tsc --noEmit -p .` → no output.

- [ ] **Step 4: Commit** with the `commit` skill:
  `feat(settings): Add level and training place rows`
  Body: "Settings' Training section gets Your level and Where you train above Equipment, each opening a sheet with the first-launch choices. The level reorders suggestions at once; the place is saved only." Last line `Changelog: Feature`.

---

### Task 12: Full check and the emulator test

- [ ] **Step 1:** From `mobile/`: `npx jest` → all suites pass; `npx tsc --noEmit -p .` → no output.
- [ ] **Step 2:** Run the app with the `run-impulse` skill. Check `impulse.dev` is the app in front before adb steps,
  and never tap the floating workout bubble (it opens the preview app).
- [ ] **Step 3:** On the emulator, starting from cleared app data (`adb shell pm clear` on the dev package), check
  and screenshot each:
  - the flow shows, with no permission prompt at launch;
  - Allow brings up the prompt;
  - the Calendar shows the empty week card instead of "Pull is behind";
  - after finishing one workout the card is gone;
  - a relaunch doesn't show the flow again;
  - a Settings toggle still brings up the prompt after Not now;
  - an install that already has workouts goes straight to the Calendar.
  Report anything the test added to the emulator's data.
