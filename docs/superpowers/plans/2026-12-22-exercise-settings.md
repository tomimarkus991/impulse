# Exercise Settings Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers-extended-cc:subagent-driven-development (if subagents available) or superpowers-extended-cc:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An exercise can have up to 2 settings (a number like "notch", or an ordered list like Bench → Chair → Step → Floor). Each set stores a value for each setting. The workout card has a strip to set them, and progress compares sets by them. Belt bridge and Wall bridge come with settings.

**Architecture:** One pure module, `mobile/src/workout/settings.ts`, holds the types, parsing, ranking, comparing and text. `exercise.settings` and `workout_set.settings` are new JSON text columns. A null `exercise.settings` uses the library's (`librarySettings`). Set values travel in `SetDraft.settings`, and unticked rows get them through settings-only planned-draft entries (`plannedDrafts.ts`), the way style-only entries work today. Progress adds a `"setting"` PR kind, a `"setting"` chart metric and a grid for 2 list settings.

**Tech Stack:** Expo / React Native, drizzle ORM + expo-sqlite, NativeWind, Jest, react-native-sortables.

**Spec:** `docs/superpowers/specs/2026-12-22-exercise-settings-design.md`

**Ground rules for every task:**
- Work in `mobile/`. Commands below run from `mobile/`.
- Check types with `npx tsc --noEmit -p .` and lint with `npx eslint <changed files>`. ESLint already reports 12 problems in other files (ProgressChart.tsx, TrainingDaysCard.tsx, ExerciseThumb.tsx, useProgress.ts `tick`), so don't chase those.
- Commit with the `commit` skill (`/commit`). The subject is `type(scope): Capitalised subject` with at least 3 words. The last body line is `Changelog: Feature|Fix|Refactor`. Never add Co-authored-by.
- The user wants **no per-task reviews**: one review after all tasks.

---

## File map

| File | What changes |
|---|---|
| `src/workout/settings.ts` (new) | Types, parse, rank, compare, text, start values, number step, validation |
| `src/workout/__tests__/settings.test.ts` (new) | Its tests |
| `src/db/schema.ts` | `settings` text column on `exercise` and on `workout_set` |
| `src/drizzle/0072_exercise_settings.sql` + `meta/` + `migrations.js` | Generated migration |
| `src/db/seed/exercises.json` | Belt bridge and Wall bridge, batch 11, with `settings` |
| `src/db/seed/library.ts` | `librarySettings(exerciseId)` |
| `src/db/exerciseSettings.ts` (new) | `exerciseSettings(exercise)`: own, else library's |
| `src/db/__tests__/exerciseSettings.test.ts` (new) | Fallback tests |
| `src/backup/backup.ts`, `upgradeBackup.ts`, `__tests__/backup.test.ts` | Version 11, both columns |
| `src/workout/types.ts` | `SetDraft.settings` |
| `src/workout/plannedDrafts.ts` + test | Settings-only entries, `withPlannedSettings`, `applyPlannedDrafts(…, start)` |
| `src/db/workoutSession.ts` | `toDraft`, `confirmSet`, `updateSet` carry settings; `setSessionPlannedSettings` |
| `src/db/__tests__/setSettingsDb.test.ts` (new) | DB round trip |
| `src/workout/progress/types.ts` | `ProgressSet.settings`, `ProgressExercise.settings` |
| `src/db/progressHistory.ts` | Loads `settings` |
| `src/workout/progress/records.ts` + test | `"setting"` PR kind, `Best.setting`, `sharedRecords(…, exercises)` |
| `src/workout/progress/format.ts` | `bestText` / `headlineBest` / `PR_LABEL` for `"setting"` |
| `src/hooks/useProgress.ts`, `src/hooks/useNewPr.tsx` | Pass exercises to `sharedRecords`; `ProgressExercise.settings` |
| `src/workout/progress/chart.ts` + test | `"setting"` metric |
| `src/workout/progress/settingsGrid.ts` (new) + test | Grid data |
| `src/components/workout/SettingsStrip.tsx` (new) | − / value / + and option buttons |
| `src/components/workout/ExerciseCard.tsx` | Strip, row chips, "last time" on the target line |
| `src/components/workout/SetEditor.tsx` | The same controls for one set |
| `app/workout/[id].tsx` | Start values, ghosts, save, strip handler, editor props |
| `src/components/exercises/SettingSheet.tsx` (new) | Add or edit one setting |
| `src/components/exercises/ExerciseForm.tsx`, `src/workout/exerciseFormSteps.ts`, `src/db/exercises.ts` | Settings section, change count, save |
| `src/components/progress/SettingsGrid.tsx` (new) | Grid UI |
| `src/components/progress/ExerciseProgress.tsx`, `ExerciseProgressSheet.tsx` | Metric label and format, grid, best |

---

### Task 1: The pure settings module

**Files:**
- Create: `mobile/src/workout/settings.ts`
- Test: `mobile/src/workout/__tests__/settings.test.ts`

- [ ] **Step 1: Write the failing tests**

```ts
import { describe, expect, it } from "@jest/globals";
import {
  compareBySettings,
  lastTimeText,
  parseExerciseSettings,
  parseSetSettings,
  serializeSetSettings,
  settingAxisText,
  settingRank,
  settingsText,
  settingSummary,
  shiftNumber,
  startSettings,
  validSetting,
  type ExerciseSetting,
  type ListSetting,
  type NumberSetting,
} from "../settings";

const notch: NumberSetting = { id: "notch", name: "Notch", type: "number", unit: "notch", step: 1, harder: "higher" };
const cm: NumberSetting = { id: "cm", name: "Feet", type: "number", unit: "cm", step: 5, harder: "lower" };
const feet: ListSetting = {
  id: "feet", name: "Feet", type: "list",
  options: [{ id: "bench", name: "Bench" }, { id: "chair", name: "Chair" }, { id: "step", name: "Step" }, { id: "floor", name: "Floor" }],
};
const touch: ListSetting = {
  id: "touch", name: "Touch", type: "list",
  options: [{ id: "nose", name: "Nose" }, { id: "chin", name: "Chin" }, { id: "neck", name: "Neck" }, { id: "chest", name: "Chest" }],
};

describe("parseExerciseSettings", () => {
  it("reads null and broken text as null, and [] as no settings", () => {
    expect(parseExerciseSettings(null)).toBeNull();
    expect(parseExerciseSettings("{oops")).toBeNull();
    expect(parseExerciseSettings('{"a":1}')).toBeNull();
    expect(parseExerciseSettings("[]")).toEqual([]);
  });
  it("keeps valid settings, drops broken ones, and keeps at most 2", () => {
    const text = JSON.stringify([notch, { id: "x", name: "Bad", type: "list", options: [{ id: "a", name: "A" }] }, feet, touch]);
    expect(parseExerciseSettings(text)).toEqual([notch, feet]);
  });
  it("drops a number with no step above 0", () => {
    expect(parseExerciseSettings(JSON.stringify([{ ...notch, step: 0 }]))).toEqual([]);
  });
});

describe("parseSetSettings / serializeSetSettings", () => {
  it("reads numbers and option ids, and empty as null", () => {
    expect(parseSetSettings('{"notch":8,"feet":"chair","x":null}')).toEqual({ notch: 8, feet: "chair" });
    expect(parseSetSettings("{}")).toBeNull();
    expect(parseSetSettings(null)).toBeNull();
    expect(parseSetSettings("[1]")).toBeNull();
  });
  it("stores an empty map as null", () => {
    expect(serializeSetSettings({})).toBeNull();
    expect(serializeSetSettings(undefined)).toBeNull();
    expect(serializeSetSettings({ notch: 8 })).toBe('{"notch":8}');
  });
});

describe("settingRank", () => {
  it("follows a number's direction and a list's position", () => {
    expect(settingRank(notch, 8)).toBe(8);
    expect(settingRank(cm, 30)).toBe(-30);
    expect(settingRank(feet, "step")).toBe(2);
  });
  it("is null for a missing value or a removed option", () => {
    expect(settingRank(notch, undefined)).toBeNull();
    expect(settingRank(feet, "box")).toBeNull();
    expect(settingRank(notch, "chair")).toBeNull();
  });
});

describe("compareBySettings", () => {
  const both = [feet, touch];
  it("compares the first setting, then the second, then reps or seconds", () => {
    expect(compareBySettings({ values: { feet: "step", touch: "nose" }, work: 5 }, { values: { feet: "chair", touch: "chest" }, work: 60 }, both)).toBeGreaterThan(0);
    expect(compareBySettings({ values: { feet: "chair", touch: "neck" }, work: 5 }, { values: { feet: "chair", touch: "chin" }, work: 60 }, both)).toBeGreaterThan(0);
    expect(compareBySettings({ values: { feet: "chair", touch: "neck" }, work: 10 }, { values: { feet: "chair", touch: "neck" }, work: 15 }, both)).toBeLessThan(0);
    expect(compareBySettings({ values: { feet: "chair", touch: "neck" }, work: 10 }, { values: { feet: "chair", touch: "neck" }, work: 10 }, both)).toBe(0);
  });
  it("puts a set missing a value below one that has it", () => {
    expect(compareBySettings({ values: null, work: 99 }, { values: { feet: "bench" }, work: 1 }, both)).toBeLessThan(0);
    expect(compareBySettings({ values: { feet: "box" }, work: 99 }, { values: { feet: "bench" }, work: 1 }, both)).toBeLessThan(0);
  });
  it("counts a lower number as harder when lower is harder", () => {
    expect(compareBySettings({ values: { cm: 20 }, work: 5 }, { values: { cm: 30 }, work: 9 }, [cm])).toBeGreaterThan(0);
  });
});

describe("text", () => {
  it("shows values as chips text, and — for a missing or removed one", () => {
    expect(settingsText([notch], { notch: 8 })).toBe("notch 8");
    expect(settingsText([feet, touch], { feet: "chair", touch: "neck" })).toBe("Chair · Neck");
    expect(settingsText([feet, touch], { feet: "box" })).toBe("— · —");
  });
  it("sums a setting up for the form", () => {
    expect(settingSummary(feet)).toBe("List · Bench → Chair → Step → Floor");
    expect(settingSummary(notch)).toBe("Number · notch, higher is harder");
  });
  it("labels the chart axis", () => {
    expect(settingAxisText(feet, 2)).toBe("Step");
    expect(settingAxisText(notch, 7)).toBe("7");
    // A lower-is-harder number is charted as its rank, −30
    expect(settingAxisText(cm, -30)).toBe("30");
  });
  it("says last time's values from the newest set that has any", () => {
    expect(lastTimeText([notch], [{ notch: 6 }, { notch: 7 }, undefined])).toBe("last time notch 7");
    expect(lastTimeText([notch], [undefined])).toBeNull();
  });
});

describe("startSettings", () => {
  it("starts from this workout's last finished set, then last time's", () => {
    expect(startSettings([notch], [{ notch: 7 }, { notch: 8 }], [{ notch: 5 }])).toEqual({ notch: 8 });
    expect(startSettings([notch], [], [{ notch: 5 }, { notch: 6 }])).toEqual({ notch: 6 });
  });
  it("starts a list at its first option and a number empty", () => {
    expect(startSettings([notch, feet], [], [])).toEqual({ feet: "bench" });
  });
  it("replaces a removed option with the first one", () => {
    expect(startSettings([feet], [{ feet: "box" }], [])).toEqual({ feet: "bench" });
  });
});

describe("shiftNumber / validSetting", () => {
  it("steps from empty, and never below 0", () => {
    expect(shiftNumber(notch, undefined, 1)).toBe(1);
    expect(shiftNumber(notch, 8, -1)).toBe(7);
    expect(shiftNumber(notch, 0, -1)).toBe(0);
    expect(shiftNumber({ ...notch, step: 0.1 }, 0.2, 1)).toBe(0.3);
  });
  it("needs a name, a step above 0, and 2 named options", () => {
    expect(validSetting(notch)).toBe(true);
    expect(validSetting({ ...notch, name: " " })).toBe(false);
    expect(validSetting({ ...notch, step: 0 })).toBe(false);
    expect(validSetting({ ...feet, options: feet.options.slice(0, 1) })).toBe(false);
    expect(validSetting({ ...feet, options: [...feet.options, { id: "x", name: "" }] } as ExerciseSetting)).toBe(false);
  });
});
```

