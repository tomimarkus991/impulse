# Goal Draft Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers-extended-cc:subagent-driven-development (if subagents available) or superpowers-extended-cc:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Next to next week's copied drafts, at most one extra draft for the training goal's focus pattern furthest
below its weekly range.

**Architecture:** A pure function (`workout/goalDraft.ts`) picks the pattern, routine, day and time from the copied
drafts, next week's events, each routine's sets per pattern and each routine's last event. A db loader supplies the
last two. `useWeekDrafts` appends the result; the banner, card and sheet show why it's there; accepting it stores one
per-week key so it never comes back that week.

**Tech Stack:** Expo / React Native, TypeScript, NativeWind, drizzle (expo-sqlite; better-sqlite3 in db tests),
date-fns, Jest.

Spec: `docs/superpowers/specs/2026-12-28-goal-draft-design.md`.

Commands run from `mobile/`: tests `npx jest <path>`, typecheck `npx tsc --noEmit -p .`. Commits: stage the files, then
commit through the `commit` skill (never a hand-written `git commit -m`). The hints below are the messages:
`type(scope): Capital subject` (3+ words), a short body, last line `Changelog: Feature` (`Chore` for docs). No
Co-authored-by line. Don't push.

---

## File structure

- Create `mobile/src/workout/goalDraft.ts`: `goalDraft`, `goalLine`, `GOAL_DRAFT_KEY`, types `PresetSets`, `LastEvents`.
- Create `mobile/src/workout/__tests__/goalDraft.test.ts`.
- Modify `mobile/src/workout/nextWeekDraft.ts`: `WeekDraft.sourceStart` optional, `WeekDraft.goal` added.
- Create `mobile/src/db/goalDraftData.ts`: `loadGoalDraftData(weekStart)`.
- Create `mobile/src/db/__tests__/goalDraftDataDb.test.ts`.
- Modify `mobile/src/components/calendar/week/NextWeekDrafts.tsx`: hook, actions, banner, card, sheet.
- Modify `mobile/src/components/calendar/week/WeekPage.tsx`: banner props.

---

### Task 1: Pick the goal draft

**Files:**
- Modify: `mobile/src/workout/nextWeekDraft.ts` (the `WeekDraft` type, lines 14-22)
- Create: `mobile/src/workout/goalDraft.ts`
- Test: `mobile/src/workout/__tests__/goalDraft.test.ts`

- [ ] **Step 1: Change the `WeekDraft` type** in `nextWeekDraft.ts`:

```ts
import type { Pattern } from "../db/types";
import type { WeekTarget } from "./progress/patternModes";

export type WeekDraft = {
  /** Stable within its week: the day, the routine and the time ("2026-12-28:3:18:00"); "goal" for the goal draft */
  key: string;
  preset: SelectPreset;
  start: Date;
  end: Date;
  /** The session it was copied from; none for the goal draft */
  sourceStart?: Date;
  /** Only on the goal draft: the focus pattern it's for, next week's sets of it, and its focus range */
  goal?: { pattern: Pattern; sets: number; range: WeekTarget };
};
```

(Merge the `Pattern` import into the existing `../db/types` import.) Run `npx tsc --noEmit -p .`: the one error is in
`NextWeekDrafts.tsx` at the sheet subtitle (`format(draft.sourceStart, …)`). Fix it there for now with
`draft.sourceStart ? \`Draft, copied from ${format(draft.sourceStart, "EEEE d MMM")}\` : ""`; Task 3 replaces it.

- [ ] **Step 2: Write the failing test** `mobile/src/workout/__tests__/goalDraft.test.ts`:

```ts
process.env.TZ = "Europe/Tallinn";

import { describe, expect, it } from "@jest/globals";
import type { Pattern, SelectEvent, SelectPreset } from "../../db/types";
import { GOAL_DRAFT_KEY, goalDraft, goalLine, type LastEvents, type PresetSets } from "../goalDraft";
import { draftWeek, type WeekDraft } from "../nextWeekDraft";
import type { GoalSetting } from "../progress/patternModes";

const local = (y: number, m: number, d: number, h = 0, min = 0) => new Date(y, m - 1, d, h, min);

let nextId = 1;
const event = (start: Date, presetId: number | null, over: Partial<SelectEvent> = {}, hours = 1): SelectEvent => ({
  id: nextId++,
  color: "#000000",
  locked: false,
  start: start.toISOString(),
  end: new Date(start.getTime() + hours * 3600_000).toISOString(),
  title: "x",
  presetId,
  trip: false,
  busy: false,
  ...over,
});
const preset = (id: number, title: string, archived = false) =>
  ({ id, title, archived, color: "#b91c1c" }) as SelectPreset;

const PUSH = preset(1, "Push");
const PULL = preset(2, "Pull");
const BACK = preset(3, "Back");
const CORE = preset(4, "Core");
const LEGS = preset(5, "Legs");
const presets = [PUSH, PULL, BACK, CORE, LEGS];

const sets = (s: Record<number, Partial<Record<Pattern, number>>>): PresetSets =>
  new Map(Object.entries(s).map(([id, p]) => [Number(id), new Map(Object.entries(p)) as Map<Pattern, number>]));
const SETS = sets({
  1: { vertical_push: 6, horizontal_push: 6 },
  2: { vertical_pull: 6, horizontal_pull: 4 },
  3: { vertical_pull: 4 },
  4: { core: 5 },
  5: { legs: 8 },
});

const draft = (p: SelectPreset, start: Date): WeekDraft => ({
  key: `${start.toISOString()}:${p.id}`,
  preset: p,
  start,
  end: new Date(start.getTime() + 3600_000),
  sourceStart: start,
});

// Monday 4 Jan 2027
const weekStart = local(2027, 1, 4);
const PULL_UP: GoalSetting = { goals: ["pull_up"] };
// Push Mon, Pull Wed, Push Fri: 6 vertical pull sets, under the focus range 9–15
const WEEK = [
  draft(PUSH, local(2027, 1, 4, 18)),
  draft(PULL, local(2027, 1, 6, 18)),
  draft(PUSH, local(2027, 1, 8, 18)),
];

const input = (over: Partial<Parameters<typeof goalDraft>[0]> = {}): Parameters<typeof goalDraft>[0] => ({
  weekStart,
  drafts: WEEK,
  target: [],
  lastEvents: new Map(),
  presets,
  presetSets: SETS,
  goal: PULL_UP,
  dropped: new Set(),
  ...over,
});

describe("goalDraft", () => {
  it("adds the routine with the most sets of the short pattern, on a free day away from it", () => {
    // Tue and Thu sit next to Wednesday's Pull; Saturday is the first free day that doesn't
    expect(goalDraft(input())).toEqual({
      key: GOAL_DRAFT_KEY,
      preset: PULL,
      start: local(2027, 1, 9, 18),
      end: local(2027, 1, 9, 19),
      goal: { pattern: "vertical_pull", sets: 6, range: { min: 9, max: 15 } },
    });
  });

  it("counts next week's planned events: none when the pattern reaches its range", () => {
    expect(goalDraft(input({ target: [event(local(2027, 1, 5, 18), BACK.id)] }))).toBeNull();
  });

  it("shows none without copied drafts, on Balanced, once its key is stored, or without a routine for it", () => {
    expect(goalDraft(input({ drafts: [] }))).toBeNull();
    expect(goalDraft(input({ goal: { goals: [] } }))).toBeNull();
    expect(goalDraft(input({ dropped: new Set([GOAL_DRAFT_KEY]) }))).toBeNull();
    expect(goalDraft(input({ presetSets: sets({ 1: { vertical_push: 6 } }) }))).toBeNull();
  });

  it("shows none when every day is taken", () => {
    const full = Array.from({ length: 7 }, (_, i) => draft(PUSH, local(2027, 1, 4 + i, 18)));
    expect(goalDraft(input({ drafts: full }))).toBeNull();
  });

  it("stays at one a week: a stored key gives none even when another pattern is now short", () => {
    expect(goalDraft(input({ goal: { goals: ["front_lever"] }, dropped: new Set([GOAL_DRAFT_KEY]) }))).toBeNull();
  });

  it("picks the pattern furthest below its range", () => {
    // Front lever: straight arm 0 of 5, horizontal pull 4 of 9, core 0 of 6 → core
    const d = goalDraft(input({ goal: { goals: ["front_lever"] } }));
    expect(d?.preset).toBe(CORE);
    expect(d?.goal).toEqual({ pattern: "core", sets: 0, range: { min: 6, max: 12 } });
  });

  it("skips archived and Rest routines", () => {
    const heavy = preset(6, "Weighted pull", true);
    const rest = preset(7, "Rest");
    const d = goalDraft(
      input({
        presets: [...presets, heavy, rest],
        presetSets: new Map([...SETS, ...sets({ 6: { vertical_pull: 10 }, 7: { vertical_pull: 10 } })]),
      })
    );
    expect(d?.preset).toBe(PULL);
  });

  it("falls back to the first free day when every free day sits next to the pattern", () => {
    const pulls = [4, 6, 8, 10].map(d => draft(BACK, local(2027, 1, d, 18)));
    // Back on Mon and Wed: 8 sets, short. Tue and Thu sit next to it → Friday
    const two = [draft(BACK, local(2027, 1, 4, 18)), draft(BACK, local(2027, 1, 6, 18))];
    expect(goalDraft(input({ drafts: two }))?.start).toEqual(local(2027, 1, 8, 18));
    // Back on all four days: 16 sets, not short
    expect(goalDraft(input({ drafts: pulls }))).toBeNull();
    const short = sets({ 2: { vertical_pull: 6 }, 3: { vertical_pull: 1 } });
    // Back Mon, Wed, Fri, Sun (4 sets): Tue, Thu and Sat all sit next to it → Tuesday
    expect(goalDraft(input({ drafts: pulls, presetSets: short }))?.start).toEqual(local(2027, 1, 5, 18));
  });

  it("doesn't count a multi-day event's days as free", () => {
    const holiday = event(local(2027, 1, 4, 9), null, { title: "Holiday" }, 40);
    const d = goalDraft(input({ drafts: [draft(PUSH, local(2027, 1, 7, 18))], target: [holiday] }));
    // Mon and Tue are the holiday's: Wednesday is the first free day
    expect(d?.start).toEqual(local(2027, 1, 6, 18));
  });

  it("uses the routine's last time of day and length", () => {
    const last: LastEvents = new Map([
      [PULL.id, { start: local(2026, 12, 30, 7, 30).toISOString(), end: local(2026, 12, 30, 9).toISOString() }],
    ]);
    const d = goalDraft(input({ lastEvents: last }));
    expect(d?.start).toEqual(local(2027, 1, 9, 7, 30));
    expect(d?.end).toEqual(local(2027, 1, 9, 9));
  });

  it("frees a dropped copied draft's day", () => {
    // Last week: Push Mon, Push Tue, Pull Wed; next week's Pull is dropped
    const source = [
      event(local(2026, 12, 28, 18), PUSH.id),
      event(local(2026, 12, 29, 18), PUSH.id),
      event(local(2026, 12, 30, 18), PULL.id),
    ];
    const drafts = draftWeek({ weekStart, source, target: [], presets, dropped: new Set(["2027-01-06:2:18:00"]) });
    expect(drafts).toHaveLength(2);
    const d = goalDraft(input({ drafts }));
    expect(d?.start).toEqual(local(2027, 1, 6, 18));
    expect(d?.goal?.sets).toBe(0);
  });

  it("follows a custom goal's focus modes", () => {
    const d = goalDraft(input({ goal: { goals: [], custom: true, modes: { legs: "focus" } } }));
    expect(d?.preset).toBe(LEGS);
    expect(d?.goal?.pattern).toBe("legs");
  });
});

describe("goalLine", () => {
  it("names the pattern, the sets and the range", () => {
    expect(goalLine({ pattern: "vertical_pull", sets: 6, range: { min: 9, max: 15 } })).toBe(
      "vertical pull 6 of 9–15 sets"
    );
    expect(goalLine({ pattern: "mobility", sets: 1, range: { min: 5, max: null } })).toBe("mobility 1 of 5+ sets");
  });
});
```

