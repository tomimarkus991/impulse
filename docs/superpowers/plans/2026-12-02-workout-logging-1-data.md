# Workout Logging 1/3: Data Foundation and Snapshot v2 — Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers-extended-cc:subagent-driven-development (if subagents available) or superpowers-extended-cc:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the workout data model (equipment, exercises, templates, workouts, sets, segments) to the phone's SQLite, with integrity-safe data functions, the exercise seed, backup/snapshot v2, and an API that stores the v2 body as-is.

**Architecture:** New drizzle tables with UUID text ids live next to `event` and `preset`. Every write goes through a function in `mobile/src/db/*.ts` that does its own cleanup in one transaction and then reports the change. The backup format becomes v2 (v1 still parses). The API keeps writing events/presets to their tables and stores the whole raw body in a new `snapshot` jsonb table, which `GET` returns.

**Tech Stack:** Expo SDK 57, expo-sqlite + drizzle-orm 0.41, expo-crypto (new), Jest (jest-expo, `@jest/globals`); Spring Boot 4.1 (Jackson 3, `tools.jackson.*`), Postgres, Flyway, JdbcTemplate, Testcontainers.

**Spec:** `docs/superpowers/specs/2026-12-02-workout-logging-design.md` (§1, §3 "Seed", §5, §6). Plans 2 (equipment, exercise library, template editor UI) and 3 (live session) build on this one.

**Not in this plan:** any new screen. After this plan the app looks the same, but it has the tables, the seed and v2 backups, and the event/preset changes from the spec.

---

## Conventions for every task

- Paths are relative to the repo root `impulse/`. Run app commands from `mobile/`, API commands from `api/`.
- Mobile tests import from `@jest/globals`. Run one file: `npx jest <path> --watchAll=false`. Pure modules must not import `app/_layout` (it opens the database).
- Format touched mobile files: `npx prettier --write --trailing-comma es5 --print-width 100 --arrow-parens avoid <files>`.
- Typecheck: `npx tsc --noEmit` from `mobile/`. Expected: no output.
- API tests: `./mvnw test -Dtest=<Class>` from `api/` (Docker must be running for Testcontainers).
- **Dependencies:** `mobile/node_modules` is incomplete on this machine (no drizzle-orm). Run `npm install` in `mobile/` before Task 1.
- **Branch first:** the repo is on `main`. Before Task 1: `git switch -c feat/workout-logging-data`.
- Commits go through the user's `commit` skill. Format: `type(scope): Capitalised subject of 3+ words`. The body's last line is `Changelog: <Feature|Fix|Refactor|Test|Docs|Chore>`. Never add a Co-authored-by trailer.

## File structure (after this plan)

```
mobile/
  src/db/schema.ts              # modified: event.presetId, preset.archived, 7 new tables
  src/db/types.ts               # modified: Select/Create types for new tables
  src/db/ids.ts                 # new: newId() via expo-crypto
  src/db/events.ts              # new: deleteEvent()
  src/db/presets.ts             # modified: deletePreset archives or cleans up; archivePreset
  src/db/equipment.ts           # new: CRUD + archive-or-delete
  src/db/exercises.ts           # new: CRUD + archive-or-delete
  src/db/templates.ts           # new: template_item CRUD
  src/db/workouts.ts            # new: deleteWorkout(), hasWorkoutsForPreset()
  src/db/seed/exercises.json    # new: seed list with fixed UUIDs
  src/db/seed/seedExercises.ts  # new: kv-guarded seed
  src/workout/totalKg.ts        # new, pure
  src/workout/restTimerStore.ts # new: kv-stored rest timer (clear only; plan 3 extends)
  src/workout/__tests__/totalKg.test.ts
  src/utils/presets.ts          # modified: visiblePresets() filter for archived
  src/backup/backup.ts          # modified: v2 format, v1 accepted
  src/backup/__tests__/backup.test.ts  # modified
  src/backup/fileBackup.ts      # modified: restore all tables, cancel rest timer hook, reseed after v1
  src/sync/localSnapshot.ts     # modified: reads all tables
  src/drizzle/0010_workout_logging.sql  # generated
  app/_layout.tsx               # modified: seed exercises after presets
  src/components/calendar/addSheet/AddSheet.tsx      # modified: presetId on insert, deleteEvent on undo, hide archived
  src/components/calendar/event/EditEventModal.tsx   # modified: deleteEvent
  src/components/calendar/addSheet/EditPresetsView.tsx / AllPresetsView.tsx  # modified: hide archived
api/
  src/main/resources/db/migration/V2__snapshot_body.sql  # new
  src/main/java/com/impulse/api/repository/SnapshotBodyRepository.java  # new (JdbcTemplate)
  src/main/java/com/impulse/api/service/SnapshotValidationException.java  # new
  src/main/java/com/impulse/api/service/SnapshotService.java  # modified
  src/main/java/com/impulse/api/controller/SnapshotController.java  # modified: JsonNode in/out
  src/main/java/com/impulse/api/controller/GlobalExceptionHandler.java  # modified
  src/main/java/com/impulse/api/dto/SnapshotDto.java  # modified: version 1..2
  src/main/java/com/impulse/api/config/SnapshotSizeFilter.java  # modified: 20 MB
  src/test/java/com/impulse/api/controller/SnapshotControllerTest.java  # modified
```

---

### Task 1: Schema, types, ids and migration

**Files:**
- Modify: `mobile/src/db/schema.ts`
- Modify: `mobile/src/db/types.ts`
- Create: `mobile/src/db/ids.ts`
- Generated: `mobile/src/drizzle/0010_workout_logging.sql`, `mobile/src/drizzle/meta/*`, `mobile/src/drizzle/migrations.js`

- [ ] **Step 1: Install expo-crypto**

Run (from `mobile/`): `npx expo install expo-crypto`
Expected: `package.json` gains `"expo-crypto": "~57.x"`.

- [ ] **Step 2: Replace `mobile/src/db/schema.ts`**

```ts
import { int, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const eventsTable = sqliteTable("event", {
  id: int().primaryKey({ autoIncrement: true }),
  color: text().notNull(),
  locked: int({ mode: "boolean" }),
  start: text().notNull(),
  end: text().notNull(),
  title: text().notNull(),
  // Set when the event was created from a preset. Null for older events (title fallback)
  presetId: int(),
});

export const presetsTable = sqliteTable("preset", {
  id: int().primaryKey({ autoIncrement: false }),
  title: text().notNull(),
  color: text().notNull(),
  locked: int({ mode: "boolean" }).default(false),
  // Pinned presets show as tiles in the add sheet, ordered by position
  pinned: int({ mode: "boolean" }).notNull().default(false),
  position: int().notNull().default(0),
  // Presets with workout history are archived instead of deleted
  archived: int({ mode: "boolean" }).notNull().default(false),
});

export const equipmentTable = sqliteTable("equipment", {
  id: text().primaryKey(),
  type: text().notNull().default("band"),
  name: text().notNull(),
  brand: text(),
  strength: text().notNull(), // light | medium | heavy | extra_heavy
  color: text().notNull(),
  image: text().notNull(), // band-thin | band-medium | band-thick | band-extra-thick
  assistKg: real(),
  position: int().notNull().default(0),
  archived: int({ mode: "boolean" }).notNull().default(false),
});

export const exercisesTable = sqliteTable("exercise", {
  id: text().primaryKey(),
  name: text().notNull(),
  kind: text().notNull(), // reps | time | duration
  perSide: int({ mode: "boolean" }).notNull().default(false),
  loadStyle: text().notNull().default("bodyweight"), // bodyweight | external
  pattern: text().notNull(),
  areas: text().notNull().default("[]"), // JSON array of body areas
  archived: int({ mode: "boolean" }).notNull().default(false),
});

export const templateItemsTable = sqliteTable("template_item", {
  id: text().primaryKey(),
  presetId: int().notNull(),
  exerciseId: text().notNull(),
  position: int().notNull(),
  section: text().notNull().default("main"), // warmup | main | accessory
  supersetGroup: text(),
  sets: int().notNull(),
  targetMin: int(),
  targetMax: int(),
  restSec: int(),
  note: text(),
});

export const workoutsTable = sqliteTable("workout", {
  id: text().primaryKey(),
  eventId: int().unique(),
  presetId: int(),
  status: text().notNull(), // active | finished | cancelled
  startedAt: text().notNull(),
  finishedAt: text(),
  bodyweightKg: real(),
  programLabel: text(),
  note: text(),
});

export const workoutExercisesTable = sqliteTable("workout_exercise", {
  id: text().primaryKey(),
  workoutId: text().notNull(),
  exerciseId: text().notNull(),
  position: int().notNull(),
  section: text().notNull().default("main"),
  supersetGroup: text(),
  plannedSets: int().notNull().default(0),
  targetMin: int(),
  targetMax: int(),
  restSec: int(),
  status: text().notNull(), // planned | skipped | added
  note: text(),
});

export const workoutSetsTable = sqliteTable("workout_set", {
  id: text().primaryKey(),
  workoutExerciseId: text().notNull(),
  position: int().notNull(),
  warmup: int({ mode: "boolean" }).notNull().default(false),
  completedAt: text().notNull(),
});

export const workoutSetSegmentsTable = sqliteTable("workout_set_segment", {
  id: text().primaryKey(),
  workoutSetId: text().notNull(),
  position: int().notNull(),
  kind: text().notNull().default("full"), // full | partial | negative
  side: text().notNull().default("both"), // both | left | right
  reps: int(),
  seconds: int(),
  loadKg: real(),
  bands: text().notNull().default("[]"), // JSON [{ equipmentId, wraps }]
  totalKg: real(),
});
```