- [ ] **Step 2: Run them and see them fail**

Run: `npx jest src/workout/__tests__/settings.test.ts`
Expected: FAIL, "Cannot find module '../settings'".

- [ ] **Step 3: Write the module**

```ts
/**
 * Exercise settings (spec 26): up to 2 per exercise, a number (a belt notch) or an ordered list
 * (Bench → Chair → Step → Floor, easiest first). A set keeps a value for each, by setting id: a
 * number, or an option id. Ids never change, so renaming or reordering keeps old sets' meaning.
 */
export type NumberSetting = {
  id: string;
  name: string;
  type: "number";
  unit: string;
  step: number;
  harder: "higher" | "lower";
};
export type ListSetting = {
  id: string;
  name: string;
  type: "list";
  /** Easiest first */
  options: { id: string; name: string }[];
};
export type ExerciseSetting = NumberSetting | ListSetting;
export type SettingValue = number | string;
export type SetSettings = Record<string, SettingValue>;

export const MAX_SETTINGS = 2;

const isObj = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);
const named = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";

const parseOne = (v: unknown): ExerciseSetting | null => {
  if (!isObj(v) || !named(v.id) || !named(v.name)) return null;
  if (v.type === "number") {
    if (typeof v.step !== "number" || !(v.step > 0)) return null;
    return {
      id: v.id,
      name: v.name,
      type: "number",
      unit: typeof v.unit === "string" ? v.unit : "",
      step: v.step,
      harder: v.harder === "lower" ? "lower" : "higher",
    };
  }
  if (v.type === "list" && Array.isArray(v.options)) {
    const options = v.options.flatMap(o =>
      isObj(o) && named(o.id) && named(o.name) ? [{ id: o.id, name: o.name }] : []
    );
    return options.length >= 2 ? { id: v.id, name: v.name, type: "list", options } : null;
  }
  return null;
};

/** `exercise.settings`: null for null or unreadable text (use the library's); [] means none. */
export const parseExerciseSettings = (text: string | null): ExerciseSetting[] | null => {
  if (text == null) return null;
  try {
    const list: unknown = JSON.parse(text);
    if (!Array.isArray(list)) return null;
    return list
      .map(parseOne)
      .filter((s): s is ExerciseSetting => s != null)
      .slice(0, MAX_SETTINGS);
  } catch {
    return null;
  }
};

/** `workout_set.settings`: the numbers and option ids; null when there are none. */
export const parseSetSettings = (text: string | null | undefined): SetSettings | null => {
  if (!text) return null;
  try {
    const v: unknown = JSON.parse(text);
    if (!isObj(v)) return null;
    const out: SetSettings = {};
    for (const [k, x] of Object.entries(v))
      if ((typeof x === "number" && Number.isFinite(x)) || typeof x === "string") out[k] = x;
    return Object.keys(out).length ? out : null;
  } catch {
    return null;
  }
};

export const serializeSetSettings = (v: SetSettings | null | undefined) =>
  v && Object.keys(v).length ? JSON.stringify(v) : null;

/** How hard a value is, higher is harder; null when missing, or its setting or option is gone. */
export const settingRank = (s: ExerciseSetting, v: SettingValue | undefined): number | null => {
  if (s.type === "number")
    return typeof v === "number" && Number.isFinite(v) ? (s.harder === "higher" ? v : -v) : null;
  if (typeof v !== "string") return null;
  const i = s.options.findIndex(o => o.id === v);
  return i < 0 ? null : i;
};

export const hasAnyValue = (values: SetSettings | null | undefined, settings: ExerciseSetting[]) =>
  settings.some(s => settingRank(s, values?.[s.id]) != null);

/** A set to compare: its values and its reps or seconds (`work`). */
export type Ranked = { values: SetSettings | null | undefined; work: number | null };

const byNullable = (a: number | null, b: number | null) =>
  a == null ? (b == null ? 0 : -1) : b == null ? 1 : a - b;

/** Above 0 when `a` is harder: the first setting, then the second, then more reps or seconds. */
export const compareBySettings = (a: Ranked, b: Ranked, settings: ExerciseSetting[]) => {
  for (const s of settings) {
    const c = byNullable(settingRank(s, a.values?.[s.id]), settingRank(s, b.values?.[s.id]));
    if (c !== 0) return c;
  }
  return byNullable(a.work, b.work);
};

/** One value as a chip: "notch 8", "Chair", or "—" when missing or gone. */
export const valueText = (s: ExerciseSetting, v: SettingValue | undefined) => {
  if (settingRank(s, v) == null) return "—";
  return s.type === "number"
    ? `${s.unit || s.name.toLowerCase()} ${v}`
    : s.options.find(o => o.id === v)!.name;
};

export const settingsText = (settings: ExerciseSetting[], values: SetSettings | null | undefined) =>
  settings.map(s => valueText(s, values?.[s.id])).join(" · ");

export const capitalized = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** The form's row: "List · Bench → Chair" or "Number · notch, higher is harder". */
export const settingSummary = (s: ExerciseSetting) =>
  s.type === "number"
    ? `Number · ${s.unit || s.name.toLowerCase()}, ${s.harder} is harder`
    : `List · ${s.options.map(o => o.name).join(" → ")}`;

export const harderHelp = (s: NumberSetting) =>
  `${s.harder === "higher" ? "Higher" : "Lower"} is harder`;

/** The chart axis: a list's option name at that position, a number as itself. */
export const settingAxisText = (s: ExerciseSetting, v: number) =>
  s.type === "list"
    ? (s.options[Math.round(v)]?.name ?? "")
    : `${Math.round(Math.abs(v) * 100) / 100}`;

/** "last time notch 7" from last time's work sets, oldest first; null when none had a value. */
export const lastTimeText = (
  settings: ExerciseSetting[],
  lastTime: (SetSettings | null | undefined)[]
) => {
  const v = [...lastTime].reverse().find(x => hasAnyValue(x, settings));
  return v ? `last time ${settingsText(settings, v)}` : null;
};

/**
 * The strip's start: the last finished set's values in this workout, else last time's, else a
 * list's first option (a number stays empty until set). A gone option goes back to the first.
 */
export const startSettings = (
  settings: ExerciseSetting[],
  thisWorkout: (SetSettings | null | undefined)[],
  lastTime: (SetSettings | null | undefined)[]
): SetSettings => {
  const newest = (list: (SetSettings | null | undefined)[]) =>
    [...list].reverse().find(v => hasAnyValue(v, settings));
  const from = newest(thisWorkout) ?? newest(lastTime) ?? null;
  const out: SetSettings = {};
  for (const s of settings) {
    const v = from?.[s.id];
    if (v !== undefined && settingRank(s, v) != null) out[s.id] = v;
    else if (s.type === "list") out[s.id] = s.options[0].id;
  }
  return out;
};

/** − / + on a number: from empty, + gives one step. Never below 0. */
export const shiftNumber = (s: NumberSetting, v: SettingValue | undefined, dir: 1 | -1) =>
  Math.max(0, Math.round(((typeof v === "number" ? v : 0) + dir * s.step) * 1000) / 1000);

/** The setting sheet's Done: a name, and a step above 0 or 2 named options. */
export const validSetting = (s: ExerciseSetting) =>
  !!s.name.trim() &&
  (s.type === "number"
    ? s.step > 0
    : s.options.length >= 2 && s.options.every(o => !!o.name.trim()));
```

- [ ] **Step 4: Run the tests and see them pass**

Run: `npx jest src/workout/__tests__/settings.test.ts`
Expected: PASS, all tests.

- [ ] **Step 5: Type-check and commit**

Run: `npx tsc --noEmit -p .`. Expected: no errors.
Commit `src/workout/settings.ts` and its test, for example "feat(settings): Add the exercise settings module" (`Changelog: Feature`).

---

### Task 2: Columns, migration, library fallback and the two bridges