Check the expectations by hand before running:
- Test 1: vertical pull = 6 (Pull Wed); Tue (next to Wed), Thu (next to Wed) skipped; Sat next to Fri (Push) and Sun → Sat.
- Front lever: `modeRange` focus of straight arm 3–6 is 5–9, horizontal pull 6–10 is 9–15, core 4–8 is 6–12. Week
  has horizontal pull 4 (Pull). Gaps 5, 5, 6 → core. Core routine (4) has core 5.
- Fallback: `two` = Back Mon + Wed = 8 vertical pull sets (< 9); free Tue (next to both), Thu (next to Wed), Fri → Fri
  8 Jan. Routine: Pull (6) beats Back (4). `pulls` with default SETS = 16 ≥ 9 → null. With `short` (Back 1 set): 4
  sets; free Tue, Thu, Sat all neighbour a Back day → first free day, Tue 5 Jan; routine Pull (6).
- Holiday: Mon–Tue covered (40 h from Mon 09:00: `eventDays` = floor(40 / 24) + 1 = 2, Mon and Tue); drafts Push Thu; no vertical pull
  sessions → first free day Wed.
- Dropped draft: drafts are Push Mon and Push Tue; vertical pull 0; Wed free, next to Tue (Push) and Thu → Wed.
- Custom: legs normal 8–15 → focus 12–23, week 0 → Legs.