- [ ] **Step 3: Replace `mobile/src/db/types.ts`**

```ts
import {
  equipmentTable,
  eventsTable,
  exercisesTable,
  presetsTable,
  templateItemsTable,
  workoutExercisesTable,
  workoutSetSegmentsTable,
  workoutSetsTable,
  workoutsTable,
} from "./schema";

export type SelectEvent = typeof eventsTable.$inferSelect;
export type CreateEvent = typeof eventsTable.$inferInsert;

export type SelectPreset = typeof presetsTable.$inferSelect;
export type CreatePreset = typeof presetsTable.$inferInsert;

export type SelectEquipment = typeof equipmentTable.$inferSelect;
export type SelectExercise = typeof exercisesTable.$inferSelect;
export type SelectTemplateItem = typeof templateItemsTable.$inferSelect;
export type SelectWorkout = typeof workoutsTable.$inferSelect;
export type SelectWorkoutExercise = typeof workoutExercisesTable.$inferSelect;
export type SelectWorkoutSet = typeof workoutSetsTable.$inferSelect;
export type SelectWorkoutSetSegment = typeof workoutSetSegmentsTable.$inferSelect;

export type ExerciseKind = "reps" | "time" | "duration";
export type LoadStyle = "bodyweight" | "external";
export type Section = "warmup" | "main" | "accessory";
export type WorkoutStatus = "active" | "finished" | "cancelled";
export type WorkoutExerciseStatus = "planned" | "skipped" | "added";
export type SegmentKind = "full" | "partial" | "negative";
export type Side = "both" | "left" | "right";
export type BandUse = { equipmentId: string; wraps: 1 | 2 };

export const PATTERNS = [
  "vertical_pull",
  "horizontal_pull",
  "vertical_push",
  "horizontal_push",
  "straight_arm",
  "arms",
  "legs",
  "core",
  "wrist_forearm",
  "mobility",
  "cardio",
] as const;
export type Pattern = (typeof PATTERNS)[number];

export const AREAS = [
  "wrist",
  "fingers",
  "elbow",
  "shoulder",
  "trapezius_neck",
  "lower_back",
  "knee",
  "ankle",
] as const;
export type Area = (typeof AREAS)[number];
```

- [ ] **Step 4: Create `mobile/src/db/ids.ts`**

```ts
import { randomUUID } from "expo-crypto";

/** Id for every new-style table row. UUIDs survive restores, imports and other devices. */
export const newId = () => randomUUID();
```

- [ ] **Step 5: Generate the migration**

Run (from `mobile/`): `npx drizzle-kit generate --name workout_logging`
Expected: `src/drizzle/0010_workout_logging.sql` with seven `CREATE TABLE` statements, `ALTER TABLE \`event\` ADD \`presetId\` integer;`, `ALTER TABLE \`preset\` ADD \`archived\` integer DEFAULT false NOT NULL;`, and a unique index on `workout.eventId`. `migrations.js` imports `m0010`. Open the SQL and check that it doesn't recreate `event` or `preset` (a `__new_event` table copy would mean the generator saw a type change; stop and investigate if so).

- [ ] **Step 6: Typecheck and run all tests**

Run: `npx tsc --noEmit && npx jest --watchAll=false`
`$inferSelect` makes the new columns required keys, so tsc first reports every place that builds a `SelectEvent`/`SelectPreset` without them. Fix each one:
- `mobile/src/backup/backup.ts:50`: `parseEvent` returns `{ …, presetId: typeof value.presetId === "number" ? value.presetId : null }` (destructure `presetId` with the others).
- `mobile/src/backup/backup.ts:62-69`: `parsePreset` returns `archived: value.archived === true` (destructure `archived`).
- Test literals: add `presetId: null` to every event literal and `archived: false` to every preset literal in `src/backup/__tests__/backup.test.ts`, `src/utils/__tests__/presets.test.ts`, `src/utils/__tests__/mergeEventsByDay.test.ts` and `src/notifications/__tests__/digest.test.ts`. In `backup.test.ts`, also add `archived: false` to the expected preset in "fills defaults for optional fields".

Rerun. Expected: no tsc output and all tests pass. Task 3 rewrites `backup.ts` later; these two lines only keep it compiling until then.

- [ ] **Step 7: Smoke-test the migration on the device**

Run: `npm run android`, open the app.
Expected: the calendar loads with the existing events and presets (the migration ran). If `useMigrations` errors, the red screen names the failing statement.

- [ ] **Step 8: Commit** (via `/commit`), e.g. `feat(mobile): Add workout logging tables` with `Changelog: Feature`.

---

### Task 2: `totalKg` (pure)

**Files:**
- Create: `mobile/src/workout/totalKg.ts`
- Test: `mobile/src/workout/__tests__/totalKg.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "@jest/globals";
import { recomputeTotals, totalKg } from "../totalKg";

describe("totalKg", () => {
  it("adds added load to bodyweight for bodyweight exercises", () => {
    expect(totalKg("bodyweight", 80, 14)).toBe(94);
  });

  it("is bodyweight alone when there is no added load", () => {
    expect(totalKg("bodyweight", 80, null)).toBe(80);
  });

  it("is null when bodyweight is unknown", () => {
    expect(totalKg("bodyweight", null, 14)).toBeNull();
  });

  it("is the held load for external exercises, ignoring bodyweight", () => {
    expect(totalKg("external", 80, 12)).toBe(12);
    expect(totalKg("external", 80, null)).toBeNull();
  });
});

describe("recomputeTotals", () => {
  it("recomputes only bodyweight-style segments with the new bodyweight", () => {
    const segments = [
      { id: "a", loadKg: 10, loadStyle: "bodyweight" as const },
      { id: "b", loadKg: 12, loadStyle: "external" as const },
    ];

    expect(recomputeTotals(segments, 75)).toEqual([{ id: "a", totalKg: 85 }]);
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx jest src/workout/__tests__/totalKg.test.ts --watchAll=false`
Expected: FAIL, "Cannot find module '../totalKg'".

- [ ] **Step 3: Implement `mobile/src/workout/totalKg.ts`**

```ts
import type { LoadStyle } from "../db/types";

/**
 * Total load of a segment when it is logged. Band assistance is not subtracted.
 * Bodyweight style: bodyweight + added load (null when bodyweight is unknown).
 * External style: the held load.
 */
export const totalKg = (
  loadStyle: LoadStyle,
  bodyweightKg: number | null,
  loadKg: number | null
): number | null => {
  if (loadStyle === "external") return loadKg;
  if (bodyweightKg == null) return null;
  return bodyweightKg + (loadKg ?? 0);
};

/** New totals for a session's segments after its bodyweight is edited. */
export const recomputeTotals = (
  segments: { id: string; loadKg: number | null; loadStyle: LoadStyle }[],
  bodyweightKg: number | null
) =>
  segments
    .filter(s => s.loadStyle === "bodyweight")
    .map(s => ({ id: s.id, totalKg: totalKg("bodyweight", bodyweightKg, s.loadKg) }));
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx jest src/workout/__tests__/totalKg.test.ts --watchAll=false`
Expected: PASS (5 tests).

- [ ] **Step 5: Commit** (`feat(mobile): Add total load calculation`, `Changelog: Feature`).

---

### Task 3: Backup format v2

**Files:**
- Modify: `mobile/src/backup/backup.ts`
- Test: `mobile/src/backup/__tests__/backup.test.ts`

The backup gains seven lists. v1 files still parse: the lists are empty and the new fields get defaults. Each new row is checked for its required fields, the same way events and presets are today.

- [ ] **Step 1: Write the failing tests** (append to `backup.test.ts`, and change the "a newer version" case in the existing `it.each` to version `3`)