**Files:**
- Modify: `mobile/src/db/schema.ts:46-79` (exercise) and `:200-218` (workout_set)
- Generated: `mobile/src/drizzle/0072_exercise_settings.sql`, `mobile/src/drizzle/meta/*`, `mobile/src/drizzle/migrations.js`
- Modify: `mobile/src/db/seed/exercises.json`, `mobile/src/db/seed/library.ts`
- Create: `mobile/src/db/exerciseSettings.ts`
- Test: `mobile/src/db/__tests__/exerciseSettings.test.ts`

- [ ] **Step 1: Add the columns**

In `exercisesTable`, after `warmupExerciseId: text(),`:

```ts
  // JSON array of up to 2 settings (workout/settings.ts), e.g. a belt notch. Null to use the
  // library's; [] when the user removed them all
  settings: text(),
```

In `workoutSetsTable`, after `exerciseId: text(),`:

```ts
  // JSON { settingId: number | optionId }, the exercise's settings for this set; null when none
  settings: text(),
```

- [ ] **Step 2: Generate the migration**

Run: `npx drizzle-kit generate --name exercise_settings`
Expected: a new `src/drizzle/0072_exercise_settings.sql` with two `ALTER TABLE … ADD settings text;` lines, plus updated `meta/_journal.json`, a new `meta/0072_snapshot.json` and an updated `migrations.js`. Open the SQL and check it only adds those two columns.

- [ ] **Step 3: Fix the type errors the new columns cause**

Run: `npx tsc --noEmit -p .`
Expected: errors wherever a whole `SelectExercise` or `SelectWorkoutSet` object is written by hand. These include `src/backup/backup.ts` `parseExercise` and `parseWorkoutSet`, `src/backup/upgradeBackup.ts` `exerciseRow`, and test fixtures. Add `settings: null` to each fixture and to `exerciseRow`. Leave the backup parsers alone for now: Task 3 does those, so for this step add `settings: null` there and Task 3 replaces it. Re-run until clean.

- [ ] **Step 4: Add the two library exercises**

Append these two entries to the array in `src/db/seed/exercises.json`. Keep the file's existing formatting: check with `git diff --stat` that only the end changed.

```json
{
  "id": "e7c8f064-b3e7-47ad-8e44-05d800fdae54",
  "name": "Belt bridge",
  "kind": "reps",
  "perSide": false,
  "loadStyle": "bodyweight",
  "pattern": "mobility",
  "areas": ["shoulder", "lower_back", "wrist"],
  "muscles": { "primary": ["lower_back", "shoulders"], "secondary": ["glutes", "hamstrings"] },
  "gluteParts": ["max"],
  "instructions": [
    "Warm up your shoulders, upper back and wrists first.",
    "Stand with your feet hip-width apart. Hold a belt overhead in both hands, arms straight, at the notch you are working on, so its free end hangs down behind you.",
    "Squeeze your glutes, tilt your pelvis forward and lift your chest up toward the ceiling.",
    "Lean back slowly, reaching your arms back and down, until the end of the belt touches the floor.",
    "Pause at the bottom if you can, then come back up just as slowly, leading with your chest."
  ],
  "equipment": "other",
  "level": "intermediate",
  "source": null,
  "batch": 11,
  "priority": null,
  "checked": true,
  "calisthenics": true,
  "mistakes": [
    "Bending only in the lower back instead of lifting the chest and opening the shoulders",
    "Dropping back fast instead of lowering slowly the whole way",
    "Bending the arms instead of keeping them straight overhead",
    "Going to a higher notch before the lower one feels easy"
  ],
  "benefits": [
    "Opens the shoulders, chest and upper back",
    "Builds control in a standing back bend",
    "Gives a clear number to beat as the bend gets deeper"
  ],
  "settings": [{ "id": "notch", "name": "Notch", "type": "number", "unit": "notch", "step": 1, "harder": "higher" }]
},
{
  "id": "60152e55-3887-4fa2-ac42-7cd1518496fc",
  "name": "Wall bridge",
  "kind": "time",
  "perSide": false,
  "loadStyle": "bodyweight",
  "pattern": "mobility",
  "areas": ["shoulder", "lower_back", "wrist"],
  "muscles": { "primary": ["lower_back", "shoulders"], "secondary": ["glutes", "triceps", "hamstrings"] },
  "gluteParts": ["max"],
  "instructions": [
    "Warm up your shoulders, upper back and wrists first.",
    "Lie on your back with your head near a wall. Put your hands flat beside your ears, fingers pointing toward your shoulders, close to the wall.",
    "Put your feet up on the height you are working on, or flat on the floor for the hardest version.",
    "Push up into a bridge, straighten your arms, and press your shoulders toward the wall until your nose, chin, neck or chest touches it.",
    "Hold there and breathe calmly, then tuck your chin and lower down slowly."
  ],
  "equipment": "other",
  "level": "advanced",
  "source": null,
  "batch": 11,
  "priority": null,
  "checked": true,
  "calisthenics": true,
  "mistakes": [
    "Bending the arms instead of pushing them straight",
    "Letting the knees fall out to the sides",
    "Forcing the touch with a jerk instead of pressing the shoulders over slowly",
    "Lowering the feet before the higher touch feels easy"
  ],
  "benefits": [
    "Opens the shoulders past the hands",
    "Gives clear steps toward a full bridge on the floor",
    "Strengthens the back, shoulders and glutes"
  ],
  "settings": [
    { "id": "feet", "name": "Feet", "type": "list", "options": [
      { "id": "bench", "name": "Bench" }, { "id": "chair", "name": "Chair" },
      { "id": "step", "name": "Step" }, { "id": "floor", "name": "Floor" }
    ] },
    { "id": "touch", "name": "Touch", "type": "list", "options": [
      { "id": "nose", "name": "Nose" }, { "id": "chin", "name": "Chin" },
      { "id": "neck", "name": "Neck" }, { "id": "chest", "name": "Chest" }
    ] }
  ]
}
```

- [ ] **Step 5: Write the failing fallback tests**

`src/db/__tests__/exerciseSettings.test.ts`:

```ts
import { describe, expect, it } from "@jest/globals";
import { exerciseSettings } from "../exerciseSettings";

const BELT = "e7c8f064-b3e7-47ad-8e44-05d800fdae54";
const WALL = "60152e55-3887-4fa2-ac42-7cd1518496fc";

describe("exerciseSettings", () => {
  it("uses the library's when the exercise has none of its own", () => {
    expect(exerciseSettings({ id: BELT, settings: null })).toEqual([
      { id: "notch", name: "Notch", type: "number", unit: "notch", step: 1, harder: "higher" },
    ]);
    expect(exerciseSettings({ id: WALL, settings: null }).map(s => s.name)).toEqual(["Feet", "Touch"]);
  });
  it("uses the exercise's own, and [] keeps the library's removed", () => {
    const own = [{ id: "cm", name: "Feet", type: "number", unit: "cm", step: 5, harder: "lower" }];
    expect(exerciseSettings({ id: WALL, settings: JSON.stringify(own) })).toEqual(own);
    expect(exerciseSettings({ id: WALL, settings: "[]" })).toEqual([]);
  });
  it("has none for an exercise the library doesn't know", () => {
    expect(exerciseSettings({ id: "mine", settings: null })).toEqual([]);
  });
});
```

Run: `npx jest src/db/__tests__/exerciseSettings.test.ts`
Expected: FAIL, "Cannot find module '../exerciseSettings'".

- [ ] **Step 6: Add `librarySettings` and `exerciseSettings`**

In `src/db/seed/library.ts`, add the import `import { parseExerciseSettings, type ExerciseSetting } from "../../workout/settings";` and, next to `LOAD_STEP`:

```ts
const SETTINGS = new Map(
  seed.flatMap(e =>
    "settings" in e && Array.isArray(e.settings)
      ? [[e.id, parseExerciseSettings(JSON.stringify(e.settings)) ?? []] as const]
      : []
  )
);

/** The library's settings for an exercise (spec 26); none for most. */
export const librarySettings = (exerciseId: string): ExerciseSetting[] =>
  SETTINGS.get(exerciseId) ?? [];
```

Create `src/db/exerciseSettings.ts`:

```ts
import { librarySettings } from "./seed/library";
import { parseExerciseSettings, type ExerciseSetting } from "../workout/settings";

/** The exercise's own settings where set (`[]` is none), otherwise the library's. */
export const exerciseSettings = (exercise: {
  id: string;
  settings: string | null;
}): ExerciseSetting[] => parseExerciseSettings(exercise.settings) ?? librarySettings(exercise.id);
```

- [ ] **Step 7: Run the tests, the library tests and the type check**

Run: `npx jest src/db/__tests__/exerciseSettings.test.ts src/db/__tests__/library.test.ts src/db/seed src/backup`
Expected: PASS. If a library test checks every entry (text rules, levels, areas), fix the new entries to meet it rather than changing the test.
Run: `npx tsc --noEmit -p .`. Expected: clean. If `seed`'s inferred element type rejects `e.settings`, the `"settings" in e` guard above handles it. If the `seedExercises.ts` insert complains, it inserts only the phone's columns, so `settings` stays null and nothing should be added there.

- [ ] **Step 8: Commit**

Commit the schema, the migration files, `exercises.json`, `library.ts`, `exerciseSettings.ts`, its test and the fixture fixes, for example "feat(settings): Store exercise and set settings" (`Changelog: Feature`).

---

### Task 3: Backup version 11

**Files:**
- Modify: `mobile/src/backup/backup.ts:27` (`BACKUP_VERSION`), `parseExercise` (~line 199), `parseWorkoutSet` (~line 384), version check (~line 632)
- Test: `mobile/src/backup/__tests__/backup.test.ts`

- [ ] **Step 1: Write the failing tests**

Add at the end of `backup.test.ts`. Reuse the file's `event`, `preset`, `now` and its `workoutData` fixture (the one around line 141 that has `exercises` and sets):

