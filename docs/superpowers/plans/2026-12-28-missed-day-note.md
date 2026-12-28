# Missed-day Note Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers-extended-cc:subagent-driven-development (if subagents available) or superpowers-extended-cc:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Under the latest missed session of the current week, the calendar's week view shows a dismissible note:
leave it skipped, don't cram it into the rest of the week.

**Architecture:** A pure function picks the one event that gets the note (`workout/missedNote.ts`), with the parse and
push helpers for the dismissed list. A small kv-store module keeps the dismissed event ids. `WeekPage` works the note
out per render and renders a new `MissedDayNote` card in that event's day column.

**Tech Stack:** Expo / React Native, TypeScript, NativeWind, date-fns, `expo-sqlite/kv-store`, Jest.

Spec: `docs/superpowers/specs/2026-12-28-missed-day-note-design.md`.

Commands run from `mobile/`: tests `npx jest <path>`, typecheck `npx tsc --noEmit -p .`. Commits: stage the files,
then make the commit through the `/commit` skill (never a hand-written `git commit -m`). The messages in the steps are
hints: `type(scope): Capital subject` (3+ words), a short body, last line `Changelog: Feature` (or `Chore` for docs). No
Co-authored-by line. Don't push.

---

## File structure

- Create `mobile/src/workout/missedNote.ts`: `missedNoteEvent`, `parseDismissedMissedNotes`,
  `pushDismissedMissedNote`, `MISSED_NOTE_KEEP`. Pure, no React.
- Create `mobile/src/workout/__tests__/missedNote.test.ts`.
- Create `mobile/src/settings/missedNote.ts`: `loadDismissedMissedNotes`, `dismissMissedNote`.
- Create `mobile/src/settings/__tests__/missedNote.test.ts`.
- Create `mobile/src/components/calendar/week/MissedDayNote.tsx`: the card.
- Modify `mobile/src/components/calendar/week/WeekPage.tsx`: work out the note and render it.

---

### Task 1: Which session gets the note