```ts
import type {
  SelectEquipment,
  SelectExercise,
  SelectTemplateItem,
  SelectWorkout,
  SelectWorkoutExercise,
  SelectWorkoutSet,
  SelectWorkoutSetSegment,
} from "../../db/types";
import { emptyWorkoutData } from "../backup";

const workoutData = {
  equipment: [
    {
      id: "eq1", type: "band", name: "Gornation heavy", brand: "Gornation", strength: "heavy",
      color: "#22c55e", image: "band-thick", assistKg: null, position: 0, archived: false,
    } satisfies SelectEquipment,
  ],
  exercises: [
    {
      id: "ex1", name: "Pull-up", kind: "reps", perSide: false, loadStyle: "bodyweight",
      pattern: "vertical_pull", areas: '["elbow","shoulder"]', archived: false,
    } satisfies SelectExercise,
  ],
  templateItems: [
    {
      id: "ti1", presetId: 2, exerciseId: "ex1", position: 0, section: "main", supersetGroup: null,
      sets: 3, targetMin: 6, targetMax: 8, restSec: 180, note: null,
    } satisfies SelectTemplateItem,
  ],
  workouts: [
    {
      id: "w1", eventId: 7, presetId: 2, status: "finished", startedAt: "2026-10-09T08:00:00.000Z",
      finishedAt: "2026-10-09T09:10:00.000Z", bodyweightKg: 80, programLabel: null, note: null,
    } satisfies SelectWorkout,
  ],
  workoutExercises: [
    {
      id: "we1", workoutId: "w1", exerciseId: "ex1", position: 0, section: "main",
      supersetGroup: null, plannedSets: 3, targetMin: 6, targetMax: 8, restSec: 180,
      status: "planned", note: null,
    } satisfies SelectWorkoutExercise,
  ],
  workoutSets: [
    {
      id: "s1", workoutExerciseId: "we1", position: 0, warmup: false,
      completedAt: "2026-10-09T08:20:00.000Z",
    } satisfies SelectWorkoutSet,
  ],
  workoutSetSegments: [
    {
      id: "g1", workoutSetId: "s1", position: 0, kind: "full", side: "both", reps: 8,
      seconds: null, loadKg: 14, bands: "[]", totalKg: 94,
    } satisfies SelectWorkoutSetSegment,
  ],
};

describe("backup v2", () => {
  it("round-trips all workout tables", () => {
    const backup = createBackup([event], [preset], now, workoutData);

    expect(backup.version).toBe(2);
    expect(parseBackup(JSON.stringify(backup))).toEqual(backup);
  });

  it("reads a v1 file into the v2 shape with empty workout lists", () => {
    const text = JSON.stringify({
      app: "impulse",
      version: 1,
      events: [{ ...event, presetId: undefined }],
      presets: [{ ...preset, archived: undefined }],
    });

    const backup = parseBackup(text);

    expect(backup.sourceVersion).toBe(1);
    expect(backup.events[0].presetId).toBeNull();
    expect(backup.presets[0].archived).toBe(false);
    expect({ ...backup, events: [], presets: [] }).toMatchObject(emptyWorkoutData());
  });

  it.each([
    ["exercises", "exercise 1 has no name", { ...workoutData.exercises[0], name: 5 }],
    ["workouts", "workout 1 has an invalid startedAt", { ...workoutData.workouts[0], startedAt: "x" }],
    ["workoutSets", "set 1 has no workoutExerciseId", { ...workoutData.workoutSets[0], workoutExerciseId: null }],
  ])("rejects bad %s rows", (key, message, row) => {
    const backup = createBackup([event], [preset], now, { ...workoutData, [key]: [row] });

    expect(() => parseBackup(JSON.stringify(backup))).toThrow(new RegExp(message, "i"));
  });

  it("rejects a v2 file missing a workout list", () => {
    const backup: Record<string, unknown> = { ...createBackup([event], [preset], now, workoutData) };
    delete backup.workoutSets;

    expect(() => parseBackup(JSON.stringify(backup))).toThrow(BackupError);
  });
});
```

In the existing tests: `createBackup([event], [preset], now)` keeps working (the 4th argument defaults to `emptyWorkoutData()`). The existing round-trip test now expects `version: 2` and `sourceVersion: 2` through `toEqual(backup)`, so it needs no change.

- [ ] **Step 2: Run to verify they fail**

Run: `npx jest src/backup --watchAll=false`
Expected: FAIL. `emptyWorkoutData` is not exported, and the version is 1.

- [ ] **Step 3: Rewrite `mobile/src/backup/backup.ts`**

```ts
import type {
  SelectEquipment,
  SelectEvent,
  SelectExercise,
  SelectPreset,
  SelectTemplateItem,
  SelectWorkout,
  SelectWorkoutExercise,
  SelectWorkoutSet,
  SelectWorkoutSetSegment,
} from "../db/types";

export const BACKUP_APP = "impulse";
export const BACKUP_VERSION = 2;

export type WorkoutData = {
  equipment: SelectEquipment[];
  exercises: SelectExercise[];
  templateItems: SelectTemplateItem[];
  workouts: SelectWorkout[];
  workoutExercises: SelectWorkoutExercise[];
  workoutSets: SelectWorkoutSet[];
  workoutSetSegments: SelectWorkoutSetSegment[];
};

export type Backup = WorkoutData & {
  app: typeof BACKUP_APP;
  version: typeof BACKUP_VERSION;
  /** Version of the parsed file. Restore reseeds exercises after a v1 file. Not serialised meaningfully. */
  sourceVersion: 1 | 2;
  exportedAt: string;
  events: SelectEvent[];
  presets: SelectPreset[];
};

export const emptyWorkoutData = (): WorkoutData => ({
  equipment: [],
  exercises: [],
  templateItems: [],
  workouts: [],
  workoutExercises: [],
  workoutSets: [],
  workoutSetSegments: [],
});

export class BackupError extends Error {}

export const createBackup = (
  events: SelectEvent[],
  presets: SelectPreset[],
  now: Date,
  workoutData: WorkoutData = emptyWorkoutData()
): Backup => ({
  app: BACKUP_APP,
  version: BACKUP_VERSION,
  sourceVersion: BACKUP_VERSION,
  exportedAt: now.toISOString(),
  events,
  presets,
  ...workoutData,
});

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const fail = (message: string): never => {
  throw new BackupError(message);
};

const isDate = (value: unknown): value is string =>
  typeof value === "string" && !isNaN(Date.parse(value));

const str = (value: unknown) => (typeof value === "string" ? value : null);
const num = (value: unknown) => (typeof value === "number" ? value : null);
const bool = (value: unknown) => value === true;

/** Checks the fields a row can't do without; returns the record for further mapping. */
const requireFields = (
  label: string,
  value: unknown,
  index: number,
  fields: Record<string, "string" | "number" | "date">
): Record<string, unknown> => {
  if (!isRecord(value)) return fail(`${label} ${index + 1} is not an object`);

  for (const [field, type] of Object.entries(fields)) {
    const v = value[field];
    const ok = type === "date" ? isDate(v) : typeof v === type;
    if (!ok) {
      return fail(
        type === "date"
          ? `${label} ${index + 1} has an invalid ${field}`
          : `${label} ${index + 1} has no ${field}`
      );
    }
  }
  return value;
};

const parseEvent = (value: unknown, index: number): SelectEvent => {
  if (!isRecord(value)) return fail(`Event ${index + 1} is not an object`);

  const { id, color, locked, start, end, title, presetId } = value;

  if (typeof id !== "number") return fail(`Event ${index + 1} has no id`);
  if (typeof color !== "string") return fail(`Event ${index + 1} has no colour`);
  if (typeof title !== "string") return fail(`Event ${index + 1} has no title`);
  if (!isDate(start)) return fail(`Event ${index + 1} has an invalid start`);
  if (!isDate(end)) return fail(`Event ${index + 1} has an invalid end`);

  return { id, color, locked: locked === true, start, end, title, presetId: num(presetId) };
};

const parsePreset = (value: unknown, index: number): SelectPreset => {
  if (!isRecord(value)) return fail(`Preset ${index + 1} is not an object`);

  const { id, title, color, locked, pinned, position, archived } = value;

  if (typeof id !== "number") return fail(`Preset ${index + 1} has no id`);
  if (typeof title !== "string") return fail(`Preset ${index + 1} has no title`);
  if (typeof color !== "string") return fail(`Preset ${index + 1} has no colour`);

  return {
    id,
    title,
    color,
    locked: locked === true,
    pinned: pinned === true,
    position: typeof position === "number" ? position : 0,
    archived: archived === true,
  };
};

const parseEquipment = (value: unknown, i: number): SelectEquipment => {
  const r = requireFields("Equipment", value, i, {
    id: "string", name: "string", strength: "string", color: "string", image: "string",
  });
  return {
    id: r.id as string,
    type: str(r.type) ?? "band",
    name: r.name as string,
    brand: str(r.brand),
    strength: r.strength as string,
    color: r.color as string,
    image: r.image as string,
    assistKg: num(r.assistKg),
    position: num(r.position) ?? 0,
    archived: bool(r.archived),
  };
};

const parseExercise = (value: unknown, i: number): SelectExercise => {
  const r = requireFields("Exercise", value, i, {
    id: "string", name: "string", kind: "string", pattern: "string",
  });
  return {
    id: r.id as string,
    name: r.name as string,
    kind: r.kind as string,
    perSide: bool(r.perSide),
    loadStyle: str(r.loadStyle) ?? "bodyweight",
    pattern: r.pattern as string,
    areas: str(r.areas) ?? "[]",
    archived: bool(r.archived),
  };
};

const parseTemplateItem = (value: unknown, i: number): SelectTemplateItem => {
  const r = requireFields("Template item", value, i, {
    id: "string", presetId: "number", exerciseId: "string", position: "number", sets: "number",
  });
  return {
    id: r.id as string,
    presetId: r.presetId as number,
    exerciseId: r.exerciseId as string,
    position: r.position as number,
    section: str(r.section) ?? "main",
    supersetGroup: str(r.supersetGroup),
    sets: r.sets as number,
    targetMin: num(r.targetMin),
    targetMax: num(r.targetMax),
    restSec: num(r.restSec),
    note: str(r.note),
  };
};

const parseWorkout = (value: unknown, i: number): SelectWorkout => {
  const r = requireFields("Workout", value, i, { id: "string", status: "string", startedAt: "date" });
  return {
    id: r.id as string,
    eventId: num(r.eventId),
    presetId: num(r.presetId),
    status: r.status as string,
    startedAt: r.startedAt as string,
    finishedAt: str(r.finishedAt),
    bodyweightKg: num(r.bodyweightKg),
    programLabel: str(r.programLabel),
    note: str(r.note),
  };
};

const parseWorkoutExercise = (value: unknown, i: number): SelectWorkoutExercise => {
  const r = requireFields("Workout exercise", value, i, {
    id: "string", workoutId: "string", exerciseId: "string", position: "number", status: "string",
  });
  return {
    id: r.id as string,
    workoutId: r.workoutId as string,
    exerciseId: r.exerciseId as string,
    position: r.position as number,
    section: str(r.section) ?? "main",
    supersetGroup: str(r.supersetGroup),
    plannedSets: num(r.plannedSets) ?? 0,
    targetMin: num(r.targetMin),
    targetMax: num(r.targetMax),
    restSec: num(r.restSec),
    status: r.status as string,
    note: str(r.note),
  };
};

const parseWorkoutSet = (value: unknown, i: number): SelectWorkoutSet => {
  const r = requireFields("Set", value, i, {
    id: "string", workoutExerciseId: "string", position: "number", completedAt: "date",
  });
  return {
    id: r.id as string,
    workoutExerciseId: r.workoutExerciseId as string,
    position: r.position as number,
    warmup: bool(r.warmup),
    completedAt: r.completedAt as string,
  };
};

const parseSegment = (value: unknown, i: number): SelectWorkoutSetSegment => {
  const r = requireFields("Segment", value, i, {
    id: "string", workoutSetId: "string", position: "number",
  });
  return {
    id: r.id as string,
    workoutSetId: r.workoutSetId as string,
    position: r.position as number,
    kind: str(r.kind) ?? "full",
    side: str(r.side) ?? "both",
    reps: num(r.reps),
    seconds: num(r.seconds),
    loadKg: num(r.loadKg),
    bands: str(r.bands) ?? "[]",
    totalKg: num(r.totalKg),
  };
};

const listOf = <T>(
  data: Record<string, unknown>,
  key: string,
  parse: (value: unknown, index: number) => T
): T[] => {
  const list = data[key];
  if (!Array.isArray(list)) return fail(`The backup is missing ${key}`);
  return list.map(parse);
};

/** Parses and validates a backup file's text. Throws BackupError when it isn't a usable backup. */
export const parseBackup = (text: string): Backup => {
  let data: unknown;

  try {
    data = JSON.parse(text);
  } catch {
    return fail("The file isn't valid JSON");
  }

  if (!isRecord(data) || data.app !== BACKUP_APP) return fail("The file isn't an Impulse backup");
  if (data.version !== 1 && data.version !== 2) {
    return fail(`Unsupported backup version ${data.version}`);
  }
  if (!Array.isArray(data.events) || !Array.isArray(data.presets)) {
    return fail("The backup is missing events or presets");
  }

  const workoutData: WorkoutData =
    data.version === 1
      ? emptyWorkoutData()
      : {
          equipment: listOf(data, "equipment", parseEquipment),
          exercises: listOf(data, "exercises", parseExercise),
          templateItems: listOf(data, "templateItems", parseTemplateItem),
          workouts: listOf(data, "workouts", parseWorkout),
          workoutExercises: listOf(data, "workoutExercises", parseWorkoutExercise),
          workoutSets: listOf(data, "workoutSets", parseWorkoutSet),
          workoutSetSegments: listOf(data, "workoutSetSegments", parseSegment),
        };

  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    sourceVersion: data.version,
    exportedAt: typeof data.exportedAt === "string" ? data.exportedAt : "",
    events: data.events.map(parseEvent),
    presets: data.presets.map(parsePreset),
    ...workoutData,
  };
};
```