```ts
describe("backup v11", () => {
  const settings = '[{"id":"notch","name":"Notch","type":"number","unit":"notch","step":1,"harder":"higher"}]';
  const withSettings = () => {
    const data = {
      ...workoutData,
      exercises: workoutData.exercises.map(e => ({ ...e, settings })),
      workoutSets: workoutData.workoutSets.map(s => ({ ...s, settings: '{"notch":8}' })),
    };
    return createBackup([event], [preset], now, data);
  };

  it("round-trips exercise and set settings", () => {
    const parsed = parseBackup(JSON.stringify(withSettings()));
    expect(parsed.exercises[0].settings).toBe(settings);
    expect(parsed.workoutSets[0].settings).toBe('{"notch":8}');
  });

  it("reads a v10 backup's exercises and sets with no settings", () => {
    const v10 = JSON.parse(JSON.stringify({ ...createBackup([event], [preset], now, workoutData), version: 10 }));
    for (const e of v10.exercises) delete e.settings;
    for (const s of v10.workoutSets) delete s.settings;
    const parsed = parseBackup(JSON.stringify(v10));
    expect(parsed.sourceVersion).toBe(10);
    expect(parsed.exercises[0].settings).toBeNull();
    expect(parsed.workoutSets[0].settings).toBeNull();
  });
});
```

Check the real key names first (`workoutSets` or something else) in `emptyWorkoutData()` in `backup.ts` and match them.

Run: `npx jest src/backup/__tests__/backup.test.ts -t "v11"`
Expected: FAIL. The round trip drops `settings`, because the parsers write `settings: null`.

- [ ] **Step 2: Read the columns and bump the version**

- `BACKUP_VERSION = 11`.
- In the version check, add `data.version !== 11` after `data.version !== 10`.
- `parseExercise`: replace `settings: null` with
  `// Absent from backups made before exercise settings (spec 26)` and `settings: str(r.settings),`
- `parseWorkoutSet`: the same, `settings: str(r.settings),`.

- [ ] **Step 3: Run all backup tests**

Run: `npx jest src/backup`
Expected: PASS. A test that asserts `version: 10` literally (for example a "createBackup writes the current version" test) should be updated to 11.

- [ ] **Step 4: Commit**

For example "feat(backup): Keep exercise settings in backups" (`Changelog: Feature`).

---

### Task 4: Settings on set drafts, planned rows and saved sets

**Files:**
- Modify: `mobile/src/workout/types.ts` (`SetDraft`)
- Modify: `mobile/src/workout/plannedDrafts.ts`
- Test: `mobile/src/workout/__tests__/plannedDrafts.test.ts`
- Modify: `mobile/src/db/workoutSession.ts` (`toDraft` ~line 92, `confirmSet` ~495, `updateSet` ~575, new `setSessionPlannedSettings` after `restoreSessionPlannedRows` ~1177)
- Test: `mobile/src/db/__tests__/setSettingsDb.test.ts` (new)

- [ ] **Step 1: Add `settings` to `SetDraft`**

In `src/workout/types.ts`, inside `SetDraft`:

```ts
  /** The exercise's settings for this set (workout/settings.ts); absent when it has none */
  settings?: SetSettings;
```

and `import type { SetSettings } from "./settings";`.

- [ ] **Step 2: Write the failing planned-draft tests**

Add to `plannedDrafts.test.ts`. Import `withPlannedSettings` and `plannedSettingsAt` too:

```ts
describe("planned settings", () => {
  it("sets every row from `from` on, keeping drafts and styles, and carries on", () => {
    const start = JSON.stringify([null, set(6), { style: ["explosive"] }]);
    const text = withPlannedSettings(start, 1, 4, { notch: 8 });
    const ghosts = [set(5), set(5), set(5), set(5), set(5)];
    expect(applyPlannedDrafts(ghosts, text)).toEqual([
      set(5),
      { ...set(6), settings: { notch: 8 } },
      { ...set(5), style: ["explosive"], settings: { notch: 8 } },
      { ...set(5), style: ["explosive"], settings: { notch: 8 } },
      // Past the list: the last entry's style and settings carry on
      { ...set(5), style: ["explosive"], settings: { notch: 8 } },
    ]);
  });

  it("gives rows without their own settings the start values", () => {
    expect(applyPlannedDrafts([set(5), null], null, { feet: "chair" })).toEqual([
      { ...set(5), settings: { feet: "chair" } },
      null,
    ]);
    const edited = withPlannedDraft(null, 0, { ...set(7), settings: { feet: "step" } });
    expect(applyPlannedDrafts([set(5)], edited, { feet: "chair" })[0]).toEqual({
      ...set(7),
      settings: { feet: "step" },
    });
  });

  it("keeps settings-only rows when another row is edited", () => {
    const text = withPlannedDraft(withPlannedSettings(null, 0, 2, { notch: 3 }), 0, set(9));
    expect(applyPlannedDrafts([set(5), set(5)], text)).toEqual([
      set(9),
      { ...set(5), settings: { notch: 3 } },
    ]);
  });

  it("changes nothing for an exercise without settings", () => {
    expect(applyPlannedDrafts([set(5)], null)).toEqual([set(5)]);
  });

  it("reads a row's stored settings even with no ghost, carrying on past the list", () => {
    const text = withPlannedSettings(null, 0, 1, { notch: 2 });
    // A first-ever exercise has null ghosts or none: the strip still reads what was set
    expect(applyPlannedDrafts([null], text)).toEqual([null]);
    expect(plannedSettingsAt(text, 0)).toEqual({ notch: 2 });
    expect(plannedSettingsAt(text, 3)).toEqual({ notch: 2 });
    expect(plannedSettingsAt(null, 0)).toBeNull();
    expect(plannedSettingsAt(withPlannedDraft(null, 0, { ...set(7), settings: { notch: 5 } }), 0)).toEqual({ notch: 5 });
  });
});
```

Run: `npx jest src/workout/__tests__/plannedDrafts.test.ts`
Expected: FAIL, `withPlannedSettings` is not exported.

- [ ] **Step 3: Implement the planned-draft changes**

In `src/workout/plannedDrafts.ts`:
- Update the top comment: a row can also hold only settings (`{ settings: { notch: 8 } }`), and the last entry's settings carry on like its style.
- Add `import type { SetSettings } from "./settings";`.
- Add the helpers and the new function, and change `withPlannedDraft` and `applyPlannedDrafts`:

```ts
/** An entry's settings, from a draft or a settings-only entry, else null */
const parsedSettings = (v: unknown): SetSettings | null => {
  const s = !!v && typeof v === "object" ? (v as SetDraft).settings : undefined;
  return s && typeof s === "object" && !Array.isArray(s) ? s : null;
};

/** What a stored entry keeps when another row changes: drafts, styles and settings */
const kept = (v: unknown) => (isDraft(v) || parsedStyle(v) || parsedSettings(v) ? v : null);

export const withPlannedDraft = (text: string | null, index: number, draft: SetDraft) => {
  const list: unknown[] = rawList(text).map(kept);
  while (list.length < index) list.push(null);
  list[index] = draft;
  return JSON.stringify(list);
};

/**
 * The strip's change (spec 26): rows `from` to `count - 1` (and those after, carried on) take
 * `settings`. A row's draft or style stays. New entries past the list keep the carried style.
 */
export const withPlannedSettings = (
  text: string | null,
  from: number,
  count: number,
  settings: SetSettings
) => {
  const list = rawList(text).map(kept);
  const carriedStyle = list.map(parsedStyle).at(-1) ?? null;
  const out = Array.from({ length: Math.max(count, list.length, from + 1) }, (_, i) => {
    const v = i < list.length ? list[i] : carriedStyle ? { style: carriedStyle } : null;
    if (i < from) return v;
    return v && typeof v === "object" ? { ...(v as object), settings } : { settings };
  });
  return JSON.stringify(out);
};

/**
 * The ghosts with each changed row in place of its own. `start` (the strip's start values) goes on
 * every row that has no settings stored.
 */
export const applyPlannedDrafts = (
  ghosts: (SetDraft | null)[],
  text: string | null,
  start: SetSettings | null = null
): (SetDraft | null)[] => {
  const raw = rawList(text);
  const planned = parsePlannedDrafts(text);
  const styles = raw.map(parsedStyle);
  const settingsList = raw.map(parsedSettings);
  const carried = styles.at(-1) ?? null;
  const carriedSettings = settingsList.at(-1) ?? null;
  return ghosts.map((g, i) => {
    const settings = (i < raw.length ? settingsList[i] : carriedSettings) ?? start;
    // A warm-up is logged, never planned in a work set's place; older saves may still hold one
    const p = planned[i];
    if (p && !p.warmup) return p.settings || !settings ? p : { ...p, settings };
    const style = i < styles.length ? styles[i] : carried;
    if (!g) return g;
    const styled = style ? { ...g, style } : g;
    return settings && !g.warmup ? { ...styled, settings } : styled;
  });
};
```

Also add the reader the strip, `save` and the set editor use. It works whether or not the row has a ghost:

```ts
/** Row `index`'s stored settings, or the last entry's past the list; null when none */
export const plannedSettingsAt = (text: string | null, index: number): SetSettings | null => {
  const list = rawList(text).map(parsedSettings);
  return (index < list.length ? list[index] : list.at(-1)) ?? null;
};
```

Delete the now-unused `parsePlannedStyles` if nothing else uses it (`grep -rn parsePlannedStyles src app`).

Run: `npx jest src/workout/__tests__/plannedDrafts.test.ts`
Expected: PASS, the old tests included.

- [ ] **Step 4: Write the failing DB test**

`src/db/__tests__/setSettingsDb.test.ts`:

```ts
import { describe, expect, it, jest } from "@jest/globals";
import { eq } from "drizzle-orm";
import { db } from "../../../app/_layout";
import { confirmSet, setSessionPlannedSettings, toDraft, updateSet } from "../workoutSession";
import { workoutExercisesTable, workoutSetsTable } from "../schema";
import type { SetDraft } from "../../workout/types";

jest.mock("../../../app/_layout", () => ({ db: require("../testing/memoryDb").memoryDb() }));
jest.mock("../../sync/upload", () => ({ markDataChanged: () => {} }));
jest.mock("expo-crypto", () => ({ randomUUID: () => require("crypto").randomUUID() }));

const draft = (settings?: SetDraft["settings"]): SetDraft => ({
  warmup: false,
  segments: [{ kind: "full", side: "both", reps: 5, seconds: null, loadKg: null, bands: [] }],
  ...(settings ? { settings } : {}),
});
const setRow = (id: string) =>
  db.select().from(workoutSetsTable).where(eq(workoutSetsTable.id, id)).get()!;

describe("set settings", () => {
  it("saves a set's settings, changes them, and reads them back as a draft", () => {
    const id = confirmSet("we1", draft({ notch: 8 }), "bodyweight", null);
    expect(setRow(id).settings).toBe('{"notch":8}');
    updateSet(id, draft({ notch: 9 }), "bodyweight", null);
    expect(setRow(id).settings).toBe('{"notch":9}');
    expect(toDraft({ ...setRow(id), segments: [], pain: [], skipPain: null }).settings).toEqual({ notch: 9 });
  });

  it("stores no settings as null", () => {
    expect(setRow(confirmSet("we1", draft(), "bodyweight", null)).settings).toBeNull();
  });

  it("writes the strip's values to the planned rows", async () => {
    await db.insert(workoutExercisesTable).values({
      id: "we2", workoutId: "w1", exerciseId: "ex1", position: 0, plannedSets: 3, status: "planned",
    });
    setSessionPlannedSettings("we2", 1, 3, { notch: 4 });
    const text = db.select().from(workoutExercisesTable).where(eq(workoutExercisesTable.id, "we2")).get()!.plannedDrafts;
    expect(JSON.parse(text!)).toEqual([null, { settings: { notch: 4 } }, { settings: { notch: 4 } }]);
  });
});
```

Run: `npx jest src/db/__tests__/setSettingsDb.test.ts`
Expected: FAIL, `setSessionPlannedSettings` is not exported, and settings are not saved.

- [ ] **Step 5: Carry settings through the session functions**

In `src/db/workoutSession.ts`, add `import { parseSetSettings, serializeSetSettings, type SetSettings } from "../workout/settings";` and `withPlannedSettings` to the `plannedDrafts` import.

`toDraft`: add after `warmup: s.warmup,`:

```ts
  ...(parseSetSettings(s.settings) ? { settings: parseSetSettings(s.settings)! } : {}),
```

(Or compute it once into a `const` above the return, if you turn `toDraft` into a block body.)

`confirmSet`: in the `.values({ … })` of the set insert, add `settings: serializeSetSettings(draft.settings),`.

