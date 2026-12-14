# Bodyweight and Measurements Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers-extended-cc:subagent-driven-development (if subagents available) or superpowers-extended-cc:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Weigh-ins, a guided body-measurement flow on the app's own body figure, and the trend, pump, afternoon, measure-twice and side-gap rules from spec 8.

**Architecture:** Three new SQLite tables (drizzle migration). Pure rules live in `mobile/src/measure/` and are unit tested. A db module writes in one transaction per save and calls `markDataChanged()`. The UI is a Progress-tab card, a weigh-in sheet, a `/measure` step flow and a `/measurements` history route, all reusing `Figure` from `BodyMap.tsx`. Backup and API snapshot move to v9. The side gap is a new guardrail rule.

**Tech Stack:** Expo / React Native, expo-router, NativeWind, drizzle-orm + expo-sqlite, Reanimated, react-native-svg, expo-notifications, Jest. API: Spring Boot, Maven (`./mvnw`).

**Spec:** `docs/superpowers/specs/2026-12-02-body-measurements-design.md` (refreshed 2026-12-14). Read it first; section numbers below (§) point into it.

---

## Ground rules for every task

- Work in `mobile/` unless a path says `api/`. Run Jest once, not in watch mode: `cd mobile && npx jest <path>` (the `test` script uses `--watchAll`, so don't use `npm test`).
- Type check: `cd mobile && npx tsc --noEmit`. It must stay clean after each task.
- Commits: the repo owner's rule is that every commit goes through the `commit` skill (`/commit`): `type(scope): Subject` with a capital letter, at least 3 words, and a last body line `Changelog: Feature` (or `Fix`, `Refactor`). No Co-authored-by trailer. The `git commit` lines below show the intended subject only.
- Code style: follow the neighbouring files. Comments say why, in plain sentences. Colours are the app's (`#151514` background, `#222221` cards, `#2c2c2b` fields, `#0A84FF` primary, `#a1a1a6` / `#8e8e93` grey text, Rubik via `P`). Buttons use `RealButton`; sheets use `src/components/ui/Sheet.tsx`.
- Ids come from `newId()` (`src/db/ids.ts`). Times are UTC ISO strings. Local days are `ymd(date)` from `src/workout/guardrails/history.ts:104`.
- No review per task: one review runs after the last task.

## File map

| File | New / changed | Responsibility |
|---|---|---|
| `mobile/src/db/schema.ts` | changed | `weighInTable`, `measurementSessionTable`, `measurementTable` |
| `mobile/src/drizzle/00xx_*.sql`, `meta/`, `migrations.js` | generated | migration |
| `mobile/src/db/types.ts` | changed | `SelectWeighIn`, `SelectMeasurementSession`, `SelectMeasurement` |
| `mobile/src/measure/sites.ts` | new | site data, order |
| `mobile/src/measure/rules.ts` | new | all pure rules |
| `mobile/src/measure/__tests__/*.test.ts` | new | rule tests |
| `mobile/src/db/measurements.ts` | new | reads and writes |
| `mobile/src/db/__tests__/measurementsDb.test.ts` | new | db tests on the in-memory db |
| `mobile/src/db/workoutSession.ts` | changed | `startWorkout` bodyweight from the latest weigh-in |
| `mobile/src/backup/backup.ts`, `fileBackup.ts`, `upgradeBackup.ts`, `src/sync/localSnapshot.ts` | changed | v9 |
| `api/.../dto/SnapshotDto.java`, `service/SnapshotService.java`, `controller/SnapshotControllerTest.java` | changed | v9 |
| `mobile/src/settings/measureSettings.ts` | new | `measure.selectedSites`, `measure.reminderId` |
| `mobile/src/notifications/measureReminder.ts` | new | "measure tomorrow" |
| `mobile/app/_layout.tsx` | changed | notification tap opens `/measure` |
| `mobile/src/workout/guardrails/sideGap.ts` (+ `types.ts`, `index.ts`, UI switches) | new / changed | side gap rule |
| `mobile/src/hooks/useGuardrails.ts` | changed | loads measurements into `GuardrailInput` |
| `mobile/src/components/measure/MeasureFigure.tsx` | new | figure, dots, zoom, tape |
| `mobile/src/components/measure/KgField.tsx`, `WeighInSheet.tsx` | new | kg field with − / +, weigh-in sheet |
| `mobile/src/components/progress/MeasureCard.tsx` | new | Progress card |
| `mobile/src/components/measure/*Step.tsx` | new | flow steps |
| `mobile/app/measure.tsx`, `mobile/app/measurements.tsx` | new | routes |
| `GLOSSARY.md` | changed | new terms |

---

### Task 1: Tables, migration and types

**Files:**
- Modify: `mobile/src/db/schema.ts` (append after `guardrailActionTable`)
- Modify: `mobile/src/db/types.ts:27` (next to `SelectBodyLog`)
- Generated: `mobile/src/drizzle/*`

- [ ] **Step 1: Add the tables** (column notes are §1 of the spec)

```ts
/** A bodyweight reading (spec 8 §1). Workout bodyweight is separate: it is taken clothed */
export const weighInTable = sqliteTable("weigh_in", {
  id: text().primaryKey(),
  at: text().notNull(),
  kg: real().notNull(),
  source: text().notNull(), // quick | session
  /** Set when source = session; deleting the session sets it to null and keeps the weigh-in */
  measurementSessionId: text(),
});

export const measurementSessionTable = sqliteTable("measurement_session", {
  id: text().primaryKey(),
  at: text().notNull(),
  /** Measured inside 24 h of a workout after "Measure anyway" */
  pumped: int({ mode: "boolean" }).notNull().default(false),
  hoursSinceWorkout: real(),
  note: text(),
});

/** One girth. No foreign keys: deleting a session deletes these in the same transaction */
export const measurementTable = sqliteTable(
  "measurement",
  {
    id: text().primaryKey(),
    sessionId: text().notNull(),
    site: text().notNull(), // a SiteKey from measure/sites
    side: text().notNull(), // left | right | none
    /** First reading */
    cm: real().notNull(),
    /** Second reading from "Measure once more"; the value used is their mean */
    cm2: real(),
  },
  t => [uniqueIndex("measurement_session_site_side").on(t.sessionId, t.site, t.side)]
);
```

`schema.ts:1` imports `int, real, sqliteTable, text` only: add `uniqueIndex` to that import from `drizzle-orm/sqlite-core`. Declare the boolean the way other boolean columns in `schema.ts` do.

- [ ] **Step 2: Add the types** in `types.ts`

```ts
export type SelectWeighIn = typeof weighInTable.$inferSelect;
export type SelectMeasurementSession = typeof measurementSessionTable.$inferSelect;
export type SelectMeasurement = typeof measurementTable.$inferSelect;
```

- [ ] **Step 3: Generate the migration**

Run: `cd mobile && npx drizzle-kit generate --name measurements`
Expected: a new `src/drizzle/00NN_measurements.sql` with three `CREATE TABLE` and one `CREATE UNIQUE INDEX`, plus updated `meta/` and `migrations.js`. Open the SQL and check that it touches no other table.

- [ ] **Step 4: Check that the in-memory db runs it**

Run: `cd mobile && npx jest src/db/__tests__/bodyLogDb.test.ts`
Expected: PASS (`memoryDb()` runs every migration, so a broken one fails here).

Run: `cd mobile && npx tsc --noEmit` → no errors.

- [ ] **Step 5: Commit** — `feat(measure): Add weigh-in and measurement tables`

---

### Task 2: Sites and their order

**Files:**
- Create: `mobile/src/measure/sites.ts`
- Test: `mobile/src/measure/__tests__/sites.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "@jest/globals";
import { DEFAULT_SITES, orderSites, SITES } from "../sites";

describe("orderSites", () => {
  it("orders any picked keys top to bottom", () => {
    expect(orderSites(["calf", "waist", "chest", "neck", "upperArmFlexed"])).toEqual([
      "neck", "chest", "upperArmFlexed", "waist", "calf",
    ]);
  });
  it("drops unknown keys and duplicates", () => {
    expect(orderSites(["waist", "nope", "waist"] as never)).toEqual(["waist"]);
  });
});

describe("SITES", () => {
  it("has the ten sites of spec §2, four on at the start", () => {
    expect(SITES).toHaveLength(10);
    expect(DEFAULT_SITES).toEqual(["chest", "upperArmFlexed", "forearm", "waist"]);
  });
  it("measures arms, forearms, thighs and calves per side", () => {
    expect(SITES.filter(s => s.sided).map(s => s.key).sort()).toEqual(
      ["calf", "forearm", "thigh", "upperArmFlexed", "upperArmRelaxed"].sort()
    );
  });
});
```

- [ ] **Step 2: Run it** — `cd mobile && npx jest src/measure/__tests__/sites.test.ts` → FAIL, module not found.

- [ ] **Step 3: Implement `sites.ts`**

```ts
/** Body measurement sites (spec 8 §2). Drawing data is in the Figure's coordinates (bodyPaths.ts) */
export const SITE_KEYS = [
  "neck", "shoulders", "chest", "upperArmFlexed", "upperArmRelaxed",
  "forearm", "waist", "hips", "thigh", "calf",
] as const; // top to bottom: this is the flow's order
export type SiteKey = (typeof SITE_KEYS)[number];
export type Side = "left" | "right" | "none";

type Point = { x: number; y: number };
/** A tape line: an ellipse across the body part */
export type Band = { cx: number; cy: number; rx: number; ry: number; angle: number };

export type Site = {
  key: SiteKey;
  label: string;
  sided: boolean;
  state: "flexed" | "relaxed";
  defaultOn: boolean;
  instruction: string;
  /** Tap target on the whole figure; for a sided site, the figure's left side (viewer's right) */
  dot: Point;
  /** viewBox the step screen zooms to: [x, y, width, height] */
  zoom: [number, number, number, number];
  tape: Band;
  wrong: Band[];
};

export const SITES: Site[] = [/* one entry per row of spec §2, in SITE_KEYS order */];
```

Fill `SITES` from the spec table (labels, sided, state, defaultOn, instruction text: "Bend the elbow and tense. Tape around the biggest point of the biceps, level all round." style, one sentence each). For the drawing data, use the figure's joints (`FRONT.joints` in `src/components/exercises/bodyPaths.ts`) as anchors. Values tried in the design pictures:

| Site | dot | tape (cx, cy, rx, ry, angle) | wrong bands |
|---|---|---|---|
| upperArmFlexed | (486, 330) | (482, 338, 64, 12, −33.6) | armpit (452, 282, 50, 12, −33.6); near elbow (528, 392, 50, 12, −33.6) |
| upperArmRelaxed | (172, 330) | mirror of the flexed one, halfway shoulder → elbow | — |
| forearm | (585, 470) | | wrist (618, 531) |
| chest | (385, 300) | | |
| waist | (330, 445) | | |
| neck | (330, 180) | | |
| shoulders | (205, 262) | | |
| hips | (330, 560) | | |
| thigh | (400, 760) | | |
| calf | (430, 990) | | |

Every site needs a `zoom`, `tape` and `wrong` value now, or `tsc` fails: give the rest provisional values around their dot (zoom about 260×230 centred on it, a horizontal tape of rx 60). Task 11 sets them by eye. `upperArmRelaxed` sits on the other arm (172, 330) so its dot doesn't cover `upperArmFlexed`'s; say so in a comment. Then:

```ts
export const DEFAULT_SITES = SITES.filter(s => s.defaultOn).map(s => s.key);
export const siteOf = (key: SiteKey) => SITES.find(s => s.key === key)!;
/** Picked keys in the flow's top-to-bottom order, unknown ones dropped */
export const orderSites = (keys: readonly string[]): SiteKey[] =>
  SITE_KEYS.filter(k => keys.includes(k));
/** The sides a site is measured on */
export const sidesOf = (key: SiteKey): Side[] => (siteOf(key).sided ? ["left", "right"] : ["none"]);
```

`DEFAULT_SITES` must come out in `SITE_KEYS` order: chest, upperArmFlexed, forearm, waist. Keep the `SITES` array in that order.

- [ ] **Step 4: Run it** — PASS.
- [ ] **Step 5: Commit** — `feat(measure): Add measurement sites in body order`

---

### Task 3: Measurement rules (pump, change, two readings)

**Files:**
- Create: `mobile/src/measure/rules.ts`
- Test: `mobile/src/measure/__tests__/rules.test.ts`

- [ ] **Step 1: Write the failing tests**

```ts
import { describe, expect, it } from "@jest/globals";
import { changeSinceLast, measuredCm, pumpStatus, readingsApart, type SiteEntry } from "../rules";

const at = (iso: string) => new Date(iso);

describe("pumpStatus", () => {
  const now = at("2026-12-14T12:00:00.000Z");
  it("is pumped at 23 h 59 m", () => {
    expect(pumpStatus("2026-12-13T12:01:00.000Z", now)).toEqual({ pumped: true, hours: 23 + 59 / 60 });
  });
  it("is not pumped at 24 h", () => {
    expect(pumpStatus("2026-12-13T12:00:00.000Z", now).pumped).toBe(false);
  });
  it("is not pumped with no workout", () => {
    expect(pumpStatus(null, now)).toEqual({ pumped: false, hours: null });
  });
});

describe("measuredCm", () => {
  it("is the first reading alone", () => expect(measuredCm({ cm: 36.5, cm2: null })).toBe(36.5));
  it("is the mean of two, one decimal", () => expect(measuredCm({ cm: 36.5, cm2: 36.8 })).toBe(36.7));
});

describe("readingsApart", () => {
  it("is null within 1.0 cm", () => expect(readingsApart(36.0, 37.0)).toBeNull());
  it("is the gap above 1.0 cm", () => expect(readingsApart(36.0, 37.4)).toBe(1.4));
  it("is null with one reading", () => expect(readingsApart(36.0, null)).toBeNull());
});

describe("changeSinceLast", () => {
  const e = (at: string, cm: number, over: Partial<SiteEntry> = {}): SiteEntry => ({
    at, site: "upperArmFlexed", side: "left", cm, cm2: null, pumped: false, ...over,
  });
  it("is null for a first entry", () => {
    expect(changeSinceLast([e("2026-12-14", 36.5)], "upperArmFlexed", "left")).toBeNull();
  });
  it("skips pumped sessions on both ends", () => {
    const list = [e("2026-11-16", 36.0), e("2026-12-02", 37.2, { pumped: true }), e("2026-12-14", 36.5)];
    expect(changeSinceLast(list, "upperArmFlexed", "left")).toEqual({ value: 36.5, change: 0.5, since: "2026-11-16" });
  });
  it("keeps left and right apart", () => {
    const list = [e("2026-11-16", 36.0), e("2026-12-14", 36.6, { side: "right" })];
    expect(changeSinceLast(list, "upperArmFlexed", "right")).toBeNull();
  });
  it("uses the mean of two readings", () => {
    const list = [e("2026-11-16", 36.0), e("2026-12-14", 36.4, { cm2: 36.6 })];
    expect(changeSinceLast(list, "upperArmFlexed", "left")?.change).toBe(0.5);
  });
});
```

- [ ] **Step 2: Run** — `cd mobile && npx jest src/measure/__tests__/rules.test.ts` → FAIL.

- [ ] **Step 3: Implement**

```ts
import type { Side, SiteKey } from "./sites";

const HOUR = 3_600_000;
export const PUMP_HOURS = 24;
/** Two readings further apart than this get "check the tape spot" (a guess, unverified) */
export const READINGS_APART_CM = 1.0;

const round1 = (n: number) => Math.round(n * 10) / 10;

/** Whether the latest finished workout is recent enough to swell muscles (spec §3.3 step 2) */
export const pumpStatus = (lastFinishedAt: string | null, now: Date) => {
  if (!lastFinishedAt) return { pumped: false, hours: null };
  const hours = (now.getTime() - Date.parse(lastFinishedAt)) / HOUR;
  return { pumped: hours < PUMP_HOURS, hours };
};

/** The value a measurement row stands for: its reading, or the mean of its two */
export const measuredCm = (r: { cm: number; cm2: number | null }) =>
  r.cm2 == null ? r.cm : round1((r.cm + r.cm2) / 2);

export const readingsApart = (cm: number, cm2: number | null) => {
  if (cm2 == null) return null;
  const gap = round1(Math.abs(cm - cm2));
  return gap > READINGS_APART_CM ? gap : null;
};

export type SiteEntry = {
  at: string; site: SiteKey; side: Side; cm: number; cm2: number | null; pumped: boolean;
};

/** The latest non-pumped value and its change since the one before (null if fewer than two) */
export const changeSinceLast = (entries: SiteEntry[], site: SiteKey, side: Side) => {
  const list = entries
    .filter(e => e.site === site && e.side === side && !e.pumped)
    .sort((a, b) => a.at.localeCompare(b.at));
  if (list.length < 2) return null;
  const [prev, last] = list.slice(-2);
  return { value: measuredCm(last), change: round1(measuredCm(last) - measuredCm(prev)), since: prev.at };
};
```

Watch for float noise in the 23 h 59 m test. If `toEqual` fails on `hours`, compare it with `toBeCloseTo` instead.

- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** — `feat(measure): Add pump, change and two-reading rules`

---

### Task 4: Weight rules (trend, afternoon, due, start bodyweight, session weigh-in)

**Files:**
- Modify: `mobile/src/measure/rules.ts`
- Test: `mobile/src/measure/__tests__/weightRules.test.ts`

Tests use local times. Build dates with `new Date(2026, 11, 14, 8, 0)` (local), not ISO `Z` strings, so they pass in any time zone.

- [ ] **Step 1: Write the failing tests**

```ts
import { describe, expect, it } from "@jest/globals";
import { isAfternoon, measureDue, sessionWeighIn, startBodyweight, weightTrend } from "../rules";

const local = (d: number, h = 8) => new Date(2026, 11, d, h, 0).toISOString();
const w = (d: number, kg: number, h = 8) => ({ at: local(d, h), kg });
const now = new Date(2026, 11, 14, 20, 0);

describe("isAfternoon", () => {
  it("11:59 is morning", () => expect(isAfternoon(new Date(2026, 11, 14, 11, 59).toISOString())).toBe(false));
  it("12:00 is afternoon", () => expect(isAfternoon(local(14, 12))).toBe(true));
});

describe("weightTrend", () => {
  it("hides the average with fewer than 3 in 7 days", () => {
    expect(weightTrend([w(13, 78), w(14, 78.2)], now).average).toBeNull();
  });
  it("averages the last 7 local days", () => {
    expect(weightTrend([w(7, 90), w(8, 78), w(12, 78.4), w(14, 78.2)], now).average).toBe(78.2);
  });
  it("drops afternoon weigh-ins when mornings exist", () => {
    expect(weightTrend([w(12, 78), w(13, 78), w(14, 78), w(14, 80, 18)], now).average).toBe(78);
  });
  it("keeps afternoon weigh-ins when there is nothing else", () => {
    expect(weightTrend([w(12, 78, 18), w(13, 78, 18), w(14, 81, 18)], now).average).toBe(79);
  });
  it("gives the weekly change against the 7 days before", () => {
    const list = [w(1, 79), w(3, 79), w(5, 79), w(9, 78.5), w(11, 78.5), w(13, 78.5)];
    expect(weightTrend(list, now).weekly).toBe(-0.5);
  });
  it("hides the weekly change when the earlier week has fewer than 3", () => {
    expect(weightTrend([w(5, 79), w(9, 78.5), w(11, 78.5), w(13, 78.5)], now).weekly).toBeNull();
  });
});

describe("measureDue", () => {
  const s = (d: number, pumped = false) => ({ at: local(d), pumped });
  const dec14 = new Date(2026, 11, 14, 9, 0);
  it("is not due with no session", () => expect(measureDue([], dec14)).toBe(false));
  it("is not due at 27 days", () => expect(measureDue([{ at: new Date(2026, 10, 17, 8).toISOString(), pumped: false }], dec14)).toBe(false));
  it("is due at 28 days", () => expect(measureDue([{ at: new Date(2026, 10, 16, 8).toISOString(), pumped: false }], dec14)).toBe(true));
  it("ignores pumped sessions", () => {
    expect(measureDue([{ at: new Date(2026, 10, 1, 8).toISOString(), pumped: false }, s(10, true)], dec14)).toBe(true);
  });
});

describe("startBodyweight", () => {
  it("takes the weigh-in first", () => expect(startBodyweight(78.2, 80)).toBe(78.2));
  it("falls back to the last workout", () => expect(startBodyweight(null, 80)).toBe(80));
  it("is null with neither", () => expect(startBodyweight(null, null)).toBeNull());
});

describe("sessionWeighIn", () => {
  it("writes nothing when unchanged", () => expect(sessionWeighIn(78.2, 78.2)).toBe(false));
  it("writes a changed value", () => expect(sessionWeighIn(78.2, 78.4)).toBe(true));
  it("writes when there was none today", () => expect(sessionWeighIn(null, 78.4)).toBe(true));
  it("writes nothing when skipped", () => expect(sessionWeighIn(78.2, null)).toBe(false));
});
```

Count the days carefully. With `now` = 14 Dec, "the last 7 local days" is 8–14 Dec, and "the 7 days before" is 1–7 Dec. The `averages the last 7 local days` test relies on 7 Dec (90 kg) being outside the window: (78 + 78.4 + 78.2) / 3 = 78.2.

- [ ] **Step 2: Run** — `cd mobile && npx jest src/measure/__tests__/weightRules.test.ts` → FAIL.

- [ ] **Step 3: Implement** (append to `rules.ts`)

```ts
import { addDays, differenceInCalendarDays, startOfDay } from "date-fns";

export const TREND_DAYS = 7;
export const TREND_MIN = 3;
export const MEASURE_EVERY_DAYS = 28;

/** Weighed at 12:00 local time or later: food and water inflate it (spec §3.5) */
export const isAfternoon = (at: string) => new Date(at).getHours() >= 12;

type Weigh = { at: string; kg: number };

/** Mean of a window's weigh-ins, mornings only when it has any; null under TREND_MIN */
const windowAverage = (list: Weigh[]) => {
  const mornings = list.filter(x => !isAfternoon(x.at));
  const use = mornings.length ? mornings : list;
  if (use.length < TREND_MIN) return null;
  return round1(use.reduce((sum, x) => sum + x.kg, 0) / use.length);
};

const inDays = (list: Weigh[], from: Date, to: Date) =>
  list.filter(x => { const t = new Date(x.at); return t >= from && t < to; });

/** 7-day average and its change against the 7 days before (spec §3.4) */
export const weightTrend = (list: Weigh[], now: Date) => {
  const end = addDays(startOfDay(now), 1);
  const start = addDays(end, -TREND_DAYS);
  const average = windowAverage(inDays(list, start, end));
  const before = windowAverage(inDays(list, addDays(start, -TREND_DAYS), start));
  return { average, weekly: average != null && before != null ? round1(average - before) : null };
};

/** The 7-day average for each of the last `days` days that has one, oldest first (card trend line) */
export const trendLine = (list: Weigh[], now: Date, days = 30) =>
  Array.from({ length: days }, (_, i) => addDays(startOfDay(now), i - days + 1))
    .map(day => ({ day, average: weightTrend(list, day).average }))
    .filter((p): p is { day: Date; average: number } => p.average != null);

/** The last non-pumped session is 28 days old or more (spec §3.3, due reminder) */
export const measureDue = (sessions: { at: string; pumped: boolean }[], now: Date) => {
  const last = sessions.filter(s => !s.pumped).map(s => s.at).sort().at(-1);
  return last != null && differenceInCalendarDays(now, new Date(last)) >= MEASURE_EVERY_DAYS;
};

/** A new workout's bodyweight: the latest weigh-in, else the last workout's (spec §3.9) */
export const startBodyweight = (weighInKg: number | null, lastWorkoutKg: number | null) =>
  weighInKg ?? lastWorkoutKg ?? null;

/** Whether the session's bodyweight step writes a weigh-in (spec §3.3 step 3) */
export const sessionWeighIn = (todayKg: number | null, enteredKg: number | null) =>
  enteredKg != null && enteredKg !== todayKg;
```

`round1` is defined in Task 3. Keep all imports at the top of the file.

- [ ] **Step 4: Run** → PASS. Then `npx tsc --noEmit`.
- [ ] **Step 5: Commit** — `feat(measure): Add weight trend and due rules`

---

### Task 5: Db module

**Files:**
- Create: `mobile/src/db/measurements.ts`
- Test: `mobile/src/db/__tests__/measurementsDb.test.ts`

Copy the `jest.mock` lines from `src/db/__tests__/bodyLogDb.test.ts:21-27` (in-memory db, `markDataChanged`, `expo-crypto`); leave out its body-log mock.

- [ ] **Step 1: Write the failing tests**

```ts
describe("measurements db", () => {
  it("saves a weigh-in", () => {
    saveWeighIn(78.2, new Date("2026-12-14T07:12:00.000Z"));
    expect(loadWeighIns()[0]).toMatchObject({ kg: 78.2, source: "quick" });
  });

  it("saves a session, its measurements and a changed weigh-in in one go", () => {
    const id = saveSession({
      at: new Date("2026-12-14T08:00:00.000Z"),
      pumped: false,
      hoursSinceWorkout: 50,
      weighInKg: 78.4,
      todayKg: 78.2,
      values: [
        { site: "upperArmFlexed", side: "left", cm: 36.5, cm2: 36.7 },
        { site: "waist", side: "none", cm: 82, cm2: null },
      ],
    });
    expect(loadSiteEntries().filter(e => e.sessionId === id)).toHaveLength(2);
    expect(loadWeighIns().find(w => w.measurementSessionId === id)?.kg).toBe(78.4);
  });

  it("writes no weigh-in when the session's matches today's", () => {
    const before = loadWeighIns().length;
    saveSession({ at: new Date(), pumped: false, hoursSinceWorkout: null, weighInKg: 78.2, todayKg: 78.2, values: [] });
    expect(loadWeighIns()).toHaveLength(before);
  });

  it("deleting a session deletes its measurements and keeps its weigh-in unlinked", () => {
    const id = saveSession({ at: new Date(), pumped: true, hoursSinceWorkout: 3, weighInKg: 79, todayKg: null,
      values: [{ site: "chest", side: "none", cm: 101, cm2: null }] });
    deleteSession(id);
    expect(loadSiteEntries().some(e => e.sessionId === id)).toBe(false);
    expect(loadWeighIns().find(w => w.kg === 79)?.measurementSessionId).toBeNull();
  });

  it("edits and deletes a weigh-in", () => {
    const id = saveWeighIn(80, new Date());
    updateWeighIn(id, 80.5);
    expect(loadWeighIns().find(w => w.id === id)?.kg).toBe(80.5);
    deleteWeighIn(id);
    expect(loadWeighIns().some(w => w.id === id)).toBe(false);
  });
});
```

- [ ] **Step 2: Run** — FAIL.

- [ ] **Step 3: Implement** with this API (sync drizzle calls, as `bodyLog.ts` does):

```ts
export type SessionDraft = {
  at: Date; pumped: boolean; hoursSinceWorkout: number | null;
  /** The bodyweight step's value (null when skipped) and today's existing weigh-in */
  weighInKg: number | null; todayKg: number | null;
  values: { site: SiteKey; side: Side; cm: number; cm2: number | null }[];
};

export const loadWeighIns: () => SelectWeighIn[];            // newest first
export const loadLatestWeighIn: () => SelectWeighIn | null;
export const loadTodayWeighIn: (now?: Date) => SelectWeighIn | null; // newest of the local day
export const saveWeighIn: (kg: number, at?: Date) => string;
export const updateWeighIn: (id: string, kg: number) => void;
export const deleteWeighIn: (id: string) => void;
export const saveSession: (d: SessionDraft) => string;       // one transaction
export const deleteSession: (id: string) => void;            // one transaction
export const loadSessions: () => SelectMeasurementSession[]; // newest first
/** Every measurement joined with its session's at and pumped, oldest first */
export const loadSiteEntries: () => (SiteEntry & { sessionId: string })[];
export const onMeasureChange: (fn: () => void) => () => void;
```

Every writer calls `markDataChanged()` from `../sync/upload` and then the listeners (the `changed()` pattern in `bodyLog.ts:37-41`). `saveSession` uses `sessionWeighIn(todayKg, weighInKg)` from `measure/rules` to decide on the weigh-in row (`source: "session"`, `measurementSessionId: id`).

- [ ] **Step 4: Run** → PASS; `npx tsc --noEmit`.
- [ ] **Step 5: Commit** — `feat(measure): Store weigh-ins and measurement sessions`

---

### Task 6: A workout starts with the latest weigh-in

**Files:**
- Modify: `mobile/src/db/workoutSession.ts:305-322` (`startWorkout`)
- Test: an existing workout-session db test, or a new `src/db/__tests__/startBodyweightDb.test.ts` with the same mock header

- [ ] **Step 1: Write the failing test.** The in-memory db is shared by every test in a file, so order matters: first, with only a finished workout at 80 kg, a new workout gets 80; then, after a weigh-in of 78.2, `startWorkout({ eventId: null, presetId })` creates a workout with `bodyweightKg` 78.2. Seed a preset the way `bodyLogDb.test.ts` does.
- [ ] **Step 2: Run** → the weigh-in case FAILS (it is 80).
- [ ] **Step 3: Implement.** Inside the transaction, read the newest `weighInTable` row (`orderBy(desc(weighInTable.at)).limit(1)`) and set `bodyweightKg: startBodyweight(weigh?.kg ?? null, last?.bodyweightKg ?? null)`. Update the doc comment above `startWorkout`.
- [ ] **Step 4: Run** → PASS, plus the existing tests under `src/db/__tests__/`.
- [ ] **Step 5: Commit** — `feat(measure): Start workouts at the latest weigh-in`

---

### Task 7: Backup and local snapshot v9

**Files:**
- Modify: `mobile/src/backup/backup.ts` (`:21`, `:23-35`, `:41`, `:47-59`, parse functions near `:445`, version check `:505-515`, lists `:520-540`)
- Modify: `mobile/src/backup/fileBackup.ts:105-123`
- Modify: `mobile/src/backup/upgradeBackup.ts` (only if it lists every key; check it)
- Modify: `mobile/src/sync/localSnapshot.ts`
- Test: `mobile/src/backup/__tests__/backup.test.ts`, `fileBackup.test.ts`

- [ ] **Step 1: Write the failing tests** in `backup.test.ts`, next to the body-log ones (`:684-770`):
  - a v9 backup with one row in each new list round-trips through `parseBackup(JSON.stringify(...))`
  - a v8 file parses with `weighIns`, `measurementSessions` and `measurements` as `[]`
  - a v9 file without `measurements` throws "The backup is missing measurements"
  - a weigh-in with a bad `source`, a measurement with an unknown `site` or `side`, and a `kg` outside 20–300 or a `cm` outside 5–250 each throw a row error
  - update the shared fixtures (`:238`) for the three new keys
  - existing tests pinned to v8 change on purpose: `backup.test.ts:76` uses 9 as "a newer version" → make it 10; the seven `expect(backup.version).toBe(8)` (`:245`, `:446`, `:508`, `:613`, `:698`, `:765`, `:813`) → 9; `fileBackup.test.ts:154-156` expects 13 deletes starting with `guardrailActionTable` → 16 starting with `weighInTable`
- [ ] **Step 2: Run** `npx jest src/backup` → FAIL.
- [ ] **Step 3: Implement:**
  - `BACKUP_VERSION = 9`; `sourceVersion` gains `| 9`; `WorkoutData` and `emptyWorkoutData` gain `weighIns`, `measurementSessions`, `measurements`.
  - `parseWeighIn`, `parseMeasurementSession`, `parseMeasurement` built on `requireFields`. Validate `source` ∈ quick | session, `site` ∈ `SITE_KEYS`, `side` ∈ left | right | none, and the ranges. `pumped` via `bool`.
  - Accept `data.version === 9` in the check, and read the three lists only when `data.version >= 9`, with the comment "Absent before version 9".
  - `TABLES` in `fileBackup.ts`: add `[measurementSessionTable, "measurementSessions"]`, then `[measurementTable, "measurements"]`, then `[weighInTable, "weighIns"]`, after `guardrailActions`.
  - `restoreBackup` gets its reminder cancel in Task 9, not here.
  - `buildLocalSnapshot`: select the three tables and pass them in.
- [ ] **Step 4: Run** `npx jest src/backup src/sync` → PASS; `npx tsc --noEmit`.
- [ ] **Step 5: Commit** — `feat(backup): Back up weigh-ins and measurements as v9`

---

### Task 8: API accepts snapshot v9

**Files:**
- Modify: `api/src/main/java/com/impulse/api/dto/SnapshotDto.java:14`
- Modify: `api/src/main/java/com/impulse/api/service/SnapshotService.java:100-111`
- Test: `api/src/test/java/com/impulse/api/controller/SnapshotControllerTest.java`

- [ ] **Step 1: Write the failing tests**, following `putV8_isAcceptedWithAnUnwellLog` (`:247`) and `put_rejectsAV6BodyWithoutBodyLogs`:

```java
private static final String V8_LISTS = "\"pain\": [], \"goals\": [], \"guardrailActions\": [], \"bodyLogs\": []";

@Test
void putV9_isAcceptedWithMeasurements() throws Exception {
    putSnapshot(token, SNAPSHOT_V2.replace("\"version\": 2", "\"version\": 9, " + V8_LISTS
            + ", \"weighIns\": [{\"id\": \"w1\", \"at\": \"2026-12-14T07:12:00.000Z\", \"kg\": 78.2, \"source\": \"quick\"}]"
            + ", \"measurementSessions\": [], \"measurements\": []"))
            .andExpect(status().isOk());

    mockMvc.perform(get(PATH).header("Authorization", "Bearer " + token))
            .andExpect(jsonPath("$.version").value(9))
            .andExpect(jsonPath("$.weighIns[0].kg").value(78.2));
}

@Test
void put_rejectsAV9BodyWithoutMeasurements() throws Exception {
    putSnapshot(token, SNAPSHOT_V2.replace("\"version\": 2", "\"version\": 9, " + V8_LISTS
            + ", \"weighIns\": [], \"measurementSessions\": []"))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.error").value("measurements must be an array"));
}
```

Also change the existing `put_rejectsAWrongVersion` (`SnapshotControllerTest.java:314-318`): it sends version 9 and expects "…7 or 8". Make it send 10 and expect "version must be 1, 2, 3, 4, 5, 6, 7, 8 or 9".

- [ ] **Step 2: Run** `cd api && ./mvnw -q test -Dtest=SnapshotControllerTest` → the new tests FAIL.
- [ ] **Step 3: Implement.** In the DTO, `@Max(9)`, both messages read "must be 1, 2, 3, 4, 5, 6, 7, 8 or 9", and the doc comment's "(v1 to v8)" (`SnapshotDto.java:11`) becomes "(v1 to v9)". In the service, after the bodyLogs check:

```java
if (snapshot.version() >= 9) {
    for (String list : List.of("weighIns", "measurementSessions", "measurements")) {
        if (!body.path(list).isArray()) {
            throw new SnapshotValidationException(list + " must be an array");
        }
    }
}
```

- [ ] **Step 4: Run** the whole class → PASS.
- [ ] **Step 5: Commit** — `feat(api): Accept snapshot version 9 with measurements`

---

### Task 9: Settings keys and the "measure tomorrow" reminder

**Files:**
- Create: `mobile/src/settings/measureSettings.ts`
- Create: `mobile/src/notifications/measureReminder.ts`
- Modify: `mobile/src/notifications/dailyDigest.ts` (`setupNotifications`: register the channel next to the others at `:35-55`)
- Modify: `mobile/app/_layout.tsx:140-150` (tap opens `/measure`)
- Modify: `mobile/src/backup/fileBackup.ts` (`restoreBackup` cancels it)
- Test: `mobile/src/settings/__tests__/measureSettings.test.ts` and `mobile/src/notifications/__tests__/measureReminder.test.ts`; check how existing tests there mock `expo-notifications` and `expo-sqlite/kv-store`, and copy that

- [ ] **Step 1: Tests:**
  - `getSelectedSites()` returns `DEFAULT_SITES` when nothing is stored or the JSON is broken, and drops unknown keys.
  - `nextMeasureTime(now)`: 08:00 local the next day, also when `now` is 00:30.
  - `scheduleMeasureReminder()` cancels the id in `measure.reminderId`, schedules with `data: { type: "measure" }` on the `reminders` channel, and stores the new id. It returns `"denied"` when permission stays denied after one request.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement.** `measureSettings.ts` follows `src/settings/chartRange.ts` (`Storage` sync calls in try/catch). `measureReminder.ts` exports `MEASURE_TYPE = "measure"`, `MEASURE_CHANNEL_ID = "reminders"`, `nextMeasureTime`, `scheduleMeasureReminder(): Promise<"scheduled" | "denied">` and `cancelMeasureReminder()`. Title "Good time to measure", body "No workout in the last day, so muscles measure true." In `_layout.tsx`, add one branch to `open`: `if (data?.type === "measure") { Notifications.clearLastNotificationResponse(); router.push("/measure"); return; }` before the unfinished-workout check. Add `await cancelMeasureReminder()` in `restoreBackup`.
- [ ] **Step 4: Run** → PASS; `npx tsc --noEmit`.
- [ ] **Step 5: Commit** — `feat(measure): Remind to measure the next morning`

---

### Task 10: Side gap guardrail

**Files:**
- Create: `mobile/src/workout/guardrails/sideGap.ts`
- Modify: `mobile/src/workout/guardrails/types.ts:4` (`Rule` gains `"sideGap"`), `:31-46` (`GuardrailInput.measurements?: SiteEntry[]`)
- Modify: `mobile/src/workout/guardrails/index.ts` (add `sideGapWarnings` to `allWarnings`)
- Modify: `mobile/src/hooks/useGuardrails.ts:40-75` (load `loadSiteEntries()` into the input)
- Modify: every `switch (w.rule)` / `Record<Rule, …>` that `tsc` flags (for example `src/components/guardrails/WarningData.tsx:389`, `src/workout/guardrails/pastTimes.ts`)
- Test: `mobile/src/workout/guardrails/__tests__/sideGap.test.ts`

- [ ] **Step 1: Write the failing tests** (spec §3.6):

```ts
const e = (at: string, side: "left" | "right", cm: number, pumped = false): SiteEntry =>
  ({ at, site: "upperArmFlexed", side, cm, cm2: null, pumped });
const input = (measurements: SiteEntry[]) => ({ ...emptyInput(), measurements });
// emptyInput: copy the smallest GuardrailInput builder used in the other __tests__ files there

it("one session with a gap doesn't fire", () => {
  expect(sideGapWarnings(input([e("2026-12-14", "left", 35.0), e("2026-12-14", "right", 36.2)]))).toEqual([]);
});
it("two sessions in a row with the same side smaller fire one blue warning", () => {
  const w = sideGapWarnings(input([
    e("2026-11-16", "left", 35.0), e("2026-11-16", "right", 36.1),
    e("2026-12-14", "left", 35.2), e("2026-12-14", "right", 36.4),
  ]));
  expect(w).toHaveLength(1);
  expect(w[0]).toMatchObject({ rule: "sideGap", severity: "blue", title: "Left upper arm (flexed) 1.2 cm smaller", fix: null });
});
it("a flipped side doesn't fire", () => { /* left smaller, then right smaller */ });
it("pumped sessions are skipped", () => { /* the latest pumped: compares the two before it */ });
it("a gap under 1.0 cm doesn't fire", () => { /* 0.9 twice */ });
```

- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement.** Compare gaps rounded with `round1` (`36.4 - 35.2` is `1.1999…` in floats). Title: `` `${side === "left" ? "Left" : "Right"} ${label[0].toLowerCase()}${label.slice(1)} ${gap.toFixed(1)} cm smaller` ``. `startCards.ts` must return no card for `sideGap` (spec §3.6). Group by site, take the sessions (by `at`) that have both sides and aren't pumped, and use the latest two. Fire when both gaps (with `measuredCm`) are ≥ `SIDE_GAP_CM = 1.0` (comment: a guess, unverified) and the same side is smaller. Return `{ rule: "sideGap", key: \`sideGap:${site}\`, severity: "blue", subject: label, title, reason: "Two measurements in a row. A gap this size can mean one side is doing less work.", level: gap, fix: null }`. It sets no `startOnly`, `spot` or `regions`. Then fix each place `tsc` flags. Where a page needs text for the rule (warning page, past times), give it the shortest sensible version: no past times, no fix buttons, only Dismiss.
- [ ] **Step 4: Run** `npx jest src/workout/guardrails` → PASS; `npx tsc --noEmit`.
- [ ] **Step 5: Commit** — `feat(guardrails): Warn when one side measures smaller twice`

---

### Task 11: MeasureFigure

**Files:**
- Create: `mobile/src/components/measure/MeasureFigure.tsx`
- Possibly modify: `mobile/src/components/exercises/BodyMap.tsx` (only to let `Figure` take children or a `viewBox`; keep its current callers unchanged)

The figure is `Figure` with `view={FRONT}`, `rim="#5a5a59"`, every muscle off (`selected={[]} secondary={[]} stressed={[]}`) and no taps.

- [ ] **Step 1:** Read `Figure` (`BodyMap.tsx:63-300`). It renders one `<Svg>` with `viewBox="0 0 BODY_WIDTH BODY_HEIGHT"` and a width fixed to the full body's ratio (`:156-158`). The overlay needs the same coordinates, so add optional props to `Figure`: `viewBox?: [x, y, w, h]` (default the whole body) and `overlay?: ReactNode` (rendered last, inside the `Svg`). Compute the `Svg` width from the viewBox's own ratio (`height * w / h`), so a zoom box fills its frame. Existing callers pass neither, so nothing else changes.
- [ ] **Step 2:** Build `MeasureFigure`:

```tsx
type Props =
  | { mode: "pick"; height: number; picked: SiteKey[]; onToggle: (k: SiteKey) => void }
  | { mode: "site"; height: number; site: SiteKey };
```

  - `pick`: the full figure, with a dot per site from `SITES[].dot`: picked = blue filled with a white rim and a soft halo, otherwise dark with a grey rim. Each dot is wrapped in a `G` with a transparent `Circle r=40` as the tap target, as the joints do (`BodyMap.tsx:268-290`).
  - `site`: `viewBox={site.zoom}`, with the wrong bands dashed (`strokeDasharray="10 9"`, opacity 0.35, `#E5E5E7`), each with a red ✕. The tape is an `AnimatedEllipse` (`Animated.createAnimatedComponent(Ellipse)`) in `#F5C542`, stroke 10, whose `strokeDashoffset` runs from its full length to 0 over 700 ms (`withTiming`) every time `site` changes, so the tape wraps on.
- [ ] **Step 3:** Set the drawing numbers for every site in `sites.ts`. Temporarily render each site in `site` mode on a dev screen, or in a Jest snapshot, and adjust until the tape sits on the spot named in spec §2 and the wrong bands on the faded spots. Keep the dev screen out of the commit.
- [ ] **Step 4:** `npx tsc --noEmit`, plus `npx jest src/components` if there are existing body-map tests.
- [ ] **Step 5: Commit** — `feat(measure): Draw measuring spots on the body figure`

---

### Task 12: Kg field, weigh-in sheet and the Progress card

**Files:**
- Create: `mobile/src/components/measure/KgField.tsx`, `WeighInSheet.tsx`
- Create: `mobile/src/components/progress/MeasureCard.tsx`
- Modify: `mobile/app/(tabs)/progress.tsx`: render the card as the **first** item in both branches, the no-workouts one (`:150`) and the scroll view (`:163`). Weigh-ins need no workout, so a new user must see it. "Top of the Progress tab" wins over "above the Body card".

- [ ] **Step 1: `KgField`** — `{ value: number | null; onChange; min = 20; max = 300 }`. − / + `RealButton`s (neutral) step 0.1. The middle is a numeric `TextInput` (decimal-pad, accepts `,` as `.`), 22 px Rubik-Medium, with a grey "kg" unit, in the `#2c2c2b` 52 px field style of `BodyLogSheet.tsx:151`. Keep the number to one decimal and the range.
- [ ] **Step 2: `WeighInSheet`** — a `Sheet` with the overline "WEIGH-IN · TODAY 08:12" (time now), the title "Your weight", the hint "Morning, before eating, as little on as you can. Workout weight stays separate.", `KgField` prefilled with `loadLatestWeighIn()?.kg`, "−0.2 since Sat" against the latest (hidden with none), and Save (primary) → `saveWeighIn`, close.
- [ ] **Step 3: `MeasureCard`** (spec §3.1). It uses `Label` with "Bodyweight & measurements" on the left and a blue "History" link (→ `/measurements`) on the right, in a `rounded-[18px] bg-[#222221] p-3` card like `BodyCard`.
  - The weight block shows "Weight · today 08:12" (`format` relative day: today / yesterday / `EEE d MMM`), an "afternoon" pill when `isAfternoon`, "78.2 kg", and under it "7-day avg 78.4 · −0.3/week" (from `weightTrend`; leave out parts that are null). On the right, a 96×34 `Svg` polyline of `trendLine` in `#0A84FF`, with a dot on the last point; it shows only with 2+ points. With no weigh-in, it shows "No weigh-ins yet".
  - Buttons: **Log weight** (primary, opens `WeighInSheet`) and **Measure** (neutral, `router.push("/measure")`).
  - Rows: one per site that has entries, via `changeSinceLast`. Sided sites show "36.5 / 36.6" (L / R latest non-pumped) and no change figure (it stays in the history). The change is coloured green for + and amber for −, and a 0 change shows "±0" in grey. A chevron opens `/measurements?site=<key>`. With no session, it shows "Measure every few weeks to see change".
  - The footer shows "Last measured 14 Dec", or in blue "Measure · 4 weeks since last" when `measureDue` (tap → `/measure`).
  - Data is reloaded on focus and on `onMeasureChange`, the way `progress.tsx` loads `body`.
- [ ] **Step 4:** `npx tsc --noEmit`. Then run the app's lint, if `package.json` has one.
- [ ] **Step 5: Commit** — `feat(measure): Log weight from the Progress tab`

---

### Task 13: The measure flow, steps 1–5

**Files:**
- Create: `mobile/app/measure.tsx`
- Create: `mobile/src/components/measure/StepHeader.tsx` (back or ✕, title, "2 / 5", the step bar), `PickStep.tsx`, `PumpStep.tsx`, `WeightStep.tsx`, `SiteStep.tsx`, `SummaryStep.tsx`
- Create: `mobile/src/measure/flow.ts` (pure step state), with a test `mobile/src/measure/__tests__/flow.test.ts`

- [ ] **Step 1: Test `flow.ts` first.** It is a reducer over `{ step: "pick" | "pump" | "weight" | { site: number; pass: 1 | 2 } | "summary"; picked; values; pumped; weighInKg; redo?: SiteKey }`.
  - `next` from pick goes to pump. From pump, when not pumped, it goes to weight; `measureAnyway` sets `pumped` and goes to weight. `next` from weight goes to site 0; from the last site it goes to summary.
  - `back` steps back one, and from site 0 back to weight.
  - `skipSite` writes no value.
  - `setValue(site, side, cm)` writes `cm` on pass 1 and `cm2` on pass 2.
  - `measureAgain` from summary goes to `{ site: 0, pass: 2 }`; `redo(site)` runs only that site on pass 2 and goes back to the summary.
  - `dirty` is true once anything is entered (used for the Discard question).
- [ ] **Step 2:** Run it → FAIL; implement; → PASS.
- [ ] **Step 3: Screens** (spec §3.3, pictures in the thread of 2026-12-14):
  - `PickStep`: `MeasureFigure mode="pick"` (height about 260) next to a checkbox list in `SITE_KEYS` order, with the hint line and a primary "Next · N spots" that is disabled at 0. On Next it calls `setSelectedSites`. Its initial value is `getSelectedSites()`.
  - `PumpStep`: reads the latest finished workout's `finishedAt`, then `pumpStatus`. When it isn't pumped, it shows "Last workout: 2 days ago" (or "No workouts yet") and Next. When pumped, it shows the amber warning box (`bg-[#3a2a0f]`, border `#6b4d14`, title `#F5C542`) with the spec text and two stacked buttons: **Remind me tomorrow 08:00** (primary) → `scheduleMeasureReminder()`, then on `"denied"` `Alert.alert("Notifications are off, so no reminder was set")`, then `router.back()`; and **Measure anyway** (neutral).
  - `WeightStep`: `KgField` prefilled from `loadTodayWeighIn()`, the line "From today 08:12" when it is prefilled, and Skip / Next.
  - `SiteStep`: `MeasureFigure mode="site"` in a 220 px `#1c1c1b` rounded box, a Flex / Relax pill (amber for Flex, grey for Relax), the instruction, and one or two cm fields ("Left", "Right"). Each field shows last time's value in grey at its right end (the latest non-pumped entry). On pass 2 the fields start empty and the grey value is still the last session's, not pass 1's. Skip / Next.
  - `SummaryStep`: the date and "Change since 16 Nov". If pumped, a banner: "Measured within a day of training, so it's left out of change since last." The "Weight −1.2 kg · Waist −2.0 cm" line shows when both changed. Then one row per value: label (with L / R), `measuredCm`, and the change since the last non-pumped session (or "first" in grey). A row whose `readingsApart` is set shows "1.4 cm apart, check the tape spot" and a **Redo** chip. Buttons: **Save** (primary) → `saveSession`, then `router.back()`; and **Measure once more** (neutral), hidden after pass 2.
  - `measure.tsx` holds the reducer. Leaving (the header ✕ or ‹ on the first step, or the Android back gesture via `usePreventRemove` or `beforeRemove`) asks "Discard this measurement?" when `dirty`. Register the route in the root stack like `app/settings.tsx`.
- [ ] **Step 4:** `npx tsc --noEmit`; `npx jest src/measure`.
- [ ] **Step 5: Commit** — `feat(measure): Guide a measurement session step by step`

---

### Task 14: History

**Files:**
- Create: `mobile/app/measurements.tsx`

- [ ] **Step 1:** With no `site` param, the screen shows:
  - a `ScreenHeader` "Measurements"
  - the weight-and-waist line (spec §3.7) when it has both
  - a **Bodyweight** card: count, latest value and weekly change; it opens a list of every weigh-in, newest first, tagged "afternoon" or "from a measurement". A tap on a weigh-in opens `WeighInSheet` in edit mode (add `id` / `initialKg` props, and a Delete button that confirms first).
  - a **Spots** card: one row per site, with the latest value (L / R) and the change
  - **Sessions**: one row per session (date, "pumped" tag, number of spots). A long press or a ⋯ menu deletes it, after "Delete this measurement? Its weigh-in stays."
- [ ] **Step 2:** With `?site=<key>`, the screen lists every entry for that site, newest first: date, then L / R values, with pumped ones tagged "pumped" and greyed (`#8e8e93`).
- [ ] **Step 3:** `npx tsc --noEmit`.
- [ ] **Step 4: Commit** — `feat(measure): Show weigh-in and measurement history`

---

### Task 15: Glossary, roadmap and final checks

**Files:**
- Modify: `GLOSSARY.md` (match its format): **weigh-in**, **measurement session**, **pumped**, **afternoon weigh-in**, **7-day average**, **side gap**
- Modify: `docs/superpowers/specs/2026-12-02-roadmap.md`, row 8 status: "Built, phone test to do", and the "Next" list

- [ ] **Step 1:** Run everything:
  - `cd mobile && npx jest` → all pass
  - `cd mobile && npx tsc --noEmit` → clean
  - `cd api && ./mvnw -q test` → all pass
- [ ] **Step 2: Commit** — `docs(measure): Add measurement terms and roadmap status`
- [ ] **Step 3:** Hand back for the single end review. Then do the phone check on the dev build: figure and tape in each site, Remind me tomorrow (notification at 08:00, tap opens the flow), Discard mid-flow, Measure once more with a Redo, backup and restore with measurements, and a workout starting at the weigh-in. The owner's notes say to check that `impulse.dev` is in front before adb tests, and to copy the dev db together with its `-wal` and `-shm` files.