`sourceVersion` ends up in the uploaded JSON too. That's harmless, because the API ignores unknown fields and stores the raw body, and `parseBackup` recomputes it.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx jest src/backup --watchAll=false`
Expected: PASS. If the existing "fills defaults for optional fields" test fails on the preset `toEqual`, add `archived: false` to its expected object.

- [ ] **Step 5: Typecheck**

Run: `npx tsc --noEmit`
Expected: no errors. `localSnapshot.ts` still calls `createBackup(events, presets, now)`, which is valid; Task 4 extends it.

- [ ] **Step 6: Commit** (`feat(mobile): Add backup format version 2`, `Changelog: Feature`).

---

### Task 4: Snapshot reads and restores every table

**Files:**
- Modify: `mobile/src/sync/localSnapshot.ts`
- Modify: `mobile/src/backup/fileBackup.ts`
- Create: `mobile/src/db/seed/exercises.json`, `mobile/src/db/seed/seedExercises.ts`
- Create: `mobile/src/workout/restTimerStore.ts` (minimal: `clearRestTimer()`; plan 3 extends it)
- Modify: `mobile/app/_layout.tsx:40-51`
- Modify: `mobile/app/settings.tsx:80` (`await restoreBackup(backup)`)

- [ ] **Step 1: `mobile/src/sync/localSnapshot.ts`**

```ts
import { db } from "../../app/_layout";
import { Backup, createBackup } from "../backup/backup";
import {
  equipmentTable,
  eventsTable,
  exercisesTable,
  presetsTable,
  templateItemsTable,
  workoutExercisesTable,
  workoutSetSegmentsTable,
  workoutSetsTable,
  workoutsTable,
} from "../db/schema";

/** All local data in the backup/snapshot format. */
export const buildLocalSnapshot = async (now = new Date()): Promise<Backup> => {
  const [
    events,
    presets,
    equipment,
    exercises,
    templateItems,
    workouts,
    workoutExercises,
    workoutSets,
    workoutSetSegments,
  ] = await Promise.all([
    db.select().from(eventsTable),
    db.select().from(presetsTable),
    db.select().from(equipmentTable),
    db.select().from(exercisesTable),
    db.select().from(templateItemsTable),
    db.select().from(workoutsTable),
    db.select().from(workoutExercisesTable),
    db.select().from(workoutSetsTable),
    db.select().from(workoutSetSegmentsTable),
  ]);

  return createBackup(events, presets, now, {
    equipment,
    exercises,
    templateItems,
    workouts,
    workoutExercises,
    workoutSets,
    workoutSetSegments,
  });
};
```

- [ ] **Step 2: Write the seed file `mobile/src/db/seed/exercises.json`**

Generate it once with a throwaway script, so the UUIDs are fixed from then on. Write `/tmp/gen-seed.mjs` (outside the repo):

```js
import { randomUUID } from "node:crypto";
import { writeFileSync } from "node:fs";

const PULL = ["elbow", "shoulder"];
const HS = ["wrist", "shoulder", "trapezius_neck"];
const PUSH = ["shoulder", "elbow", "wrist"];
const SA = ["elbow", "shoulder", "wrist"];
const WF = ["wrist", "fingers"];
const LB = ["lower_back"];

// [name, kind, perSide, loadStyle, areas]
const groups = {
  vertical_pull: [
    ["Pull-up"], ["Chin-up"], ["Explosive pull-up"], ["Scapula pull-up"], ["Pull-up negative"],
  ].map(e => [...e, "reps", false, "bodyweight", PULL]),
  horizontal_pull: [
    ["Australian pull-up", "reps", false, "bodyweight", PULL],
    ["Elevated Australian pull-up (belly to bar)", "reps", false, "bodyweight", PULL],
    ["False-grip Australian pull-up", "reps", false, "bodyweight", PULL],
    ["Dumbbell row", "reps", false, "external", PULL],
    ["Face pull on rings", "reps", false, "bodyweight", PULL],
    ["Band row", "reps", false, "bodyweight", PULL],
  ],
  straight_arm: [
    ["Tuck front lever", "time", false, "bodyweight", SA],
    ["Advanced tuck front lever", "time", false, "bodyweight", SA],
    ["Tuck front lever raise", "reps", false, "bodyweight", SA],
    ["Tuck-to-advanced pushout", "reps", false, "bodyweight", SA],
    ["Reverse deadlift on rings", "reps", false, "bodyweight", SA],
    ["Arm raise on stomach", "reps", false, "external", SA],
    ["Straight-arm band lat pulldown", "reps", false, "bodyweight", SA],
    ["Planche lean", "time", false, "bodyweight", SA],
    ["Bent-arm hold", "time", false, "bodyweight", SA],
    ["Straight-arm raise", "reps", false, "external", SA],
    ["Reverse plank", "time", false, "bodyweight", SA],
  ],
  vertical_push: [
    ["Wall handstand", "time", false, "bodyweight", HS],
    ["Back-to-wall handstand hold", "time", false, "bodyweight", HS],
    ["Tuck handstand hold", "time", false, "bodyweight", HS],
    ["Freestanding handstand", "time", false, "bodyweight", HS],
    ["Pike push-up on low parallettes", "reps", false, "bodyweight", HS],
    ["Explosive pike push-up", "reps", false, "bodyweight", HS],
    ["Elevated deep pike push-up", "reps", false, "bodyweight", HS],
    ["Wall HSPU", "reps", false, "bodyweight", HS],
    ["Freestanding HSPU", "reps", false, "bodyweight", HS],
    ["Banded HSPU", "reps", false, "bodyweight", HS],
    ["Ring dip", "reps", false, "bodyweight", PUSH],
    ["Dip", "reps", false, "bodyweight", PUSH],
    ["Shoulder press", "reps", true, "external", PUSH],
  ],
  horizontal_push: [
    ["Push-up"], ["Push-up on parallettes"], ["Diamond push-up"], ["Pseudo planche push-up"],
  ].map(e => [...e, "reps", false, "bodyweight", PUSH]),
  arms: [
    ["Bicep curl", "reps", true, "external", ["elbow"]],
    ["Reverse grip curl", "reps", false, "external", ["elbow", "wrist"]],
    ["Tricep extension", "reps", true, "external", ["elbow"]],
    ["Skull crusher", "reps", false, "bodyweight", ["elbow"]],
    ["Bench dip", "reps", false, "bodyweight", ["shoulder", "elbow"]],
  ],
  wrist_forearm: [
    ["Wrist curl", "reps", true, "external", WF],
    ["Wrist extension", "reps", true, "external", WF],
    ["Sideways wrist curl", "reps", true, "external", WF],
    ["Standing sideways wrist curl", "reps", false, "external", WF],
    ["Wrist pronation/supination", "reps", true, "external", WF],
    ["Wrist roller", "reps", false, "external", WF],
    ["Palm raise", "reps", false, "bodyweight", WF],
    ["Finger lean", "time", false, "bodyweight", WF],
    ["False-grip hang", "time", false, "bodyweight", WF],
    ["Plate pinch", "time", false, "external", WF],
    ["Index finger plate curl", "reps", true, "external", WF],
    ["Rice bucket", "duration", false, "bodyweight", WF],
  ],
  core: [
    ["Hollow body raise", "reps", false, "bodyweight", []],
    ["Hollow body hold", "time", false, "bodyweight", []],
    ["L-sit", "time", false, "bodyweight", ["wrist"]],
    ["Leg raise", "reps", false, "bodyweight", []],
    ["Hanging leg raise", "reps", false, "bodyweight", ["shoulder"]],
    ["Dragon flag", "time", false, "bodyweight", LB],
    ["Compact leg lift", "reps", false, "bodyweight", []],
    ["Seated straddle leg lift-off", "reps", false, "bodyweight", []],
    ["Pike leg lift", "reps", false, "bodyweight", []],
    ["Bridge hold", "time", false, "bodyweight", ["shoulder", "lower_back", "wrist"]],
    ["Hyperextension", "reps", false, "bodyweight", LB],
    ["Lower-back leg raise on bench", "reps", false, "bodyweight", LB],
  ],
  legs: [
    ["Pistol squat", "reps", true, "bodyweight", ["knee", "ankle"]],
    ["Squat", "reps", false, "external", ["knee"]],
    ["Hip thrust", "reps", false, "external", LB],
    ["Jefferson curl", "reps", false, "external", LB],
    ["Kettlebell shin raise", "reps", false, "external", ["ankle"]],
    ["Calf raise", "reps", false, "external", ["ankle"]],
    ["Dragon hip adduction", "reps", true, "bodyweight", ["knee"]],
  ],
  mobility: [
    ["Standing pancake hinge", "reps", false, "bodyweight", []],
    ["90/90 hip switch", "reps", false, "bodyweight", []],
    ["Butcher's block", "time", false, "bodyweight", ["shoulder"]],
    ["Overhead lift-over drill", "reps", true, "bodyweight", ["shoulder"]],
    ["Forearm extensor & flexor stretch", "time", false, "bodyweight", WF],
    ["Triceps nerve glides", "reps", false, "bodyweight", ["elbow"]],
  ],
  cardio: [
    ["Climbing", "duration", false, "bodyweight", ["fingers", "elbow"]],
    ["Elliptical", "duration", false, "bodyweight", []],
    ["Running", "duration", false, "bodyweight", ["knee", "ankle"]],
  ],
};

const rows = Object.entries(groups).flatMap(([pattern, list]) =>
  list.map(([name, kind, perSide, loadStyle, areas]) => ({
    id: randomUUID(), name, kind, perSide, loadStyle, pattern, areas,
  }))
);
writeFileSync(process.argv[2], JSON.stringify(rows, null, 2) + "\n");
console.log(rows.length);
```