`updateSet`: change the `.set({ warmup: draft.warmup, ...(tags ? { tags } : {}) })` to also write `...(draft.settings !== undefined ? { settings: serializeSetSettings(draft.settings) } : {})`. A draft without settings (the section Play timer's) leaves the stored values alone.

`logTimedSet` in `src/db/warmupTimer.ts` (~line 150) builds a draft with seconds only. Give it the row's values: read the workout exercise's `plannedDrafts` and use `plannedSettingsAt(plannedDrafts, setNumber - 1)`, else the `settings` of the newest logged non-warmup set of that workout exercise, else the `settings` of the newest non-warmup set of the same exercise in a finished workout (one query joining `workout_set` → `workout_exercise` → `workout`, `status = 'finished'`, newest `startedAt` first, `settings IS NOT NULL`, limit 1). This matches the strip's start when nothing was touched. If any of them gives values, add them to the draft as `settings: parseSetSettings(…)` or the planned object. Add a case to `src/db/__tests__/warmupTimerDb.test.ts`: with planned settings `{ feet: "chair" }` on the row, a timed set is saved with them.

Add after `restoreSessionPlannedRows`:

```ts
/**
 * The settings strip (spec 26): rows `from` (the first not ticked) to `count - 1` take `settings`,
 * and rows added later carry them on.
 */
export const setSessionPlannedSettings = (
  weId: string,
  from: number,
  count: number,
  settings: SetSettings
) => {
  db.transaction(tx => {
    const was =
      tx
        .select({ plannedDrafts: workoutExercisesTable.plannedDrafts })
        .from(workoutExercisesTable)
        .where(eq(workoutExercisesTable.id, weId))
        .get()?.plannedDrafts ?? null;
    tx.update(workoutExercisesTable)
      .set({ plannedDrafts: withPlannedSettings(was, from, count, settings) })
      .where(eq(workoutExercisesTable.id, weId))
      .run();
  });
  markDataChanged();
};
```

- [ ] **Step 6: Run the tests**

Run: `npx jest src/db/__tests__/setSettingsDb.test.ts src/workout src/db`
Expected: PASS.
Run: `npx tsc --noEmit -p .`. Expected: clean.

- [ ] **Step 7: Commit**

For example "feat(settings): Save settings on sets and planned rows" (`Changelog: Feature`).

---

### Task 5: Progress data and the "setting" record

**Files:**
- Modify: `mobile/src/workout/progress/types.ts` (`ProgressSet`, `ProgressExercise`)
- Modify: `mobile/src/db/progressHistory.ts` (select and group)
- Modify: `mobile/src/workout/progress/records.ts`
- Test: `mobile/src/workout/progress/__tests__/records.test.ts`
- Modify: `mobile/src/workout/progress/format.ts`, `mobile/src/hooks/useProgress.ts`, `mobile/src/hooks/useNewPr.tsx`, `mobile/src/components/progress/ExerciseProgress.tsx` (`bestAt`), `mobile/src/components/progress/ExerciseProgressSheet.tsx` (`BEST_ORDER`)

- [ ] **Step 1: Add the fields**

In `types.ts`: `ProgressSet` gets

```ts
  /** The set's settings values (spec 26); absent for sets without */
  settings?: SetSettings | null;
```

and `ProgressExercise` gets

```ts
  /** Its settings, own or the library's (db/exerciseSettings); empty or absent for most */
  settings?: ExerciseSetting[];
```

with `import type { ExerciseSetting, SetSettings } from "../settings";`.

In `progressHistory.ts`: add `settings: workoutSetsTable.settings,` to the select, and `settings: parseSetSettings(r.settings),` to the new set object in the grouping loop (import `parseSetSettings` from `../workout/settings`).

- [ ] **Step 2: Write the failing records tests**

Add to `records.test.ts`. The file's `set(day, segs, p)` helper builds sets for exercise `"pull"`:

```ts
describe("records with settings", () => {
  const notch = { id: "notch", name: "Notch", type: "number" as const, unit: "notch", step: 1, harder: "higher" as const };
  const settingsOf = new Map([["pull", [notch]]]);
  const at = (day: string, n: number | null, reps: number) =>
    set(day, [{ reps }], n == null ? {} : { settings: { notch: n } });

  it("gives a setting PR for a harder notch or more reps at the same notch, never reps PRs", () => {
    const sets = [
      at("2025-12-01", 7, 5),
      at("2025-12-03", 7, 8),
      at("2025-12-05", 6, 12),
      at("2025-12-07", 8, 3),
    ];
    const { events, best } = records(sets, bands, null, settingsOf);
    expect(events.filter(e => e.type === "pr").map(e => [e.startedAt.slice(0, 10), e.kind])).toEqual([
      ["2025-12-07", "setting"],
      ["2025-12-03", "setting"],
    ]);
    const b = best.get("pull")!;
    expect(b.setting).toEqual({ values: { notch: 8 }, reps: 3, seconds: null, at: "2025-12-07T08:00:00.000Z" });
    expect(b.reps).toBeUndefined();
    expect(b.hold).toBeUndefined();
  });

  it("gives no PR for the first set with values after sets without, and no best before it", () => {
    const before = records([at("2025-12-01", null, 5)], bands, null, settingsOf);
    expect(before.best.get("pull")!.setting).toBeUndefined();
    const { events, best } = records([at("2025-12-01", null, 5), at("2025-12-03", 2, 5)], bands, null, settingsOf);
    expect(events.filter(e => e.type === "pr")).toEqual([]);
    expect(best.get("pull")!.setting?.values).toEqual({ notch: 2 });
  });

  it("still gives load PRs", () => {
    const sets = [
      set("2025-12-01", [{ reps: 5, loadKg: 5 }], { settings: { notch: 7 } }),
      set("2025-12-03", [{ reps: 5, loadKg: 10 }], { settings: { notch: 7 } }),
    ];
    const pr = records(sets, bands, null, settingsOf).events.find(e => e.type === "pr")!;
    expect(pr.kinds).toEqual(["load"]);
  });
});
```

Also update the `sharedRecords` test: it now passes a 4th argument `exercises` (`[]` keeps today's result) and must recompute when the exercises array changes:

```ts
    const exercises = [{ id: "pull", settings: null }];
    expect(sharedRecords(more, equipment, null, exercises)).not.toBe(sharedRecords(more, equipment, null));
```

Run: `npx jest src/workout/progress/__tests__/records.test.ts`
Expected: FAIL. `records` ignores the 4th argument and `Best.setting` doesn't exist.

- [ ] **Step 3: Implement the setting kind in `records.ts`**

- `export type PrKind = "load" | "setting" | "reps" | "band" | "hold";`
- `export const PR_ORDER: PrKind[] = ["load", "setting", "reps", "band", "hold"];`
- In `Best`, add `setting?: { values: SetSettings; reps: number | null; seconds: number | null; at: string };`
- Imports: `import { compareBySettings, hasAnyValue, type ExerciseSetting, type SetSettings } from "../settings";` and `import { exerciseSettings } from "../../db/exerciseSettings";`.
- `records` gets a 4th parameter `settingsOf: Map<string, ExerciseSetting[]> = new Map()`. Add a doc line: for an exercise with settings, the hardest set by its settings (then reps or seconds) is the "setting" kind and replaces reps and hold (spec 26).
- In the session loop, after `const all = …`:

```ts
    const settings = settingsOf.get(exerciseId) ?? [];
    const ranked = (x: Item) => ({ values: x.s.settings, work: x.v.anyReps ?? x.v.anySeconds });
```

  and change `tops` to:

```ts
    const tops: Record<PrKind, Item | null> = {
      load: top(x => x.v.kg, more),
      setting: settings.length
        ? all.reduce<Item | null>(
            (acc, x) => (acc == null || compareBySettings(ranked(x), ranked(acc), settings) > 0 ? x : acc),
            null
          )
        : null,
      // With settings, more reps at an easier notch isn't a record: the setting kind replaces these
      reps: settings.length ? null : top(x => x.v.reps, more),
      band: top(x => x.v.assist, (a, b) => a < b),
      hold: settings.length ? null : top(x => x.v.seconds, more),
    };
```

  After the `load` block, add:

```ts
    // A set without values doesn't count for the best (spec 26)
    const st = tops.setting && hasAnyValue(tops.setting.s.settings, settings) ? tops.setting : null;
    if (st) {
      const cur = b.setting && { values: b.setting.values, work: b.setting.reps ?? b.setting.seconds };
      const beats = !cur || compareBySettings(ranked(st), cur, settings) > 0;
      if (cur && beats) kinds.push("setting");
      if (beats)
        b.setting = {
          values: st.s.settings ?? {},
          reps: st.v.anyReps,
          seconds: st.v.anyReps == null ? st.v.anySeconds : null,
          at: startedAt,
        };
    }
```

- `sharedRecords` gets a 4th parameter `exercises: readonly { id: string; settings: string | null }[] = NO_EXERCISES`, with a module-level `const NO_EXERCISES: readonly { id: string; settings: string | null }[] = [];`. A literal `[]` default would be a new array on each call and break the cache's `===` check, which the existing test checks. Store it in `shared` and compare it with `===` like the others. Build the map when recomputing:

```ts
  const settingsOf = new Map(
    exercises.flatMap(e => {
      const s = exerciseSettings(e);
      return s.length ? [[e.id, s] as const] : [];
    })
  );
  shared = { sets, equipment, firstWorkoutAt, exercises, result: records(sets, bands, firstWorkoutAt, settingsOf) };
```

Run: `npx jest src/workout/progress/__tests__/records.test.ts`
Expected: PASS.

- [ ] **Step 4: Pass the exercises in, and fill the type errors**

- `useProgress.ts`: keep the loaded `exercises` array on `Raw` (for example `exerciseRows: exercises`) and call `sharedRecords(raw.loadedSets, raw.equipment, raw.firstWorkoutAt, raw.exerciseRows)`. In the `ProgressExercise` map add `settings: exerciseSettings(e),` (import from `../db/exerciseSettings`).
- `useNewPr.tsx`: add `cachedExercises()` to the `Promise.all` list, keep it on `Raw`, and pass it as the 4th argument.
- `format.ts`:
  - `PR_LABEL.setting = "Hardest set"`.
  - `headlineBest` becomes `PR_ORDER.find(k => best[k] != null) ?? null`.
  - `bestText` gets a **required** 4th parameter `settings: ExerciseSetting[]`, so tsc lists every caller. Today those are `ExerciseList.tsx:104`, `ExerciseProgress.tsx:325`, `ExerciseProgressSheet.tsx:124` and `NewPrCard.tsx:17-18`. Each passes the exercise's `settings ?? []` from `data.exercises` or the `ProgressExercise` it has (`NewPrCard` needs the exercise passed in; follow how it gets its name). Add this case:

```ts
  if (kind === "setting" && best.setting) {
    const { reps: r, seconds } = best.setting;
    const work = r != null ? ` × ${reps(r)}` : seconds != null ? ` ${seconds} s` : "";
    return `${capitalized(settingsText(settings, best.setting.values))}${work}`;
  }
```

  (`reps(n)` is the file's existing helper that gives "5 reps". Check its name and output first.) This gives "Notch 9 × 5 reps" and "Chair · Neck 15 s".
  - `ProgressEvent` (records.ts) gets `settings?: SetSettings | null`, and `base()` in `records` sets `settings: s.settings`, so an event carries the set's values.
  - `eventValue`: give `"setting"` the text `capitalized(settingsText(settings, e.settings))` plus its reps or seconds, the same way as `bestText`. Add the same required `settings` parameter. Its callers are `NewPrCard.tsx`, `LatestFeed.tsx:38` and `RecordCards.tsx:87`, and each passes that exercise's `settings ?? []`.
  - `src/workout/progress/__tests__/format.test.ts` calls `bestText` and `eventValue` with 3 arguments (about 10 calls). Add `[]` as the 4th argument to each.
- `ExerciseProgress.tsx` `bestAt`: add the `"setting"` case returning `best.setting?.at`, the same way the others do.
- `ExerciseProgressSheet.tsx`: `BEST_ORDER` becomes `["setting", "reps", "hold", "load", "band"]`.
- Run `npx tsc --noEmit -p .` and fix every remaining `Record<PrKind, …>` or switch that now misses `"setting"` the same way, with the setting text where a value is shown.

- [ ] **Step 5: Run the progress tests and the type check**

Run: `npx jest src/workout/progress src/achievements src/hooks`
Expected: PASS. Add a `format.test.ts` case for `bestText("setting", …)` with both example outputs above.
Run: `npx tsc --noEmit -p .`. Expected: clean.

- [ ] **Step 6: Commit**

For example "feat(progress): Count the hardest set by its settings" (`Changelog: Feature`).

---

### Task 6: The chart metric and the grid data

**Files:**
- Modify: `mobile/src/workout/progress/chart.ts`
- Test: `mobile/src/workout/progress/__tests__/chart.test.ts`
- Create: `mobile/src/workout/progress/settingsGrid.ts`
- Test: `mobile/src/workout/progress/__tests__/settingsGrid.test.ts`

- [ ] **Step 1: Write the failing chart tests**

Add to `chart.test.ts`, building `ProgressSet`s the way the file already does:

```ts
describe("setting metric", () => {
  const notch = { id: "notch", name: "Notch", type: "number" as const, unit: "notch", step: 1, harder: "higher" as const };
  const feet = { id: "feet", name: "Feet", type: "list" as const, options: [{ id: "bench", name: "Bench" }, { id: "chair", name: "Chair" }, { id: "floor", name: "Floor" }] };

  it("opens first for an exercise with settings and labels it after the first setting", () => {
    const ex = { ...exercise, settings: [notch] };
    const sets = [{ ...someSet, settings: { notch: 7 } }];
    expect(metricsFor(ex, sets)[0]).toBe("setting");
    expect(metricLabel("setting", ex)).toBe("Notch");
    expect(metricsFor(ex, [someSet])).not.toContain("setting");
  });

  it("plots each workout's hardest value: a number as itself, a list as its position", () => {
    const sets = [
      { ...someSet, setId: "a", workoutId: "w1", settings: { notch: 7 } },
      { ...someSet, setId: "b", workoutId: "w1", settings: { notch: 8 } },
    ];
    expect(sessionPoints(sets, "setting", new Map(), new Set(), new Set(), "bodyweight", [notch])[0]).toMatchObject({ value: 8, setId: "b" });
    const listed = [{ ...someSet, settings: { feet: "chair" } }];
    expect(sessionPoints(listed, "setting", new Map(), new Set(), new Set(), "bodyweight", [feet])[0].value).toBe(1);
    // Lower is harder: the point is the rank (−7 beats −8), so higher is better on the chart too
    const lower = { ...notch, harder: "lower" as const };
    expect(sessionPoints(sets, "setting", new Map(), new Set(), new Set(), "bodyweight", [lower])[0]).toMatchObject({ value: -7, setId: "a" });
  });
});
```

Use the file's own `exercise` / set builders in place of `exercise` and `someSet` (read the top of `chart.test.ts`).

- [ ] **Step 2: Implement the chart changes**

In `chart.ts`:
- `Metric` gets `"setting"`; `METRIC_LABEL.setting = "Setting"`.
- Add:

```ts
/** The toggle's label: the setting metric is named after the exercise's first setting. */
export const metricLabel = (m: Metric, exercise: ProgressExercise) =>
  m === "setting" && exercise.settings?.[0] ? exercise.settings[0].name : METRIC_LABEL[m];
```

- In `metricsFor`, first thing after `const out: Metric[] = [];`:

```ts
  // Spec 26: the first setting's hardest value per workout, opened first
  const first = exercise.settings?.[0];
  if (first && sets.some(s => settingRank(first, s.settings?.[first.id]) != null)) out.push("setting");
```

- `sessionPoints` gets a 7th parameter `settings: ExerciseSetting[] = []`. In the `values` map, first line:

```ts
      if (metric === "setting")
        return settings[0] ? settingRank(settings[0], s.settings?.[settings[0].id]) : null;
```

  The value stays the rank, so a lower-is-harder number is negative. The weekly best and the change colour then read the right way, and the axis shows it back as a positive number (Task 9 and `settingAxisText`).

- Imports: `settingRank`, `ExerciseSetting` from `../settings`.

Run: `npx jest src/workout/progress/__tests__/chart.test.ts`
Expected: PASS.

- [ ] **Step 3: Write the failing grid tests**

`settingsGrid.test.ts`:

```ts
import { describe, expect, it } from "@jest/globals";
import { settingsGrid } from "../settingsGrid";
import type { ProgressSet } from "../types";

const feet = { id: "feet", name: "Feet", type: "list" as const, options: [{ id: "bench", name: "Bench" }, { id: "chair", name: "Chair" }] };
const touch = { id: "touch", name: "Touch", type: "list" as const, options: [{ id: "nose", name: "Nose" }, { id: "chin", name: "Chin" }, { id: "neck", name: "Neck" }] };
const hold = (day: string, f: string, t: string, seconds: number): ProgressSet => ({
  setId: `${day}${f}${t}`, workoutId: day, exerciseId: "wall", startedAt: `${day}T08:00:00.000Z`, source: "app",
  segments: [{ kind: "full", side: "both", reps: null, seconds, loadKg: null, bands: [] }],
  settings: { feet: f, touch: t },
});

describe("settingsGrid", () => {
  it("is only for exactly 2 list settings", () => {
    expect(settingsGrid([], [feet])).toBeNull();
    expect(settingsGrid([], [feet, { id: "n", name: "N", type: "number", unit: "", step: 1, harder: "higher" }])).toBeNull();
  });

  it("fills each reached cell with its count and newest date, and marks the best", () => {
    const grid = settingsGrid(
      [hold("2025-12-01", "bench", "nose", 20), hold("2025-12-03", "bench", "nose", 25), hold("2025-12-05", "chair", "chin", 10), hold("2025-12-06", "bench", "neck", 30)],
      [feet, touch]
    )!;
    expect(grid.rows).toEqual(["Bench", "Chair"]);
    expect(grid.cols).toEqual(["Nose", "Chin", "Neck"]);
    expect(grid.cells).toContainEqual({ row: 0, col: 0, count: 2, lastAt: "2025-12-03T08:00:00.000Z" });
    expect(grid.best).toEqual({ row: 1, col: 1, text: "10 s" });
  });

  it("leaves out sets missing a value or with a removed option", () => {
    const grid = settingsGrid([hold("2025-12-01", "box", "nose", 20)], [feet, touch])!;
    expect(grid.cells).toEqual([]);
    expect(grid.best).toBeNull();
  });
});
```

Run: `npx jest src/workout/progress/__tests__/settingsGrid.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 4: Write `settingsGrid.ts`**

```ts
import { setValues } from "./assist";
import { compareBySettings, settingRank, type ExerciseSetting } from "../settings";
import type { ProgressSet } from "./types";

export type GridCell = { row: number; col: number; count: number; lastAt: string };
export type SettingsGridData = {
  /** The first setting's options, easiest first (top row) */
  rows: string[];
  /** The second setting's options, easiest first */
  cols: string[];
  cells: GridCell[];
  /** The hardest set's cell and its reps or seconds */
  best: { row: number; col: number; text: string } | null;
};

const workOf = (s: ProgressSet) => {
  const v = setValues(s.segments, new Map());
  return { work: v.anyReps ?? v.anySeconds, text: v.anyReps != null ? `${v.anyReps} reps` : v.anySeconds != null ? `${v.anySeconds} s` : "" };
};

/** Spec 26's grid, for an exercise with exactly 2 list settings; null otherwise. */
export const settingsGrid = (
  sets: ProgressSet[],
  settings: ExerciseSetting[]
): SettingsGridData | null => {
  if (settings.length !== 2) return null;
  const [a, b] = settings;
  if (a.type !== "list" || b.type !== "list") return null;
  const cells = new Map<string, GridCell>();
  let best: { s: ProgressSet; work: number | null; row: number; col: number } | null = null;
  for (const s of sets) {
    const row = settingRank(a, s.settings?.[a.id]);
    const col = settingRank(b, s.settings?.[b.id]);
    if (row == null || col == null) continue;
    const key = `${row}:${col}`;
    const cell = cells.get(key) ?? { row, col, count: 0, lastAt: s.startedAt };
    cell.count += 1;
    if (s.startedAt > cell.lastAt) cell.lastAt = s.startedAt;
    cells.set(key, cell);
    const { work } = workOf(s);
    if (!best || compareBySettings({ values: s.settings, work }, { values: best.s.settings, work: best.work }, settings) > 0)
      best = { s, work, row, col };
  }
  return {
    rows: a.options.map(o => o.name),
    cols: b.options.map(o => o.name),
    cells: [...cells.values()],
    best: best && { row: best.row, col: best.col, text: workOf(best.s).text },
  };
};
```

Run: `npx jest src/workout/progress`
Expected: PASS.

- [ ] **Step 5: Type-check and commit**

Run: `npx tsc --noEmit -p .`. `VALUE_FORMAT` and `CHANGE_FORMAT` in `ExerciseProgress.tsx`, and `CHANGE_UNIT` in `ExerciseProgressSheet.tsx:36`, are `Record<Metric, …>`. Give each a `setting` entry: `v => \`${Math.abs(v)}\``, the same change format as `reps`, and `""`. Task 9 overrides the format for the axis.
Commit, for example "feat(progress): Add the setting chart metric and grid data" (`Changelog: Feature`).

---

### Task 7: Logging: the strip, row chips and the set editor

**Files:**
- Create: `mobile/src/components/workout/SettingsStrip.tsx`
- Modify: `mobile/src/components/workout/ExerciseCard.tsx`
- Modify: `mobile/src/components/workout/SetEditor.tsx`
- Modify: `mobile/app/workout/[id].tsx`

No Jest tests here: the logic is in Tasks 1 and 4. Check on the emulator in Task 10.

- [ ] **Step 1: The strip component**

`SettingsStrip.tsx`: one row per setting. A number is `−` / value (or "—" when empty) / `+`, using `shiftNumber`, with `harderHelp(s)` in small grey text. A list is a row of option buttons (wrap if needed), the chosen one filled with the app's primary colour. Props:

```ts
type Props = {
  settings: ExerciseSetting[];
  values: SetSettings;
  onChange: (values: SetSettings) => void;
  /** Read-only on a finished workout */
  disabled?: boolean;
};
```

Style it like the card's other controls: the `P` text component, `Pressable` with `accessibilityRole="button"` and labels such as `"Notch, one more"` and `"Feet: Chair"`, `rounded-xl bg-[#3a3a39]` buttons, and the primary blue for the chosen option. Look at `StepStrip.tsx` and the `−` / `+` timed controls in `ExerciseCard.tsx` (`onShiftSeconds`) and copy their sizes.

- [ ] **Step 2: Screen state in `app/workout/[id].tsx`**

- Import `exerciseSettings`, `startSettings` and `plannedSettingsAt`, plus `setSessionPlannedSettings` and the `SetSettings` type.
- Next to `ghostsByExercise` (~line 796), add `settingsByWe`. Compute it **before** `ghostsByExercise`, because the ghosts use it:

```ts
  /** Spec 26: each exercise's settings and where its strip starts */
  const settingsByWe = useMemo(
    () =>
      new Map(
        detail.exercises.flatMap(we => {
          const settings = exerciseSettings(we.exercise);
          if (!settings.length) return [];
          const done = we.sets.filter(s => !s.warmup && !s.skipped).map(s => toDraft(s).settings);
          const last = (lastToCompare.get(we.id) ?? []).map(d => d.settings);
          return [[we.id, { settings, start: startSettings(settings, done, last) }] as const];
        })
      ),
    [detail.exercises, lastToCompare]
  );
```

  `lastToCompare` is the `Map<weId, SetDraft[]>` passed to the cards as `lastByExercise`. Check that it is defined above this point, and move the memo below it if it isn't.
- In `ghostsByExercise`, pass the start: `applyPlannedDrafts(rows, we.plannedDrafts, settingsByWe.get(we.id)?.start ?? null)`, and add `settingsByWe` to its deps.
- In `save` (~line 1481), before `confirmSet`, give a new work set without settings the strip's values. This covers ✓ on a row with no ghost:

```ts
      if (!draft.warmup && !draft.settings) {
        const values = stripValues(we);
        if (values) draft = { ...draft, settings: values };
      }
```

  (Make `draft` a `let` parameter copy.) `stripValues` is one helper, next to `settingsByWe`, that the save, the card and the editor all use. It reads the stored planned settings, so it works when the exercise has no ghost rows at all (a first-ever Belt bridge has null ghosts or none, see `src/workout/ghostValues.ts:34-40`):

```ts
  /** The strip's values: the first unticked row's stored settings, else where it starts */
  const stripValues = (we: SessionExercise): SetSettings | null => {
    const strip = settingsByWe.get(we.id);
    if (!strip) return null;
    const from = we.sets.filter(s => !s.warmup).length;
    return plannedSettingsAt(we.plannedDrafts, from) ?? strip.start;
  };
``` **Check** that the ghost index (logged work sets, skipped ones included) matches how `ExerciseCard` computes `row.ghostIndex` (`grep -n ghostIndex src/components/workout/ExerciseCard.tsx`). Use the same count everywhere in this task.
- The strip handler, added to `handlers`:

```ts
    onSettings: whenOpen((we: SessionExercise, values: SetSettings) =>
      guard(async () => {
        const from = we.sets.filter(s => !s.warmup).length;
        const count = ghostsByExercise.get(we.id)?.length ?? from + 1;
        setSessionPlannedSettings(we.id, from, Math.max(count, from + 1), values);
        reload();
      })
    ),
```

  Match `whenOpen` and `guard` to how the other handlers use them.
- Pass `settingsByExercise` to the card list, next to `ghostsByExercise={ghostsByExercise}` (~line 2366). Build it as a `Map<weId, { settings; values }>` with `values = stripValues(we)`, so the card shows exactly what `save` will use.
- `SetEditor` (~line 2588): pass `settings={settingsByWe.get(editing.we.id)?.settings}` and `startSettings={editing.setId ? (editing.draft?.settings ?? {}) : (editing.draft?.settings ?? stripValues(editing.we) ?? undefined)}`. A logged set from before the settings existed must not get today's strip values stamped on it: it starts empty, and saving it keeps `{}`, which is stored as null.

- [ ] **Step 3: The card**

In `ExerciseCard.tsx`:
- `CardHandlers` gets `/** The settings strip (spec 26): every set not ticked yet takes these values */ onSettings: (we: SessionExercise, values: SetSettings) => void;`.
- The list's props get `settingsByExercise: Map<string, { settings: ExerciseSetting[]; values: SetSettings }>`, threaded to each card like `ghostsByExercise`.
- Header (~line 1152), under the target line `<P>`: when the exercise has settings, show `<SettingsStrip values={values}>` with the map's `values`. Hide it on a skipped card. It is disabled when `!editable`. `onChange={v => h.onSettings(we, v)}`.
- Target line: after the existing text, when `lastTimeText(settings, lastWork.map(d => d.settings))` is not null, append ` · ${that}`. This gives "3 × 5 reps · last time notch 7". `lastWork` is the card's `lastByExercise.get(we.id)`.
- Set rows (~line 512): when the exercise has settings and `shown?.settings` has any value, render the chips text `settingsText(settings, shown.settings)` before the reps or seconds text. Use a small rounded chip (`rounded-md bg-[#3a3a39] px-1.5`), one per setting value, split on the settings rather than the joined text. Thread `settings` down to the row component as a prop.

- [ ] **Step 4: The set editor**

In `SetEditor.tsx`:
- New props: `settings?: ExerciseSetting[]` and `startSettings?: SetSettings`.
- State: `const [settingValues, setSettingValues] = useState<SetSettings>(() => initial?.settings ?? startSettings ?? {});`
- Render `<SettingsStrip settings={settings} values={settingValues} onChange={setSettingValues} />` at the top of the editor body when `settings?.length`.
- Put the values inside the editor's own `draft()` builder (`SetEditor.tsx:473`), so every exit gets them, and so does the swipe-close check `isChanged(opened, draft())` on line 476. A change to only a setting is then saved on swipe-close too:

```ts
  const draft = (): SetDraft => ({
    ...toDraft(state),
    ...(kind === "reps" ? { style } : {}),
    ...(settings?.length ? { settings: settingValues } : {}),
  });
```

  `settingValues` must be declared above this line, so `opened` captures the start values. Check that `draftSnapshot` / `isChanged` compare the `settings` field. If they only compare segments and style, add `settings` to them and add a case to their test (`src/workout/__tests__/draftChanged.test.ts`).

- [ ] **Step 5: Check types and lint**

Run: `npx tsc --noEmit -p .` and `npx eslint src/components/workout/SettingsStrip.tsx src/components/workout/ExerciseCard.tsx src/components/workout/SetEditor.tsx app/workout/[id].tsx`
Expected: no new problems.
Run: `npx jest src/workout src/components`. Expected: PASS.

- [ ] **Step 6: Commit**

For example "feat(workout): Log exercise settings from the card strip" (`Changelog: Feature`).

---

### Task 8: Setting up: the Settings section and the setting sheet

**Files:**
- Create: `mobile/src/components/exercises/SettingSheet.tsx`
- Modify: `mobile/src/components/exercises/ExerciseForm.tsx`
- Modify: `mobile/src/workout/exerciseFormSteps.ts` (`ChangedFields`, `changedPages`) and its test
- Modify: `mobile/src/db/exercises.ts` (`ExerciseInput`, `toColumns`, new `hasLoggedSets`)

- [ ] **Step 1: The changed dot, test first**

In `src/workout/__tests__/exerciseFormSteps.test.ts`, add `settings: false` to the `none` fixture (line 4), then add: `changedPages({ ...none, settings: true }).logging` is `true`. Run it and see it fail. Then add `settings: boolean` to `ChangedFields` and `|| c.settings` to `logging` in `changedPages`. Run it and see it pass.

- [ ] **Step 2: Save the list**

In `src/db/exercises.ts`:
- `ExerciseInput` gets `/** Spec 26: stored only when given, so an untouched library exercise keeps using the library's */ settings?: ExerciseSetting[];`
- `toColumns`: take `settings` out of `rest` and add `...(settings && { settings: JSON.stringify(settings) }),`.
- Add:

```ts
/** Whether any set was ever logged for the exercise: removing a setting asks first then */
export const hasLoggedSets = async (exerciseId: string) =>
  (
    await db
      .select({ id: workoutSetsTable.id })
      .from(workoutSetsTable)
      .innerJoin(workoutExercisesTable, eq(workoutExercisesTable.id, workoutSetsTable.workoutExerciseId))
      .where(eq(workoutExercisesTable.exerciseId, exerciseId))
      .limit(1)
  ).length > 0;
```

Add a case to `src/db/__tests__/createExerciseDb.test.ts`: create with `settings: [notch]`, then read the row back and expect `settings` to be the JSON. Without `settings`, expect it to be null.

- [ ] **Step 3: The setting sheet**

`SettingSheet.tsx` is a bottom sheet over the form. First check how `ExerciseForm` already opens anything on top of itself, and whether `src/components/ui/Sheet.tsx` supports a second sheet. If neither does, use React Native `Modal` (`transparent`, `animationType="slide"`) styled like the app's sheets. Props:

```ts
type Props = {
  /** null adds a new one */
  setting: ExerciseSetting | null;
  onDone: (setting: ExerciseSetting) => void;
  /** Absent while adding */
  onRemove?: () => void;
  onClose: () => void;
};
```

Contents, top to bottom:
- Name (`Field`).
- While adding only: a Number / List `SlidingTabs`.
- Number: Unit (`Field`), Step (`Field`, decimal keyboard, parse with `Number`), Higher / Lower is harder (`SlidingTabs`).
- List: the options from easiest to hardest in a `Sortable.Grid columns={1}` from `react-native-sortables` (as in `src/components/calendar/addSheet/AllPresetsView.tsx`). Each option is a `TextInput` renamed in place, with a remove button, and the last one is labelled "hardest". "＋ Add a step" goes under the list.
- Remove setting at the bottom, when `onRemove` is given.
- Done: disabled until `validSetting(draft)`.

New ids: `newId()` from `src/db/ids` for the setting and for each new option. Never change the id of an existing one.

- [ ] **Step 4: The Settings section**

In `ExerciseForm.tsx`:
- `start.settings = initial ? exerciseSettings(initial) : []`, and `const [settings, setSettings] = useState<ExerciseSetting[]>(start.settings);`.
- `changed.settings = JSON.stringify(settings) !== JSON.stringify(start.settings)`.
- In `save`, pass `settings` into `onSave`'s input when `!editing ? settings.length > 0 : changed!.settings`, and leave it out otherwise.
- Under the Load `Section` on the logging page, add `<Section title="Settings" help="Something else you change to make it harder, like a belt notch or a box height. Up to 2." changed={changed?.settings} onUndo={() => setSettings(start.settings)}>`. Each setting is a row (name, `settingSummary(s)`) in a `Sortable.Grid columns={1}` for drag-to-reorder. Tapping a row opens the sheet with it. "＋ Add a setting" shows while `settings.length < MAX_SETTINGS` and opens the sheet with `null`.
- Remove: if `editing && (await hasLoggedSets(initial!.id))`, `Alert.alert("Remove this setting?", "Old sets keep their values but won't show them.", [Cancel, Remove (destructive)])`. Otherwise remove straight away.

- [ ] **Step 5: Check and commit**

Run: `npx jest src/workout src/db` and `npx tsc --noEmit -p .` and `npx eslint src/components/exercises/SettingSheet.tsx src/components/exercises/ExerciseForm.tsx src/db/exercises.ts`
Expected: PASS, clean.
Commit, for example "feat(exercises): Set up exercise settings in the form" (`Changelog: Feature`).

---

### Task 9: Progress page: metric label, axis, grid and best

**Files:**
- Create: `mobile/src/components/progress/SettingsGrid.tsx`
- Modify: `mobile/src/components/progress/ExerciseProgress.tsx`

- [ ] **Step 1: The grid component**

`SettingsGrid.tsx` takes `{ grid: SettingsGridData; width: number }`. Draw a header row of `grid.cols`, then one row per `grid.rows` entry (easiest at the top) with its label on the left. Each cell is a rounded square:
- A reached cell is filled with the primary blue. Its opacity runs from 0.35 for the oldest `lastAt` to 1 for the newest: rank the reached cells by `lastAt`.
- An empty cell is `#3a3a39`.
- The best cell has a yellow (`#FFD60A`) border and `grid.best.text` inside.

Give it an accessibility label per cell, such as "Chair, Neck: done 3 times, last 5 Dec".

- [ ] **Step 2: Wire the page**

In `ExerciseProgress.tsx`:
- Chips: `label: metricLabel(m, exercise)` in place of `METRIC_LABEL[m]`.
- Points: pass `exercise.settings ?? []` as the 7th argument to `sessionPoints`.
- Readout detail for `"setting"`: the set's `settingsText(exercise.settings, best.settings)` + " · " + the existing `readoutSet(…)` text.
- Format: when `metric === "setting"`, `format={v => settingAxisText(exercise.settings![0], v)}` and `whole={exercise.settings![0].type === "list"}`.
- Grid: `const grid = metric === "setting" ? settingsGrid(sets, exercise.settings ?? []) : null;`. When `grid` is set, render `<SettingsGrid grid={grid} width={chartWidth} />` in place of `<ProgressChart … />`, inside the same card.
- Best: Task 5 already passes the settings to `bestText`. Check that an exercise with settings shows "Hardest set" with its date, and no "Most reps" or "Longest hold".

- [ ] **Step 3: Check and commit**

Run: `npx tsc --noEmit -p .`, `npx eslint src/components/progress/SettingsGrid.tsx src/components/progress/ExerciseProgress.tsx`, and `npx jest src/workout/progress`
Expected: clean, PASS.
Commit, for example "feat(progress): Show settings in the exercise chart and grid" (`Changelog: Feature`).

---

### Task 10: Full check and the emulator test

- [ ] **Step 1: The whole suite**

Run: `npx jest` (all), `npx tsc --noEmit -p .`, `npx eslint src app`
Expected: Jest all pass, tsc clean, ESLint only the 12 problems it already had.

- [ ] **Step 2: On the emulator**

The Pixel_9 emulator (`emulator-5554`) runs the impulse.dev build. Start Metro (`npx expo start --dev-client`) if it isn't running. Then run `adb reverse tcp:8081 tcp:8081` and open `exp+impulse://expo-development-client/?url=http%3A%2F%2Flocalhost%3A8081`. Never tap the floating workout bubble: it opens the preview app. The migration runs on launch. Check that the app starts without a migration error.

Walk through the spec's Testing list, taking screenshots with `adb exec-out screencap -p`:
1. Add Belt bridge to a workout. The strip shows "Notch —" with − / +. Press + up to 7 and tick a set: the row shows "notch 7 · 5 reps".
2. Change the notch to 8 mid-exercise. The unticked rows show notch 8, and the ticked one keeps 7.
3. Close the app (`adb shell am force-stop impulse.dev`, then relaunch with the deep link) and check the strip and rows still show 8.
4. Finish the workout. On the exercise's progress page, check the best is "Notch 8 × … reps" and the chart opens on "Notch".
5. Log a Wall bridge with Feet and Touch on two days at different combinations. Its progress page shows the grid with the best marked.
6. Edit Wall bridge: remove Feet (confirm the alert), add a number setting "Feet" in cm, drag it first, and save. Log again. Old sets show "—" for it, and the chart takes over from the grid.

- [ ] **Step 3: One review, then report**

Dispatch one review of the whole branch against the spec (the user wants a single review at the end). Fix what it finds, re-run Step 1, and commit. Report back with the screenshots.