If a hand-check disagrees with the code below, the test is wrong: fix the test, and report it.

- [ ] **Step 3: Run it to see it fail**

Run: `npx jest src/workout/__tests__/goalDraft.test.ts` → FAIL, cannot find module `../goalDraft`.

- [ ] **Step 4: Write `mobile/src/workout/goalDraft.ts`**

```ts
/**
 * Drafts from goals (roadmap 29): next to next week's copied drafts, at most one extra draft for the
 * training goal's focus pattern furthest below its weekly range: the user's routine with the most
 * sets of it, on a free day away from other sessions of it, at the routine's usual time. It never
 * shows alone, and once accepted, moved or dropped its one key keeps it away for the week.
 */
import { addDays, addWeeks, format, set, startOfDay } from "date-fns";
import { PATTERNS, type Pattern, type SelectEvent, type SelectPreset } from "../db/types";
import { eventDays } from "../utils/eventSpan";
import { isRestPreset } from "../utils/presets";
import { PATTERN_LABEL } from "./labels";
import type { WeekDraft } from "./nextWeekDraft";
import { resolveEventPreset } from "./planWorkout";
import { modeRange, modesOf, WEEK_TARGET, type GoalSetting, type WeekTarget } from "./progress/patternModes";

/** Each routine's working sets per pattern, warm-up left out */
export type PresetSets = Map<number, Map<Pattern, number>>;
/** Each routine's latest event before the week, for its usual time of day and length */
export type LastEvents = Map<number, { start: string; end: string }>;

/** One key a week, whatever pattern it was for */
export const GOAL_DRAFT_KEY = "goal";

const DEFAULT_HOUR = 18;
const HOUR = 3600_000;

const dayKey = (d: Date) => format(d, "yyyy-MM-dd");

/** "vertical pull 6 of 9–15 sets" */
export const goalLine = ({ pattern, sets, range }: NonNullable<WeekDraft["goal"]>) =>
  `${PATTERN_LABEL[pattern].toLowerCase()} ${sets} of ${range.min}${range.max == null ? "+" : `–${range.max}`} sets`;

export const goalDraft = ({
  weekStart,
  drafts,
  target,
  lastEvents,
  presets,
  presetSets,
  goal,
  dropped,
}: {
  weekStart: Date;
  /** The copied drafts */
  drafts: WeekDraft[];
  /** Next week's events, as loadDraftWeeks gives them */
  target: SelectEvent[];
  lastEvents: LastEvents;
  presets: SelectPreset[];
  presetSets: PresetSets;
  goal: GoalSetting;
  dropped: Set<string>;
}): WeekDraft | null => {
  if (!drafts.length || dropped.has(GOAL_DRAFT_KEY)) return null;
  const modes = modesOf(goal);
  const focus = PATTERNS.filter(p => modes[p] === "focus");
  if (!focus.length) return null;

  const from = startOfDay(weekStart);
  const to = addWeeks(from, 1);
  const setsOf = (presetId: number, p: Pattern) => presetSets.get(presetId)?.get(p) ?? 0;
  // The week's sessions: the copied drafts and the routine events starting in the week
  const sessions = [
    ...drafts.map(d => ({ presetId: d.preset.id, day: dayKey(d.start) })),
    ...target.flatMap(e => {
      const start = new Date(e.start);
      if (e.trip || e.busy || start < from || start >= to) return [];
      const p = resolveEventPreset(e, presets);
      return p ? [{ presetId: p.id, day: dayKey(start) }] : [];
    }),
  ];

  let short: { pattern: Pattern; sets: number; range: WeekTarget; gap: number } | null = null;
  for (const pattern of focus) {
    const t = WEEK_TARGET[pattern];
    if (!t) continue;
    const range = modeRange(t, "focus");
    const sets = sessions.reduce((n, s) => n + setsOf(s.presetId, pattern), 0);
    const gap = range.min - sets;
    if (gap > 0 && (!short || gap > short.gap)) short = { pattern, sets, range, gap };
  }
  if (!short) return null;
  const { pattern } = short;

  const routine = presets
    .filter(p => !p.archived && !isRestPreset(p) && setsOf(p.id, pattern) > 0)
    .sort((a, b) => setsOf(b.id, pattern) - setsOf(a.id, pattern) || a.id - b.id)[0];
  if (!routine) return null;

  // Every day a draft or an event covers, multi-day events on each of their days
  const taken = new Set([
    ...drafts.map(d => dayKey(d.start)),
    ...target.flatMap(e =>
      Array.from({ length: eventDays(e) }, (_, i) => dayKey(addDays(new Date(e.start), i)))
    ),
  ]);
  const free = Array.from({ length: 7 }, (_, i) => addDays(from, i)).filter(d => !taken.has(dayKey(d)));
  if (!free.length) return null;
  const trains = new Set(sessions.filter(s => setsOf(s.presetId, pattern) > 0).map(s => s.day));
  const day =
    free.find(d => !trains.has(dayKey(addDays(d, -1))) && !trains.has(dayKey(addDays(d, 1)))) ?? free[0];

  const last = lastEvents.get(routine.id);
  const lastStart = last ? new Date(last.start) : null;
  const start = set(day, {
    hours: lastStart ? lastStart.getHours() : DEFAULT_HOUR,
    minutes: lastStart ? lastStart.getMinutes() : 0,
    seconds: 0,
    milliseconds: 0,
  });
  const length = last ? Date.parse(last.end) - Date.parse(last.start) : HOUR;
  return {
    key: GOAL_DRAFT_KEY,
    preset: routine,
    start,
    end: new Date(start.getTime() + (length > 0 ? length : HOUR)),
    goal: { pattern, sets: short.sets, range: short.range },
  };
};
```