Run (from `mobile/`): `node /tmp/gen-seed.mjs src/db/seed/exercises.json`
Expected: prints `84`, and the file exists. Delete `/tmp/gen-seed.mjs`. **Never regenerate the file:** the ids must stay fixed.

- [ ] **Step 3: `mobile/src/db/seed/seedExercises.ts`**

```ts
import { Storage } from "expo-sqlite/kv-store";
import { db } from "../../../app/_layout";
import { markDataChanged } from "../../sync/upload";
import { exercisesTable } from "../schema";
import seed from "./exercises.json";

const SEEDED_KEY = "exercises.seeded";

/**
 * Inserts the seed exercises once. The kv flag keeps the seed from coming back after the
 * user deletes exercises; `force` (v1 restore, which wipes all exercises) ignores it.
 */
export const seedExercises = async ({ force = false } = {}) => {
  if (!force && Storage.getItemSync(SEEDED_KEY)) return;

  await db
    .insert(exercisesTable)
    .values(seed.map(e => ({ ...e, areas: JSON.stringify(e.areas) })))
    .onConflictDoNothing();

  Storage.setItemSync(SEEDED_KEY, "1");
  // Existing installs get the exercises on the server with the next upload
  markDataChanged();
};
```

If `tsc` complains about the JSON import, add `"resolveJsonModule": true` to `mobile/tsconfig.json` `compilerOptions`.

- [ ] **Step 4: Call the seed in `mobile/app/_layout.tsx`**

Inside the init effect, after the preset block (line 50) and before `setInitialized(true)`:

```ts
      await seedExercises();
```

and add `import { seedExercises } from "../src/db/seed/seedExercises";`.

- [ ] **Step 5: `mobile/src/workout/restTimerStore.ts`** (only what restore needs now; plan 3 adds start/skip)

```ts
import * as Notifications from "expo-notifications";
import { Storage } from "expo-sqlite/kv-store";

export const REST_TIMER_KEY = "workout.restTimer";
export const REST_NOTIFICATION_TYPE = "rest";

export type StoredRestTimer = { endsAt: string; notificationId: string | null; workoutExerciseId: string };

export const getStoredRestTimer = (): StoredRestTimer | null => {
  try {
    const raw = Storage.getItemSync(REST_TIMER_KEY);
    return raw ? (JSON.parse(raw) as StoredRestTimer) : null;
  } catch {
    return null;
  }
};

/** Cancels the pending rest notification (if any) and forgets the timer. */
export const clearRestTimer = async () => {
  const timer = getStoredRestTimer();
  Storage.removeItemSync(REST_TIMER_KEY);
  if (timer?.notificationId) {
    await Notifications.cancelScheduledNotificationAsync(timer.notificationId).catch(() => {});
  }
};
```

- [ ] **Step 6: Restore every table in `mobile/src/backup/fileBackup.ts`**

Replace the imports from `../db/schema` and the `restoreBackup` function (lines 5 and 65-74):

```ts
import {
  equipmentTable,
  eventsTable,
  exercisesTable,
  presetsTable,
  templateItemsTable,
  workoutExercisesTable,
  workoutSetSegmentsTable,
  workoutSetsTable,
  workoutsTable,
} from "../db/schema";
import { seedExercises } from "../db/seed/seedExercises";
import { clearRestTimer } from "../workout/restTimerStore";
```

```ts
// Parents before children on insert; children before parents on delete
const TABLES = [
  [presetsTable, "presets"],
  [eventsTable, "events"],
  [equipmentTable, "equipment"],
  [exercisesTable, "exercises"],
  [templateItemsTable, "templateItems"],
  [workoutsTable, "workouts"],
  [workoutExercisesTable, "workoutExercises"],
  [workoutSetsTable, "workoutSets"],
  [workoutSetSegmentsTable, "workoutSetSegments"],
] as const;

/** Replaces all local data with the backup's contents in one transaction. */
export const restoreBackup = async (backup: Backup) => {
  await clearRestTimer();

  db.transaction(tx => {
    for (const [table] of [...TABLES].reverse()) tx.delete(table).run();

    for (const [table, key] of TABLES) {
      const rows = backup[key] as Record<string, unknown>[];
      // drizzle can't infer a union of tables here, so the row type is widened
      for (const chunk of chunks(rows)) tx.insert(table).values(chunk as never).run();
    }
  });

  // A v1 file has no exercises, so the library would be empty
  if (backup.sourceVersion === 1) await seedExercises({ force: true });
};
```

`restoreBackup` is now async. In `mobile/app/settings.tsx:80` change `restoreBackup(backup);` to `await restoreBackup(backup);`. An active workout in the backup needs nothing here: plan 3's resume banner reads `workout.status`.

- [ ] **Step 7: Typecheck and run tests**

Run: `npx tsc --noEmit && npx jest --watchAll=false`
Expected: no errors, all tests pass.

- [ ] **Step 8: Manual check on the device**

1. Settings → Save backup. Open the file: `"version":2` and `"exercises":[…84 rows…]`.
2. Import that same file → "Backup imported".
3. Import an old v1 backup (from before this plan) → events and presets are restored, and the exercise table still has 84 rows. Check in Drizzle Studio (`expo-drizzle-studio-plugin`, press `shift+m` in the Expo CLI).

- [ ] **Step 9: Commit** (`feat(mobile): Snapshot and restore all workout tables`, `Changelog: Feature`).

---

### Task 5: Data functions with integrity rules

**Files:**
- Create: `mobile/src/db/events.ts`, `mobile/src/db/workouts.ts`, `mobile/src/db/equipment.ts`, `mobile/src/db/exercises.ts`, `mobile/src/db/templates.ts`
- Modify: `mobile/src/db/presets.ts`
- Modify: `mobile/src/utils/presets.ts` (+ test)

These functions touch the database, so they have no Jest tests. Their rules are checked on the device in Step 9. The pure helper they rely on (`visiblePresets`) is tested.

- [ ] **Step 1: Failing test for `visiblePresets`** (append to `mobile/src/utils/__tests__/presets.test.ts`)

```ts
describe("visiblePresets", () => {
  it("drops archived presets but keeps them for id allocation", () => {
    const presets = [
      { id: 1, title: "Push", color: "#000", locked: false, pinned: true, position: 1, archived: false },
      { id: 9, title: "Old", color: "#000", locked: false, pinned: false, position: 0, archived: true },
    ];

    expect(visiblePresets(presets).map(p => p.id)).toEqual([1]);
    expect(nextPresetId(presets)).toBe(10);
  });
});
```