**Files:**
- Create: `mobile/src/workout/missedNote.ts`
- Test: `mobile/src/workout/__tests__/missedNote.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
process.env.TZ = "Europe/Tallinn";

import { describe, expect, it } from "@jest/globals";
import type { SelectEvent, SelectPreset } from "../../db/types";
import {
  MISSED_NOTE_KEEP,
  missedNoteEvent,
  parseDismissedMissedNotes,
  pushDismissedMissedNote,
  type MissedNoteCtx,
} from "../missedNote";

const local = (y: number, m: number, d: number, h = 0) => new Date(y, m - 1, d, h);

let nextId = 1;
const event = (start: Date, presetId: number | null, over: Partial<SelectEvent> = {}, hours = 1): SelectEvent => ({
  id: nextId++,
  color: "#000000",
  locked: false,
  start: start.toISOString(),
  end: new Date(start.getTime() + hours * 3600_000).toISOString(),
  title: "Legs",
  presetId,
  trip: false,
  busy: false,
  ...over,
});
const preset = (id: number, title: string) => ({ id, title, archived: false, color: "#b91c1c" }) as SelectPreset;
const presets = [preset(1, "Legs"), preset(2, "Pull"), preset(3, "Rest")];

// 2026-12-28 is a Monday; now is Wednesday noon
const now = local(2026, 12, 30, 12);
const ctx = (over: Partial<MissedNoteCtx> = {}, statuses: Record<number, string> = {}): MissedNoteCtx => ({
  weekStart: local(2026, 12, 28),
  presets,
  statusOf: id => statuses[id],
  now,
  dismissed: new Set(),
  pausedDays: new Set(),
  ...over,
});

describe("missedNoteEvent", () => {
  it("picks a past routine with nothing logged", () => {
    const tue = event(local(2026, 12, 29, 18), 1);
    expect(missedNoteEvent([tue], ctx())?.id).toBe(tue.id);
  });

  it("picks one marked Didn't train", () => {
    const mon = event(local(2026, 12, 28, 18), 1);
    expect(missedNoteEvent([mon], ctx({}, { [mon.id]: "cancelled" }))?.id).toBe(mon.id);
  });

  it("skips today's unstarted, active and finished sessions", () => {
    const today = event(local(2026, 12, 30, 18), 1);
    const active = event(local(2026, 12, 29, 9), 1);
    const done = event(local(2026, 12, 29, 18), 1);
    expect(missedNoteEvent([today, active, done], ctx({}, { [active.id]: "active", [done.id]: "finished" }))).toBeNull();
  });

  it("skips sick, injured and didnt_rest", () => {
    const a = event(local(2026, 12, 28, 18), 1);
    const b = event(local(2026, 12, 29, 9), 1);
    const c = event(local(2026, 12, 29, 18), 1);
    expect(
      missedNoteEvent([a, b, c], ctx({}, { [a.id]: "sick", [b.id]: "injured", [c.id]: "didnt_rest" }))
    ).toBeNull();
  });

  it("skips rest routines, non-routines, multi-day events and paused days", () => {
    const rest = event(local(2026, 12, 28, 18), 3, { title: "Rest" });
    const plain = event(local(2026, 12, 28, 19), null, { title: "Dentist" });
    const long = event(local(2026, 12, 28, 9), 2, { title: "Pull" }, 30);
    const trip = event(local(2026, 12, 29, 18), 1);
    expect(missedNoteEvent([rest, plain, long, trip], ctx({ pausedDays: new Set(["2026-12-29"]) }))).toBeNull();
  });

  it("doesn't let a Didn't train marked ahead take the note from an earlier miss", () => {
    const tue = event(local(2026, 12, 29, 18), 1);
    const fri = event(local(2027, 1, 1, 18), 1);
    expect(missedNoteEvent([tue, fri], ctx({}, { [fri.id]: "cancelled" }))?.id).toBe(tue.id);
  });

  it("shows nothing outside the current week", () => {
    const tue = event(local(2026, 12, 22, 18), 1);
    expect(missedNoteEvent([tue], ctx({ weekStart: local(2026, 12, 21) }))).toBeNull();
    // Next week's page, looked at with this week's miss in hand: still nothing
    const thisWeek = event(local(2026, 12, 29, 18), 1);
    expect(missedNoteEvent([thisWeek], ctx({ weekStart: local(2027, 1, 4) }))).toBeNull();
  });

  it("picks the later of two misses, and the earlier once that one is dismissed", () => {
    const mon = event(local(2026, 12, 28, 18), 1);
    const tue = event(local(2026, 12, 29, 18), 1);
    expect(missedNoteEvent([mon, tue, tue], ctx())?.id).toBe(tue.id);
    expect(missedNoteEvent([mon, tue], ctx({ dismissed: new Set([tue.id]) }))?.id).toBe(mon.id);
  });
});

describe("dismissed list", () => {
  it("keeps only numbers and reads bad JSON as empty", () => {
    expect(parseDismissedMissedNotes('[1,"x",2,null]')).toEqual([1, 2]);
    expect(parseDismissedMissedNotes("{")).toEqual([]);
    expect(parseDismissedMissedNotes(null)).toEqual([]);
  });

  it("moves a re-dismissed id to the end and keeps the newest", () => {
    expect(pushDismissedMissedNote([1, 2, 3], 1)).toEqual([2, 3, 1]);
    const many = Array.from({ length: MISSED_NOTE_KEEP }, (_, i) => i);
    expect(pushDismissedMissedNote(many, 99)).toEqual([...many.slice(1), 99]);
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `npx jest src/workout/__tests__/missedNote.test.ts`
Expected: FAIL, cannot find module `../missedNote`.

- [ ] **Step 3: Write the implementation**

```ts
/**
 * The missed-day note (roadmap 29): under the latest missed session of the current week, "leave it
 * skipped, don't cram it into the rest of the week". Sick, injured and paused (trip or busy) days get
 * none: the user already knows why. A "Didn't train" marked ahead of time doesn't count until its day.
 */
import { format, isSameDay, startOfDay } from "date-fns";
import type { SelectEvent, SelectPreset } from "../db/types";
import { eventDays } from "../utils/eventSpan";
import { isRestPreset } from "../utils/presets";
import { weekStartOf } from "../utils/week";
import { endedBeforeToday } from "./eventOutcome";
import { resolveEventPreset } from "./planWorkout";

export type MissedNoteCtx = {
  /** The page's Monday */
  weekStart: Date;
  presets: SelectPreset[];
  statusOf: (eventId: number) => string | undefined;
  now: Date;
  /** Event ids whose note was closed with ✕ */
  dismissed: Set<number>;
  /** yyyy-MM-dd days on a trip or busy (workout/trip pausedDays) */
  pausedDays: Set<string>;
};

const missedForNote = (e: SelectEvent, ctx: MissedNoteCtx) => {
  const preset = resolveEventPreset(e, ctx.presets);
  if (!preset || isRestPreset(preset) || eventDays(e) !== 1) return false;
  if (ctx.pausedDays.has(format(new Date(e.start), "yyyy-MM-dd"))) return false;
  const status = ctx.statusOf(e.id);
  if (status === undefined) return endedBeforeToday(e, true, ctx.now);
  return status === "cancelled" && startOfDay(new Date(e.start)) <= startOfDay(ctx.now);
};