Note: `sessions` only holds days inside the week, so Monday's "day before" and Sunday's "day after" never match
(the spec's "only days of next week count as neighbours").

- [ ] **Step 5: Run it to see it pass**

Run: `npx jest src/workout/__tests__/goalDraft.test.ts src/workout/__tests__/nextWeekDraft.test.ts` → PASS;
`npx tsc --noEmit -p .` → no output.

- [ ] **Step 6: Commit**

```bash
git add mobile/src/workout/goalDraft.ts mobile/src/workout/__tests__/goalDraft.test.ts mobile/src/workout/nextWeekDraft.ts mobile/src/components/calendar/week/NextWeekDrafts.tsx
```

Then the `commit` skill. Hint: `feat(calendar): Pick a draft for the training goal`.

---

### Task 2: Load routine sets and last events

**Files:**
- Create: `mobile/src/db/goalDraftData.ts`
- Test: `mobile/src/db/__tests__/goalDraftDataDb.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it, jest } from "@jest/globals";
import { db } from "../../../app/_layout";
import { eventsTable, exercisesTable, presetsTable, templateItemsTable } from "../schema";
import { loadGoalDraftData } from "../goalDraftData";

// The app's database, swapped for an in-memory one with every migration run
jest.mock("../../../app/_layout", () => ({ db: require("../testing/memoryDb").memoryDb() }));

const weekStart = new Date("2027-01-04T00:00:00Z");

const event = (presetId: number | null, start: string, end: string, over = {}) =>
  db
    .insert(eventsTable)
    .values({ title: "x", color: "#0f0", presetId, start, end, locked: false, ...over })
    .run();

describe("loadGoalDraftData", () => {
  it("sums each routine's working sets per pattern and finds its latest earlier event", async () => {
    db.insert(exercisesTable)
      .values([
        { id: "gd-pull", name: "GD pull-up", kind: "reps", pattern: "vertical_pull" },
        { id: "gd-chin", name: "GD chin-up", kind: "reps", pattern: "vertical_pull" },
        { id: "gd-hang", name: "GD hang", kind: "time", pattern: "straight_arm" },
      ])
      .run();
    db.insert(presetsTable).values({ id: 40, title: "Pull", color: "#00f" }).run();
    db.insert(templateItemsTable)
      .values([
        { id: "gd1", presetId: 40, exerciseId: "gd-pull", position: 0, sets: 4 },
        { id: "gd2", presetId: 40, exerciseId: "gd-chin", position: 1, sets: 3, section: "accessory" },
        { id: "gd3", presetId: 40, exerciseId: "gd-hang", position: 2, sets: 2, section: "warmup" },
      ])
      .run();
    event(40, "2026-12-20T16:00:00.000Z", "2026-12-20T17:00:00.000Z");
    event(40, "2026-12-30T05:30:00.000Z", "2026-12-30T07:00:00.000Z");
    // A trip, a busy day and an event from the week itself don't count
    event(40, "2027-01-01T10:00:00.000Z", "2027-01-01T11:00:00.000Z", { trip: true });
    event(40, "2027-01-02T10:00:00.000Z", "2027-01-02T11:00:00.000Z", { busy: true });
    event(40, "2027-01-05T16:00:00.000Z", "2027-01-05T17:00:00.000Z");

    const { presetSets, lastEvents } = await loadGoalDraftData(weekStart);
    expect(presetSets.get(40)).toEqual(new Map([["vertical_pull", 7]]));
    expect(lastEvents.get(40)).toEqual({
      start: "2026-12-30T05:30:00.000Z",
      end: "2026-12-30T07:00:00.000Z",
    });
  });
});
```

If an exercise insert fails on a missing column, add the column's value from `mobile/src/db/schema.ts:45-60`; if the
migrations already seed ids `gd-…` (they don't, unverified), rename them.

- [ ] **Step 2: Run it to see it fail**

Run: `npx jest src/db/__tests__/goalDraftDataDb.test.ts` → FAIL, cannot find module `../goalDraftData`.

- [ ] **Step 3: Write `mobile/src/db/goalDraftData.ts`**

```ts
import { and, asc, eq, isNotNull, lt, ne } from "drizzle-orm";
import { db } from "../../app/_layout";
import type { LastEvents, PresetSets } from "../workout/goalDraft";
import { eventsTable, exercisesTable, templateItemsTable } from "./schema";
import type { Pattern } from "./types";

/**
 * What the goal draft needs beyond the drafts themselves: each routine's working sets per pattern
 * (warm-up rows left out, as loadPlannedSessions does) and its latest event before `weekStart`, not
 * a trip or busy one, for its usual time. Events tied to a routine only by title aren't found.
 */
export const loadGoalDraftData = async (weekStart: Date) => {
  const items = await db
    .select({
      presetId: templateItemsTable.presetId,
      sets: templateItemsTable.sets,
      pattern: exercisesTable.pattern,
    })
    .from(templateItemsTable)
    .innerJoin(exercisesTable, eq(exercisesTable.id, templateItemsTable.exerciseId))
    .where(ne(templateItemsTable.section, "warmup"));
  const presetSets: PresetSets = new Map();
  for (const i of items) {
    const byPattern = presetSets.get(i.presetId) ?? new Map<Pattern, number>();
    const p = i.pattern as Pattern;
    byPattern.set(p, (byPattern.get(p) ?? 0) + i.sets);
    presetSets.set(i.presetId, byPattern);
  }

  const events = await db
    .select({
      presetId: eventsTable.presetId,
      start: eventsTable.start,
      end: eventsTable.end,
      trip: eventsTable.trip,
      busy: eventsTable.busy,
    })
    .from(eventsTable)
    .where(and(isNotNull(eventsTable.presetId), lt(eventsTable.start, weekStart.toISOString())))
    .orderBy(asc(eventsTable.start));
  const lastEvents: LastEvents = new Map();
  // Oldest first, so each routine ends on its latest
  for (const e of events) {
    if (e.trip || e.busy || e.presetId == null) continue;
    lastEvents.set(e.presetId, { start: e.start, end: e.end });
  }
  return { presetSets, lastEvents };
};
```

- [ ] **Step 4: Run it to see it pass**

Run: `npx jest src/db/__tests__/goalDraftDataDb.test.ts` → PASS; `npx tsc --noEmit -p .` → no output.

- [ ] **Step 5: Commit**

```bash
git add mobile/src/db/goalDraftData.ts mobile/src/db/__tests__/goalDraftDataDb.test.ts
```

Then the `commit` skill. Hint: `feat(calendar): Load routine sets for the goal draft`.

---

### Task 3: Show the goal draft

**Files:**
- Modify: `mobile/src/components/calendar/week/NextWeekDrafts.tsx`
- Modify: `mobile/src/components/calendar/week/WeekPage.tsx` (the `DraftBanner` at about line 142)

- [ ] **Step 1: Imports in `NextWeekDrafts.tsx`.** Add:

```ts
import { loadGoalDraftData } from "../../../db/goalDraftData";
import { useTrainingGoal } from "../../../settings/trainingGoal";
import { GOAL_DRAFT_KEY, goalDraft, goalLine } from "../../../workout/goalDraft";
import { goalLabel } from "../../../workout/progress/patternModes";
```

- [ ] **Step 2: `useWeekDrafts`.** Read the goal and append the goal draft. Replace the `load` callback and the return:

```ts
  const goal = useTrainingGoal();

  const load = useCallback(async () => {
    const state = loadWeekDraftState(week);
    if (!enabled) return { dismissed: state.dismissed, drafts: [] };
    const { source, target } = await loadDraftWeeks(weekStart);
    const drafts = draftWeek({ weekStart, source, target, presets, dropped: state.dropped });
    // Next to the copies: at most one more, for the training goal (roadmap 29)
    const { presetSets, lastEvents } = await loadGoalDraftData(weekStart);
    const extra = goalDraft({
      weekStart,
      drafts,
      target,
      lastEvents,
      presets,
      presetSets,
      goal,
      dropped: state.dropped,
    });
    return { dismissed: state.dismissed, drafts: extra ? [...drafts, extra] : drafts };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, week, presets, goal]);
```

and

```ts
  return {
    drafts: dismissed ? [] : drafts,
    week,
    goalName: goalLabel(goal),
    reload,
    dismiss: () => setDismissed(true),
  };
```

- [ ] **Step 3: `useDraftActions`.** A planned goal draft stores its key, so a still-short week doesn't bring up a
second one. Destructure `goalName` from `useWeekDrafts(weekStart)`, then:

```ts
  const acceptAll = async () => {
    if (drafts.some(d => d.goal)) dropWeekDraft(week, GOAL_DRAFT_KEY);
    await planDrafts(drafts);
    reloadEvents();
  };
```

and in `accept`, replace the moved-draft line with:

```ts
    // A moved draft leaves its own day free: it isn't offered there again. A goal draft, once
    // planned however, doesn't come back this week
    if (change?.day || draft.goal) dropWeekDraft(week, draft.key);
```

Return `goalName` too: `return { drafts, goalName, open, setOpen, acceptAll, dismissAll, accept, drop };`.

- [ ] **Step 4: `DraftBanner`.** Add a `goalName: string | null` prop and word the clause:

```tsx
export const DraftBanner = ({
  count,
  goalName,
  onAcceptAll,
  onDismiss,
}: {
  count: number;
  /** Set when a goal draft is in the list */
  goalName: string | null;
  onAcceptAll: () => void;
  onDismiss: () => void;
}) => (
```

and the second line:

```tsx
    <P className="text-[13px] text-[#9fb3cc]">
      {`${count} ${count === 1 ? "session" : "sessions"} on the same days${
        goalName ? `, plus 1 for your goal (${goalName})` : ""
      }. Tap one to move or drop it.`}
    </P>
```

(Keep the existing prop types for `count`, `onAcceptAll`, `onDismiss` as they are in the file.)

- [ ] **Step 5: `DraftCard`.** Wrap the Pressable so a goal draft gets its line under it:

```tsx
export const DraftCard = ({ draft, onPress }: { draft: WeekDraft; onPress: () => void }) => (
  <View className="gap-1">
    <Pressable
      …unchanged…
    </Pressable>
    {draft.goal && (
      <P className="pl-1 text-[12px] text-[#f5c26b]">{`★ For your goal: ${goalLine(draft.goal)}`}</P>
    )}
  </View>
);
```

- [ ] **Step 6: The sheet's subtitle** (replace Task 1's stopgap):

```tsx
          <P className="text-[14px] text-[#a1a1a6]">
            {draft.goal
              ? `Draft for your goal: ${goalLine(draft.goal)}`
              : draft.sourceStart
                ? `Draft, copied from ${format(draft.sourceStart, "EEEE d MMM")}`
                : ""}
          </P>
```

- [ ] **Step 7: `WeekPage.tsx`.** The banner counts copies only and names the goal when a goal draft is there:

```tsx
          <DraftBanner
            count={drafts.drafts.filter(d => !d.goal).length}
            goalName={drafts.drafts.some(d => d.goal) ? drafts.goalName : null}
            onAcceptAll={drafts.acceptAll}
            onDismiss={drafts.dismissAll}
          />
```

- [ ] **Step 8: Check**

Run: `npx tsc --noEmit -p .` → no output; `npx jest src/components src/workout src/db src/settings` → PASS.

- [ ] **Step 9: Commit**

```bash
git add mobile/src/components/calendar/week/NextWeekDrafts.tsx mobile/src/components/calendar/week/WeekPage.tsx
```

Then the `commit` skill. Hint: `feat(calendar): Show a draft for the training goal`.

---

### Task 4: Full check, emulator and roadmap

- [ ] **Step 1:** `npx tsc --noEmit -p .` → no output; `npx jest` → all suites pass.
- [ ] **Step 2:** Emulator, with the `run-impulse` skill and a Metro from this checkout on a free port (start it with
  `--clear`: a stale cache served another worktree's code before). Drafts only show Friday to Sunday; the emulator's
  date is Monday 28 Dec, so ask the user before changing the emulator's date or data. Check: with a goal set and a gap,
  the goal draft shows with its line and the banner clause; Drop hides it after a reload; Accept plans it and no second
  goal draft appears; Balanced removes it.
- [ ] **Step 3:** `ROADMAP.md` row 29: move "drafts from goals" from Next to Built ("…, and one extra draft for the
  training goal's furthest-behind focus pattern"); with nothing left, change the row's status to say it's built.
  Commit through the `commit` skill. Hint: `docs(roadmap): Mark drafts from goals built`, `Changelog: Chore`.