Add `visiblePresets` to that file's import from `../presets`.

Run: `npx jest src/utils --watchAll=false` → FAIL (not exported).

- [ ] **Step 2: Implement it in `mobile/src/utils/presets.ts`** (after `byTitle`)

```ts
/** Presets the UI shows. Archived ones stay loaded so nextPresetId never reuses their id. */
export const visiblePresets = (presets: SelectPreset[]) => presets.filter(p => !p.archived);
```

Run the test again → PASS. Also make `canPin` count only visible presets: `pinnedPresets(visiblePresets(presets)).length < MAX_PINNED`. Archived presets are unpinned anyway (Step 4), so this is a safety net.

- [ ] **Step 3: `mobile/src/db/workouts.ts`**

```ts
import { eq, inArray } from "drizzle-orm";
import { db } from "../../app/_layout";
import { markDataChanged } from "../sync/upload";
import {
  workoutExercisesTable,
  workoutSetSegmentsTable,
  workoutSetsTable,
  workoutsTable,
} from "./schema";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export const hasWorkoutsForPreset = async (presetId: number) =>
  (
    await db
      .select({ id: workoutsTable.id })
      .from(workoutsTable)
      .where(eq(workoutsTable.presetId, presetId))
      .limit(1)
  ).length > 0;

/** Deletes a session and its exercises, sets and segments. The calendar event stays. */
export const deleteWorkoutTx = (tx: Tx, workoutId: string) => {
  const exerciseIds = tx
    .select({ id: workoutExercisesTable.id })
    .from(workoutExercisesTable)
    .where(eq(workoutExercisesTable.workoutId, workoutId))
    .all()
    .map(r => r.id);

  if (exerciseIds.length) {
    const setIds = tx
      .select({ id: workoutSetsTable.id })
      .from(workoutSetsTable)
      .where(inArray(workoutSetsTable.workoutExerciseId, exerciseIds))
      .all()
      .map(r => r.id);

    if (setIds.length) {
      tx.delete(workoutSetSegmentsTable).where(inArray(workoutSetSegmentsTable.workoutSetId, setIds)).run();
    }
    tx.delete(workoutSetsTable).where(inArray(workoutSetsTable.workoutExerciseId, exerciseIds)).run();
  }
  tx.delete(workoutExercisesTable).where(eq(workoutExercisesTable.workoutId, workoutId)).run();
  tx.delete(workoutsTable).where(eq(workoutsTable.id, workoutId)).run();
};

export const deleteWorkout = (workoutId: string) => {
  db.transaction(tx => deleteWorkoutTx(tx, workoutId));
  markDataChanged();
};
```

- [ ] **Step 4: `mobile/src/db/events.ts`**

```ts
import { eq } from "drizzle-orm";
import { db } from "../../app/_layout";
import { eventsTable, workoutsTable } from "./schema";

/**
 * Deletes a calendar event. Its session (if any) stays, detached from the calendar.
 * Callers keep reporting the change with onDataChanged(), as before.
 */
export const deleteEvent = (id: number) => {
  db.transaction(tx => {
    tx.update(workoutsTable).set({ eventId: null }).where(eq(workoutsTable.eventId, id)).run();
    tx.delete(eventsTable).where(eq(eventsTable.id, id)).run();
  });
};
```

- [ ] **Step 5: Use `deleteEvent` in both callers**

`mobile/src/components/calendar/event/EditEventModal.tsx:78`: replace `await db.delete(eventsTable).where(eq(eventsTable.id, id));` with `deleteEvent(id);`. Import `deleteEvent` from `../../../db/events`. Keep the `eq` and `eventsTable` imports: lines 99 and 118 still use both.

`mobile/src/components/calendar/addSheet/AddSheet.tsx:103`: replace `await db.delete(eventsTable).where(eq(eventsTable.id, event.id));` with `deleteEvent(event.id);`. Import it from `../../../db/events`, and drop `eq` if it's now unused.

- [ ] **Step 6: Store `presetId` on new events** (`AddSheet.tsx:69-87`)

```ts
  const target = selectedPreset
    ? { title: selectedPreset.title, color: selectedPreset.color, presetId: selectedPreset.id }
    : customTitle.trim()
      ? { title: customTitle.trim(), color: customColor, presetId: null }
      : null;
```

The insert already spreads `...target`, so nothing else changes. Wherever AddSheet passes `presets` to `AddView`, `AllPresetsView` and `EditPresetsView`, pass `visiblePresets(presets)` instead. But keep the unfiltered `presets` for `createPreset`, `setPresetPinned` and `movePinnedPreset`, which compute ids and positions.

- [ ] **Step 7: Preset delete archives when there is history** (`mobile/src/db/presets.ts`)

Replace `deletePreset` with:

```ts
/**
 * A preset with sessions is archived (and unpinned) so history keeps resolving it.
 * Otherwise it is deleted with its template items, and events stop pointing at its id,
 * which a later preset may reuse (ids are max+1).
 * Returns what happened so the UI can say so.
 */
export const deletePreset = async (id: number): Promise<"archived" | "deleted"> => {
  if (await hasWorkoutsForPreset(id)) {
    await db
      .update(presetsTable)
      .set({ archived: true, pinned: false, position: 0 })
      .where(eq(presetsTable.id, id));
    markDataChanged();
    return "archived";
  }

  db.transaction(tx => {
    tx.delete(templateItemsTable).where(eq(templateItemsTable.presetId, id)).run();
    tx.update(eventsTable).set({ presetId: null }).where(eq(eventsTable.presetId, id)).run();
    tx.delete(presetsTable).where(eq(presetsTable.id, id)).run();
  });
  markDataChanged();
  return "deleted";
};
```

Imports: `eventsTable` and `templateItemsTable` from `./schema`, and `hasWorkoutsForPreset` from `./workouts`. In `AddSheet.tsx`, wherever `deletePreset` is called, show `Alert.alert("Preset archived", "It has workout history, so it was hidden instead of deleted.")` when the result is `"archived"`.

- [ ] **Step 8: Equipment, exercise and template functions**

`mobile/src/db/equipment.ts`:

```ts
import { asc, eq, like } from "drizzle-orm";
import { db } from "../../app/_layout";
import { markDataChanged } from "../sync/upload";
import { newId } from "./ids";
import { equipmentTable, workoutSetSegmentsTable } from "./schema";
import type { SelectEquipment } from "./types";

export type EquipmentInput = Pick<
  SelectEquipment,
  "name" | "brand" | "strength" | "color" | "image" | "assistKg"
>;

export const loadEquipment = () =>
  db.select().from(equipmentTable).orderBy(asc(equipmentTable.position));

export const createEquipment = async (input: EquipmentInput, position: number) => {
  const [row] = await db
    .insert(equipmentTable)
    .values({ ...input, id: newId(), type: "band", position })
    .returning();
  markDataChanged();
  return row;
};

export const updateEquipment = async (id: string, changes: Partial<EquipmentInput & { position: number; archived: boolean }>) => {
  await db.update(equipmentTable).set(changes).where(eq(equipmentTable.id, id));
  markDataChanged();
};

/** Bands used in any logged segment are archived; unused ones are deleted. */
export const removeEquipment = async (id: string): Promise<"archived" | "deleted"> => {
  // bands is JSON text; a LIKE on the quoted id is exact because ids are UUIDs
  const used = await db
    .select({ id: workoutSetSegmentsTable.id })
    .from(workoutSetSegmentsTable)
    .where(like(workoutSetSegmentsTable.bands, `%"${id}"%`))
    .limit(1);

  if (used.length) {
    await updateEquipment(id, { archived: true });
    return "archived";
  }
  await db.delete(equipmentTable).where(eq(equipmentTable.id, id));
  markDataChanged();
  return "deleted";
};
```

`mobile/src/db/exercises.ts`:

```ts
import { asc, eq } from "drizzle-orm";
import { db } from "../../app/_layout";
import { markDataChanged } from "../sync/upload";
import { newId } from "./ids";
import { exercisesTable, templateItemsTable, workoutExercisesTable } from "./schema";
import type { Area, SelectExercise } from "./types";

export type ExerciseInput = Pick<SelectExercise, "name" | "kind" | "perSide" | "loadStyle" | "pattern"> & {
  areas: Area[];
};

export const loadExercises = () => db.select().from(exercisesTable).orderBy(asc(exercisesTable.name));

export const parseAreas = (exercise: Pick<SelectExercise, "areas">): Area[] => {
  try {
    return JSON.parse(exercise.areas) as Area[];
  } catch {
    return [];
  }
};

export const createExercise = async (input: ExerciseInput) => {
  const [row] = await db
    .insert(exercisesTable)
    .values({ ...input, id: newId(), areas: JSON.stringify(input.areas) })
    .returning();
  markDataChanged();
  return row;
};

export const updateExercise = async (id: string, input: Partial<ExerciseInput & { archived: boolean }>) => {
  const { areas, ...rest } = input;
  await db
    .update(exercisesTable)
    .set({ ...rest, ...(areas ? { areas: JSON.stringify(areas) } : {}) })
    .where(eq(exercisesTable.id, id));
  markDataChanged();
};

/**
 * Exercises in any session are archived. Unused ones are deleted with their template items.
 */
export const removeExercise = async (id: string): Promise<"archived" | "deleted"> => {
  const used = await db
    .select({ id: workoutExercisesTable.id })
    .from(workoutExercisesTable)
    .where(eq(workoutExercisesTable.exerciseId, id))
    .limit(1);

  if (used.length) {
    await updateExercise(id, { archived: true });
    return "archived";
  }
  db.transaction(tx => {
    tx.delete(templateItemsTable).where(eq(templateItemsTable.exerciseId, id)).run();
    tx.delete(exercisesTable).where(eq(exercisesTable.id, id)).run();
  });
  markDataChanged();
  return "deleted";
};
```