/** The event that gets the note, or null. `weekEvents` may repeat an event; the latest start wins. */
export const missedNoteEvent = (weekEvents: SelectEvent[], ctx: MissedNoteCtx): SelectEvent | null => {
  if (!isSameDay(ctx.weekStart, weekStartOf(ctx.now))) return null;
  let latest: SelectEvent | null = null;
  for (const e of weekEvents) {
    if (ctx.dismissed.has(e.id) || !missedForNote(e, ctx)) continue;
    if (!latest || Date.parse(e.start) > Date.parse(latest.start)) latest = e;
  }
  return latest;
};

/** How many dismissed notes are remembered: the most recently closed */
export const MISSED_NOTE_KEEP = 20;

export const parseDismissedMissedNotes = (raw: string | null): number[] => {
  try {
    const list: unknown = JSON.parse(raw ?? "[]");
    return Array.isArray(list) ? list.filter((id): id is number => typeof id === "number") : [];
  } catch {
    return [];
  }
};

export const pushDismissedMissedNote = (list: number[], eventId: number) =>
  [...list.filter(id => id !== eventId), eventId].slice(-MISSED_NOTE_KEEP);
```

- [ ] **Step 4: Run it to see it pass**

Run: `npx jest src/workout/__tests__/missedNote.test.ts` → PASS. Then `npx tsc --noEmit -p .` → no output.

- [ ] **Step 5: Commit**

```bash
git add mobile/src/workout/missedNote.ts mobile/src/workout/__tests__/missedNote.test.ts
```

Then `/commit`. Hint: `feat(calendar): Pick the session for the missed-day note`.

---

### Task 2: Remember dismissed notes

**Files:**
- Create: `mobile/src/settings/missedNote.ts`
- Test: `mobile/src/settings/__tests__/missedNote.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { beforeEach, describe, expect, it, jest } from "@jest/globals";

jest.mock("expo-sqlite/kv-store", () => require("../../test/kvStoreMock"));

import { Storage } from "../../test/kvStoreMock";
import { dismissMissedNote, loadDismissedMissedNotes } from "../missedNote";