`mobile/src/db/templates.ts`:

```ts
import { asc, eq } from "drizzle-orm";
import { db } from "../../app/_layout";
import { markDataChanged } from "../sync/upload";
import { newId } from "./ids";
import { templateItemsTable } from "./schema";
import type { SelectTemplateItem } from "./types";

export type TemplateItemInput = Omit<SelectTemplateItem, "id">;

export const loadTemplate = (presetId: number) =>
  db
    .select()
    .from(templateItemsTable)
    .where(eq(templateItemsTable.presetId, presetId))
    .orderBy(asc(templateItemsTable.position));

export const addTemplateItem = async (input: TemplateItemInput) => {
  const [row] = await db.insert(templateItemsTable).values({ ...input, id: newId() }).returning();
  markDataChanged();
  return row;
};

export const updateTemplateItem = async (id: string, changes: Partial<TemplateItemInput>) => {
  await db.update(templateItemsTable).set(changes).where(eq(templateItemsTable.id, id));
  markDataChanged();
};

/** Never touches sessions: they copied their targets at start. */
export const removeTemplateItem = async (id: string) => {
  await db.delete(templateItemsTable).where(eq(templateItemsTable.id, id));
  markDataChanged();
};

/** Writes many position/section/group changes at once (reorder, group, ungroup). */
export const saveTemplateLayout = (
  changes: { id: string; position: number; section: string; supersetGroup: string | null }[]
) => {
  db.transaction(tx => {
    for (const { id, ...rest } of changes) {
      tx.update(templateItemsTable).set(rest).where(eq(templateItemsTable.id, id)).run();
    }
  });
  markDataChanged();
};
```

- [ ] **Step 9: Typecheck, test, and check on the device**

Run: `npx tsc --noEmit && npx jest --watchAll=false` → clean.

On the device:
1. Add a "Push" event from a preset. In Drizzle Studio its `presetId` is 1.
2. Undo the toast → the event is gone. Delete another event from its modal → gone.
3. Create a preset "Tmp", add an event from it, then delete "Tmp" → the event's `presetId` is null and the preset row is gone.
4. In Drizzle Studio, insert a `workout` row with `presetId = 2` (Pull), then delete Pull in the add sheet. The alert says "archived", Pull is gone from the sheet, and the row has `archived = 1, pinned = 0`. Delete the test workout row afterwards.

- [ ] **Step 10: Commit** (`feat(mobile): Add workout data functions and integrity rules`, `Changelog: Feature`).

---

### Task 6: API stores the raw v2 body

**Files:**
- Create: `api/src/main/resources/db/migration/V2__snapshot_body.sql`
- Create: `api/src/main/java/com/impulse/api/repository/SnapshotBodyRepository.java`
- Create: `api/src/main/java/com/impulse/api/service/SnapshotValidationException.java`
- Modify: `SnapshotDto.java`, `SnapshotService.java`, `SnapshotController.java`, `GlobalExceptionHandler.java`, `SnapshotSizeFilter.java`, `api/src/main/java/com/impulse/api/DataSeeder.java`
- Test: `api/src/test/java/com/impulse/api/controller/SnapshotControllerTest.java`

Spring Boot 4 uses **Jackson 3**: `tools.jackson.databind.JsonNode` and `tools.jackson.databind.json.JsonMapper` (the auto-configured bean). Don't import `com.fasterxml.jackson.databind`. Before Step 3, confirm with `./mvnw -q dependency:tree -Dincludes=tools.jackson.core:jackson-databind`, which should print a `3.x` line.

- [ ] **Step 1: Write the failing tests** (in `SnapshotControllerTest`)

Replace `put_rejectsAWrongVersion` and `put_rejectsSnapshotsOver5Mb`, and add the v2 tests:

```java
    private static final String SNAPSHOT_V2 = """
            {
              "app": "impulse",
              "version": 2,
              "exportedAt": "2026-12-02T09:00:00.000Z",
              "events": [
                { "id": 7, "title": "Push", "color": "#312e81", "start": "2026-10-09T08:00:00.000Z", "end": "2026-10-09T10:00:00.000Z", "locked": false, "presetId": 1 }
              ],
              "presets": [
                { "id": 1, "title": "Push", "color": "#312e81", "locked": false, "pinned": true, "position": 1, "archived": false }
              ],
              "equipment": [],
              "exercises": [ { "id": "ex1", "name": "Pull-up", "kind": "reps", "pattern": "vertical_pull" } ],
              "templateItems": [],
              "workouts": [ { "id": "w1", "eventId": 7, "status": "finished", "startedAt": "2026-10-09T08:00:00.000Z" } ],
              "workoutExercises": [],
              "workoutSets": [],
              "workoutSetSegments": []
            }
            """;

    @Test
    void putV2ThenGet_returnsTheSameBody() throws Exception {
        putSnapshot(token, SNAPSHOT_V2)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.events").value(1))
                .andExpect(jsonPath("$.presets").value(1));

        mockMvc.perform(get(PATH).header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.version").value(2))
                .andExpect(jsonPath("$.exercises[0].name").value("Pull-up"))
                .andExpect(jsonPath("$.workouts[0].id").value("w1"))
                .andExpect(jsonPath("$.events[0].presetId").value(1))
                .andExpect(jsonPath("$.presets[0].archived").value(false));
    }

    @Test
    void putV1_isStillAcceptedAndReturnedAsUploaded() throws Exception {
        putSnapshot(token, SNAPSHOT).andExpect(status().isOk());

        mockMvc.perform(get(PATH).header("Authorization", "Bearer " + token))
                .andExpect(jsonPath("$.version").value(1))
                .andExpect(jsonPath("$.events.length()").value(2));
    }

    @Test
    void put_rejectsAWrongVersion() throws Exception {
        putSnapshot(token, SNAPSHOT.replace("\"version\": 1", "\"version\": 3"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("version must be 1 or 2"));
    }

    @Test
    void put_rejectsAV2BodyWithoutWorkoutLists() throws Exception {
        putSnapshot(token, SNAPSHOT_V2.replace("\"workoutSets\": [],", ""))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("workoutSets must be an array"));
    }

    @Test
    void put_rejectsSnapshotsOver20Mb() throws Exception {
        String huge = SNAPSHOT.replace("\"exportedAt\": \"", "\"exportedAt\": \"" + "x".repeat(20 * 1024 * 1024));

        putSnapshot(token, huge)
                .andExpect(status().isContentTooLarge())
                .andExpect(jsonPath("$.error").value("Snapshot is larger than 20 MB"));
    }
```

`put_rejectsABlankPresetTitle` must keep passing unchanged, with message `presets[0].title must not be blank`. It proves that manual validation gives the same error text as `@Valid` did.

**Rewrite `putThenGet_roundTripsTheSnapshot`** (`SnapshotControllerTest.java:67-93`). GET now returns the uploaded body as-is, not rows rebuilt from the tables, so the old ordering and default assertions no longer hold. Keep the PUT assertions (`$.events` 2, `$.presets` 1, `$.receivedAt`). Replace the GET assertions with ones for the raw body: `$.events[0].id` 7, `$.events[0].locked` is null (`jsonPath(...).isEmpty()`), `$.events[1].id` 3, and `$.presets[0].pinned` true.

**Extend `get_returnsEmptyArraysForANewAccount`** with `.andExpect(jsonPath("$.version").value(1))`. **Add** a test for an account whose table rows predate V2. Insert one `Event` through `EventRepository` for the user (`localId` 5, a valid start/end), with no `snapshot` row. GET must return `$.version` 1 and `$.events[0].id` 5. That covers the spec's "GET without a snapshot row returns v1".

- [ ] **Step 2: Run them to verify they fail**

Run: `./mvnw test -Dtest=SnapshotControllerTest`
Expected: the new and rewritten tests FAIL. `putV2ThenGet` gets a 400 "version must be 1" (`SnapshotDto.java:14`), the rewritten round-trip sees table-ordered events, the version test fails on its message, and the 20 MB test gets a 413 with the 5 MB message.

- [ ] **Step 3: Migration `V2__snapshot_body.sql`**

```sql
-- The phone's whole uploaded snapshot, returned as-is by GET. Events and presets are still
-- written to their own tables too.
create table snapshot (
    user_id     bigint primary key references app_user on delete cascade,
    version     int         not null,
    body        jsonb       not null,
    received_at timestamptz not null
);
```

- [ ] **Step 4: `SnapshotBodyRepository.java`**

```java
package com.impulse.api.repository;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.Optional;

/** Raw snapshot bodies. Plain JDBC: the body is opaque jsonb, no entity mapping needed. */
@Repository
@RequiredArgsConstructor
public class SnapshotBodyRepository {
    private final JdbcTemplate jdbc;

    public void upsert(Long userId, int version, String body, Instant receivedAt) {
        jdbc.update("""
                insert into snapshot (user_id, version, body, received_at)
                values (?, ?, cast(? as jsonb), ?)
                on conflict (user_id) do update
                set version = excluded.version, body = excluded.body, received_at = excluded.received_at
                """, userId, version, body, Timestamp.from(receivedAt));
    }

    public Optional<String> findBody(Long userId) {
        return jdbc.query("select body::text from snapshot where user_id = ?",
                (rs, i) -> rs.getString(1), userId).stream().findFirst();
    }
}
```