describe("missedNote settings", () => {
  beforeEach(() => {
    Storage.clearSync();
  });

  it("remembers a dismissed note", () => {
    expect(loadDismissedMissedNotes()).toEqual(new Set());
    dismissMissedNote(7);
    dismissMissedNote(9);
    expect(loadDismissedMissedNotes()).toEqual(new Set([7, 9]));
  });

  it("reads a broken value as nothing dismissed", () => {
    Storage.setItemSync("calendar.missedNoteDismissed", "{");
    expect(loadDismissedMissedNotes()).toEqual(new Set());
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `npx jest src/settings/__tests__/missedNote.test.ts` → FAIL, cannot find module `../missedNote`.

- [ ] **Step 3: Write the implementation**

```ts
import { Storage } from "expo-sqlite/kv-store";
import { parseDismissedMissedNotes, pushDismissedMissedNote } from "../workout/missedNote";

const KEY = "calendar.missedNoteDismissed";

const read = () => {
  try {
    return parseDismissedMissedNotes(Storage.getItemSync(KEY));
  } catch {
    return [];
  }
};

/** Event ids whose missed-day note was closed with ✕, on this phone. */
export const loadDismissedMissedNotes = () => new Set(read());

export const dismissMissedNote = (eventId: number) => {
  try {
    Storage.setItemSync(KEY, JSON.stringify(pushDismissedMissedNote(read(), eventId)));
  } catch {
    // Not saved: the note shows again on the next visit
  }
};
```

- [ ] **Step 4: Run it to see it pass**

Run: `npx jest src/settings/__tests__/missedNote.test.ts` → PASS; `npx tsc --noEmit -p .` → no output.

- [ ] **Step 5: Commit**

```bash
git add mobile/src/settings/missedNote.ts mobile/src/settings/__tests__/missedNote.test.ts
```

Then `/commit`. Hint: `feat(calendar): Remember dismissed missed-day notes`.

---

### Task 3: The note in the week view

**Files:**
- Create: `mobile/src/components/calendar/week/MissedDayNote.tsx`
- Modify: `mobile/src/components/calendar/week/WeekPage.tsx`

- [ ] **Step 1: Create `MissedDayNote.tsx`**

```tsx
import React from "react";
import { Pressable, View } from "react-native";
import { P } from "../../P";

/**
 * Under the latest missed session of this week (workout/missedNote): leave it skipped. The card takes
 * the touch so a tap on it doesn't open the day row's "Add event".
 */
export const MissedDayNote = ({ title, onDismiss }: { title: string; onDismiss: () => void }) => (
  <View className="px-3 py-2.5 rounded-[14px] bg-[#2c2c2b]" onStartShouldSetResponder={() => true}>
    <View className="flex-row items-start gap-2">
      <P className="flex-1 text-[14px] text-[#E5E5E7]" fontFamily="Rubik-Medium" numberOfLines={2}>
        {`Missed ${title}? Leave it skipped`}
      </P>
      <Pressable accessibilityRole="button" accessibilityLabel="Hide note" hitSlop={12} onPress={onDismiss}>
        <P className="text-[14px] text-[#8e8e93]">✕</P>
      </Pressable>
    </View>
    <P className="mt-1 text-[13px] text-[#a1a1a6]">
      One missed session costs next to nothing: strength and muscle hold for about 3 weeks. Don't squeeze it into
      the rest of the week.
    </P>
  </View>
);
```

- [ ] **Step 2: Wire it into `WeekPage.tsx`**

Imports — change the React import to `import React, { useEffect, useMemo, useRef, useState } from "react";` and add:

```ts
import { dismissMissedNote, loadDismissedMissedNotes } from "../../../settings/missedNote";
import { weekStartOf } from "../../../utils/week";
import { missedNoteEvent } from "../../../workout/missedNote";
import { pausedDays } from "../../../workout/trip";
import { MissedDayNote } from "./MissedDayNote";
```

(`weekDays` is already imported from `../../../utils/week`: add `weekStartOf` to that import instead of a second
line.)

Change `const { events: byStart } = useEvent();` to `const { events: byStart, presets, workoutStatus } = useEvent();`.

After the `suggestions` line, add:

```ts
    // Under the latest missed session of this week: leave it skipped (roadmap 29)
    const now = new Date();
    const current = isSameDay(days[0], weekStartOf(now));
    const [dismissed, setDismissed] = useState<Set<number>>(() =>
      current ? loadDismissedMissedNotes() : new Set()
    );
    // A multi-day event repeats on each of its days: keep it once
    const weekEvents = [
      ...new Map(days.flatMap(d => events.get(format(d, "dd-MM-yyyy")) ?? []).map(e => [e.id, e])).values(),
    ];
    const missedNote = missedNoteEvent(weekEvents, {
      weekStart: days[0],
      presets,
      statusOf: id => workoutStatus.get(id),
      now,
      dismissed,
      pausedDays: pausedDays(weekEvents),
    });
    const hideMissedNote = (eventId: number) => {
      dismissMissedNote(eventId);
      setDismissed(s => new Set([...s, eventId]));
    };
```

In the day column, right after the event cards' ternary (the `eventsForDay.length ? (…) : …` block) and before
`{isTravelDay(eventsForDay) && <TravelDayHint … />}`, add:

```tsx
                {missedNote && eventsForDay.some(e => e.id === missedNote.id) && (
                  <MissedDayNote title={missedNote.title} onDismiss={() => hideMissedNote(missedNote.id)} />
                )}
```

Check `useEvent()`'s `presets` and `workoutStatus` types (`hooks/EventContext.tsx`): `workoutStatus` is a
`Map<number, string>` keyed by event id, as `WeekEventCard.tsx:57` reads it. If its value type differs, adapt
`statusOf`.

- [ ] **Step 3: Check**

Run: `npx tsc --noEmit -p .` → no output; `npx jest src/components src/workout src/settings` → PASS.

- [ ] **Step 4: Commit**

```bash
git add mobile/src/components/calendar/week/MissedDayNote.tsx mobile/src/components/calendar/week/WeekPage.tsx
```

Then `/commit`. Hint: `feat(calendar): Show the missed-day note in the week view`.

---

### Task 4: Full check, emulator and roadmap

- [ ] **Step 1:** `npx tsc --noEmit -p .` → no output; `npx jest` → all suites pass.
- [ ] **Step 2:** Run the app with the `run-impulse` skill, Metro from this checkout on a free port.
- [ ] **Step 3:** On the emulator, week view of this week:
  - A past routine this week with nothing logged shows the note under it, titled with its name; only the latest such
    session has one.
  - Tapping the note's body opens nothing. ✕ hides it; after a reload it stays hidden, and an earlier missed session
    (if any) gets the note.
  - Last week shows no note. Don't log, change or add workouts in the emulator's data; if a test needs a missed
    session, ask first.
- [ ] **Step 4:** `ROADMAP.md` row 29: move "a note when a planned day is missed …" from Next to Built ("and a note
  under a missed session: leave it skipped"). Commit through `/commit`. Hint: `docs(roadmap): Mark the missed-day note built`, `Changelog: Chore`.