- [ ] **Step 5: `SnapshotValidationException.java`**

```java
package com.impulse.api.service;

/** A snapshot body that parsed as JSON but isn't a valid snapshot. Answers 400. */
public class SnapshotValidationException extends RuntimeException {
    public SnapshotValidationException(String message) {
        super(message);
    }
}
```

- [ ] **Step 6: `SnapshotDto.java` version range**

Line 14 becomes:

```java
        @NotNull @Min(value = 1, message = "must be 1 or 2") @Max(value = 2, message = "must be 1 or 2") Integer version,
```

Update the Javadoc to "The mobile app's backup format (v1 or v2). Only the fields stored in tables are mapped; the rest stays in the raw body."

- [ ] **Step 7: `SnapshotService.java`**

Remove `public static final int VERSION = 1;`. Add these fields to the class (the constructor comes from `@RequiredArgsConstructor`):

```java
    private static final List<String> V2_LISTS = List.of(
            "equipment", "exercises", "templateItems", "workouts",
            "workoutExercises", "workoutSets", "workoutSetSegments");

    private final SnapshotBodyRepository snapshotBodyRepository;
    private final JsonMapper jsonMapper;
    private final Validator validator;
```

Imports: `tools.jackson.databind.JsonNode`, `tools.jackson.databind.json.JsonMapper`, `jakarta.validation.Validator`, `com.impulse.api.repository.SnapshotBodyRepository`, `java.util.Comparator`.

Replace `replace` with:

```java
    @Transactional
    public SnapshotInfoDto replace(Long userId, JsonNode body) {
        SnapshotDto snapshot = validate(body);
        AppUser user = getUser(userId);

        // Build everything first so a bad row fails before anything is deleted
        List<Event> events = toEvents(userId, snapshot.events());
        List<Preset> presets = snapshot.presets().stream().map(preset -> toPreset(userId, preset)).toList();

        eventRepository.deleteAllByUserId(userId);
        presetRepository.deleteAllByUserId(userId);
        eventRepository.saveAll(events);
        presetRepository.saveAll(presets);

        Instant now = Instant.now().truncatedTo(ChronoUnit.MILLIS);
        snapshotBodyRepository.upsert(userId, snapshot.version(), jsonMapper.writeValueAsString(body), now);
        user.setLastSnapshotAt(now);

        return new SnapshotInfoDto(user.getLastSnapshotAt(), events.size(), presets.size());
    }

    /** Same checks and messages as @Valid gave, plus the v2 list shape. */
    private SnapshotDto validate(JsonNode body) {
        if (body == null || !body.isObject()) {
            throw new SnapshotValidationException("Malformed request body");
        }
        SnapshotDto snapshot;
        try {
            // The auto-configured mapper ignores unknown fields (v2 lists, archived, presetId)
            snapshot = jsonMapper.treeToValue(body, SnapshotDto.class);
        } catch (RuntimeException e) {
            throw new SnapshotValidationException("Malformed request body");
        }

        validator.validate(snapshot).stream()
                .min(Comparator.comparing(v -> v.getPropertyPath().toString()))
                .ifPresent(v -> {
                    throw new SnapshotValidationException(v.getPropertyPath() + " " + v.getMessage());
                });

        if (snapshot.version() == 2) {
            for (String list : V2_LISTS) {
                if (!body.path(list).isArray()) {
                    throw new SnapshotValidationException(list + " must be an array");
                }
            }
        }
        return snapshot;
    }
```

Replace `get` with a version that returns `JsonNode`:

```java
    @Transactional(readOnly = true)
    public JsonNode get(Long userId) {
        getUser(userId);

        Optional<String> stored = snapshotBodyRepository.findBody(userId);
        if (stored.isPresent()) {
            return jsonMapper.readTree(stored.get());
        }
        return jsonMapper.valueToTree(getFromTables(userId));
    }

    /** Accounts that last uploaded before V2 have no stored body: rebuild v1 from the tables. */
    private SnapshotDto getFromTables(Long userId) {
        List<SnapshotEventDto> events = eventRepository.findByUserIdOrderByLocalId(userId).stream()
                .map(event -> new SnapshotEventDto(event.getLocalId(), event.getTitle(), event.getColor(),
                        JS_ISO.format(event.getStartAt()), JS_ISO.format(event.getEndAt()), event.isLocked()))
                .toList();
        List<SnapshotPresetDto> presets = presetRepository.findByUserIdOrderByLocalId(userId).stream()
                .map(preset -> new SnapshotPresetDto(preset.getLocalId(), preset.getTitle(), preset.getColor(),
                        preset.isLocked(), preset.isPinned(), preset.getPosition()))
                .toList();

        return new SnapshotDto(APP, 1, JS_ISO.format(Instant.now()), events, presets);
    }
```

Add the `java.util.Optional` import.

The property path for a nested violation is `presets[0].title`, which matches the existing test message. If the first test run shows a different shape (e.g. `presets[0].<list element>.title`), adjust the message in `validate` to match the existing test. Don't change the test.

- [ ] **Step 8: `SnapshotController.java`**

```java
    @PutMapping
    public ResponseEntity<SnapshotInfoDto> replaceSnapshot(
            @AuthenticationPrincipal Jwt jwt,
            @RequestBody JsonNode snapshot
    ) {
        return ResponseEntity.ok(snapshotService.replace(JwtUtils.extractUserId(jwt), snapshot));
    }

    @GetMapping
    public ResponseEntity<JsonNode> getSnapshot(@AuthenticationPrincipal Jwt jwt) {
        return ResponseEntity.ok(snapshotService.get(JwtUtils.extractUserId(jwt)));
    }
```

Imports: drop `SnapshotDto` and `jakarta.validation.Valid`; add `tools.jackson.databind.JsonNode`.

- [ ] **Step 9: `GlobalExceptionHandler.java`** (after `handleUnreadable`)

```java
    @ExceptionHandler(SnapshotValidationException.class)
    public ResponseEntity<Map<String, String>> handleSnapshotValidation(SnapshotValidationException ex) {
        return error(HttpStatus.BAD_REQUEST, ex.getMessage());
    }
```

Import `com.impulse.api.service.SnapshotValidationException`.

- [ ] **Step 10: `SnapshotSizeFilter.java`**

Line 21: `public static final long MAX_BYTES = 20 * 1024 * 1024;`. Line 36: `"{\"error\":\"Snapshot is larger than 20 MB\"}"`.

- [ ] **Step 10b: `DataSeeder.java`** (dev profile, `DataSeeder.java:57`)

It calls `replace` with a `SnapshotDto` and `SnapshotService.VERSION`. Neither exists after Step 7, so change the call to:

```java
        snapshotService.replace(devUser.getId(),
                jsonMapper.valueToTree(new SnapshotDto(SnapshotService.APP, 1, null, events, PRESETS)));
```

Add the field `private final JsonMapper jsonMapper;` (`tools.jackson.databind.json.JsonMapper`). If the context fails to start with "no bean of type JsonMapper", the auto-configured bean is exposed under another type (unverified). In that case inject `tools.jackson.databind.ObjectMapper` here and in `SnapshotService`, since both have the methods used.

- [ ] **Step 11: Run all API tests**

Run: `./mvnw test`
Expected: all pass, including the unchanged `put_rejectsABlankPresetTitle`, `put_rejectsAnInvalidDateAndKeepsTheOldRows`, `put_rejectsMalformedJson` and `put_replacesOnlyTheCallersRows`. If `AuthControllerTest` checks `snapshot` info, it still passes because `getInfo` is unchanged.

- [ ] **Step 12: Commit** (`feat(api): Store the raw snapshot body for version 2`, `Changelog: Feature`).

---

### Task 7: End-to-end check against the local API

- [ ] **Step 1:** Start the API locally (`./mvnw spring-boot:run` from `api/`, which brings up Postgres through `compose.yaml`). Point the dev build at it the way the API auth plan did (`EXPO_PUBLIC_API_URL` in `mobile/.env`).
- [ ] **Step 2:** Sign in with the dev user, change any event, and wait 5 s. Settings shows an upload time.
- [ ] **Step 3:** `curl -s -H "Authorization: Bearer <token>" localhost:8080/me/snapshot | head -c 400`
Expected: `"version":2` and an `"exercises":[` list. Get the token from the app's kv-store or the dev sign-in response.
- [ ] **Step 4:** Settings → Restore from server → the data stays the same, and the exercise count is still 84.
- [ ] **Step 5:** Nothing to commit unless fixes were needed. Push the branch and open a PR only when the user asks.

---

## Self-review against the spec

| Spec item | Task |
|---|---|
| §1 tables, UUID ids, `event.presetId`, `preset.archived` | 1 |
| §1 `totalKg` rule | 2 |
| §1 deletes and integrity (event, preset, workout, exercise, equipment, template item) | 5 |
| §3 seed with fixed UUIDs + `exercises.seeded` flag | 4 |
| §4 `presetId` set on event creation | 5 (Step 6) |
| §5 mobile v2, v1 accepted, restore order, reseed after v1, rest timer cleared on restore | 3, 4 |
| §5 API raw body, version 1–2, JsonNode GET, 20 MB | 6 |
| §6 Jest `totalKg` and backup; API v2/v1/413 | 2, 3, 6 |
| Equipment/exercise/template **UI**, live session | plans 2 and 3 |
