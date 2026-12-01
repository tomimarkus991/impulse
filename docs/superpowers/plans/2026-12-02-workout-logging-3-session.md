# Workout Logging 3/3: Live Session — Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers-extended-cc:subagent-driven-development (if subagents available) or superpowers-extended-cc:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Start a workout from a calendar event or a template, log every set live with last-time ghost values, rest automatically with a notification, resume after interruptions, and finish with a summary and a template-update checklist.

**Architecture:** The decisions live in pure modules under `src/workout/` with Jest tests: ghost values, set text, rest rules, resume banner, template diff, planning from a template, and event → preset resolution. Session reads and writes go through one data module, `src/db/workoutSession.ts`, which writes every change to SQLite at once. The rest timer is a kv-stored `endsAt` plus a scheduled local notification. A small hook turns it into a ticking countdown. The session screen is `app/workout/[id].tsx` and serves both active and finished sessions.

**Tech Stack:** Expo SDK 57, expo-router, expo-notifications, expo-sqlite kv-store, drizzle, NativeWind, Jest.

**Spec:** `docs/superpowers/specs/2026-12-02-workout-logging-design.md` §4, plus §3 "Start now" and §2 "Add your bands".
**Requires:** plans 1 and 2.

---

## Conventions for every task

The same conventions as plans 1–2 apply: run from `mobile/`, test with `npx jest <path> --watchAll=false`, keep `npx tsc --noEmit` clean, format with prettier `--trailing-comma es5 --print-width 100 --arrow-parens avoid`, and commit via the `commit` skill (body ends with `Changelog: …`, no Co-authored-by). Workout writes call `markDataChanged()` (upload only). Event writes call `onDataChanged()` (digest + upload).

## File structure

```
mobile/
  src/workout/ghostValues.ts        # pure: pick last entry, ghost sets
  src/workout/formatSet.ts          # pure: "8 · +14 kg", "5L 5R", band names
  src/workout/restTimer.ts          # pure: what happens after ✓, countdown math
  src/workout/sessionResume.ts      # pure: banner state, 6 h threshold
  src/workout/templateDiff.ts       # pure: finish checklist + skip rule
  src/workout/planWorkout.ts        # pure: template → workout_exercise rows, defaults, event → preset
  src/workout/__tests__/*.test.ts   # one per module above
  src/workout/restTimerStore.ts     # extended: start, +30 s, notification
  src/workout/useRestTimer.ts       # hook: ticking countdown, vibrate at 0
  src/db/workoutSession.ts          # all session reads/writes
  src/hooks/EventContext.tsx        # modified: workoutStatus map + reload
  src/notifications/dailyDigest.ts  # modified: handler hides rest notifications in foreground; rest channel
  src/components/workout/StartWorkoutSheet.tsx
  src/components/workout/SetEditor.tsx
  src/components/workout/ExerciseCard.tsx
  src/components/workout/RestBar.tsx
  src/components/workout/FinishSheet.tsx
  src/components/workout/ResumeBanner.tsx
  src/components/workout/useStartWorkout.ts   # start flow incl. "another session is active"
  src/components/calendar/event/EditEventModal.tsx   # modified: workout actions
  src/components/calendar/CalendarEvent.tsx          # modified: ✓ on finished
  app/workout/[id].tsx               # new: session screen
  app/presets/[id].tsx               # modified: Start now
  app/(tabs)/index.tsx               # modified: ResumeBanner
  app/_layout.tsx                    # modified: register workout/[id]; load statuses
```

Shared types used by several modules go in `src/workout/types.ts` (Task 1).

---

### Task 1: Set text and ghost values (pure)

**Files:**
- Create: `mobile/src/workout/types.ts`, `mobile/src/workout/formatSet.ts`, `mobile/src/workout/ghostValues.ts`
- Test: `mobile/src/workout/__tests__/formatSet.test.ts`, `mobile/src/workout/__tests__/ghostValues.test.ts`

- [ ] **Step 1: `mobile/src/workout/types.ts`**

```ts
import type { BandUse, ExerciseKind, LoadStyle, SegmentKind, Side } from "../db/types";

/** A segment as edited/shown, before it has ids. */
export type SegmentDraft = {
  kind: SegmentKind;
  side: Side;
  reps: number | null;
  seconds: number | null;
  loadKg: number | null;
  bands: BandUse[];
};

export type SetDraft = { warmup: boolean; segments: SegmentDraft[] };

/** One past workout_exercise of an exercise, with its confirmed sets in position order. */
export type HistoryEntry = {
  workoutExerciseId: string;
  presetId: number | null;
  startedAt: string;
  sets: SetDraft[];
};

export type ExerciseShape = { kind: ExerciseKind; perSide: boolean; loadStyle: LoadStyle };
```

- [ ] **Step 2: Write the failing tests**

`formatSet.test.ts`:

```ts
import { describe, expect, it } from "@jest/globals";
import { formatSet } from "../formatSet";
import type { SegmentDraft } from "../types";

const seg = (s: Partial<SegmentDraft>): SegmentDraft => ({
  kind: "full", side: "both", reps: null, seconds: null, loadKg: null, bands: [], ...s,
});
const names = new Map([["b1", "Gornation heavy"]]);

describe("formatSet", () => {
  it("shows reps and added load", () => {
    expect(formatSet([seg({ reps: 8, loadKg: 14 })], "reps", "bodyweight", names)).toBe("8 · +14 kg");
  });
  it("shows held load without a plus", () => {
    expect(formatSet([seg({ reps: 10, loadKg: 12 })], "reps", "external", names)).toBe("10 · 12 kg");
  });
  it("shows bands with wraps", () => {
    expect(formatSet([seg({ reps: 12, bands: [{ equipmentId: "b1", wraps: 2 }] })], "reps", "bodyweight", names)).toBe(
      "12 · Gornation heavy ×2"
    );
    expect(formatSet([seg({ reps: 5, bands: [{ equipmentId: "b1", wraps: 1 }] })], "reps", "bodyweight", names)).toBe(
      "5 · Gornation heavy"
    );
  });
  it("shows sides when the load is the same", () => {
    expect(formatSet([seg({ reps: 5, side: "left" }), seg({ reps: 5, side: "right" })], "reps", "bodyweight", names)).toBe(
      "5L 5R"
    );
  });
  it("shows per-segment load when it differs", () => {
    expect(
      formatSet([seg({ reps: 9 }), seg({ reps: 3, bands: [{ equipmentId: "b1", wraps: 1 }] })], "reps", "bodyweight", names)
    ).toBe("9 + 3 (Gornation heavy)");
  });
  it("marks partials and negatives, and formats time and duration", () => {
    expect(formatSet([seg({ reps: 6 }), seg({ reps: 3, kind: "partial" })], "reps", "bodyweight", names)).toBe("6 + 3 partial");
    expect(formatSet([seg({ reps: 2, kind: "negative" })], "reps", "bodyweight", names)).toBe("2 negative");
    expect(formatSet([seg({ seconds: 20 })], "time", "bodyweight", names)).toBe("20 s");
    expect(formatSet([seg({ seconds: 1800 })], "duration", "bodyweight", names)).toBe("30 min");
  });
  it("names unknown bands generically", () => {
    expect(formatSet([seg({ reps: 4, bands: [{ equipmentId: "zz", wraps: 1 }] })], "reps", "bodyweight", names)).toBe("4 · band");
  });
});
```

`ghostValues.test.ts`:

```ts
import { describe, expect, it } from "@jest/globals";
import { ghostSets, pickLastEntry } from "../ghostValues";
import type { HistoryEntry, SetDraft } from "../types";

const set = (reps: number): SetDraft => ({
  warmup: false,
  segments: [{ kind: "full", side: "both", reps, seconds: null, loadKg: null, bands: [] }],
});
const entry = (id: string, presetId: number | null, startedAt: string, reps: number[]): HistoryEntry => ({
  workoutExerciseId: id, presetId, startedAt, sets: reps.map(set),
});

describe("pickLastEntry", () => {
  const history = [
    entry("old-push", 1, "2026-10-01T08:00:00.000Z", [8, 8]),
    entry("new-pull", 2, "2026-10-05T08:00:00.000Z", [6]),
    entry("skipped-push", 1, "2026-10-06T08:00:00.000Z", []),
  ];

  it("prefers the latest entry from the same preset that has sets", () => {
    expect(pickLastEntry(history, 1)?.workoutExerciseId).toBe("old-push");
  });
  it("falls back to the latest entry from any preset", () => {
    expect(pickLastEntry(history, 9)?.workoutExerciseId).toBe("new-pull");
    expect(pickLastEntry(history, null)?.workoutExerciseId).toBe("new-pull");
  });
  it("returns null without history", () => {
    expect(pickLastEntry([], 1)).toBeNull();
  });
});

describe("ghostSets", () => {
  it("repeats the final set when more sets are planned", () => {
    expect(ghostSets([set(8), set(7)], 3).map(s => s.segments[0].reps)).toEqual([8, 7, 7]);
  });
  it("shows last time's sets when nothing is planned (added exercise)", () => {
    expect(ghostSets([set(8), set(7)], 0).map(s => s.segments[0].reps)).toEqual([8, 7]);
  });
  it("shows only the planned count when fewer are planned", () => {
    expect(ghostSets([set(8), set(7), set(6)], 2)).toHaveLength(2);
  });
  it("is empty rows (null) without history", () => {
    expect(ghostSets([], 3)).toEqual([null, null, null]);
  });
});
```

- [ ] **Step 3: Run to verify they fail** → `npx jest src/workout/__tests__/formatSet.test.ts src/workout/__tests__/ghostValues.test.ts --watchAll=false` → FAIL.

- [ ] **Step 4: Implement**

`mobile/src/workout/formatSet.ts`:

```ts
import type { ExerciseKind, LoadStyle } from "../db/types";
import type { SegmentDraft } from "./types";

const value = (s: SegmentDraft, kind: ExerciseKind) => {
  const side = s.side === "left" ? "L" : s.side === "right" ? "R" : "";
  const n =
    kind === "reps" ? `${s.reps ?? 0}` : kind === "time" ? `${s.seconds ?? 0} s` : `${Math.round((s.seconds ?? 0) / 60)} min`;
  const suffix = s.kind === "partial" ? " partial" : s.kind === "negative" ? " negative" : "";
  return `${n}${side}${suffix}`;
};

const load = (s: SegmentDraft, loadStyle: LoadStyle, bandNames: Map<string, string>) => {
  const parts: string[] = [];
  if (s.loadKg) parts.push(loadStyle === "bodyweight" ? `+${s.loadKg} kg` : `${s.loadKg} kg`);
  for (const b of s.bands) {
    const name = bandNames.get(b.equipmentId) ?? "band";
    parts.push(b.wraps === 2 ? `${name} ×2` : name);
  }
  return parts.join(" + ");
};

/** Ghost/confirmed set text: "8 · +14 kg", "12 · Gornation heavy ×2", "5L 5R", "9 + 3 (Gornation heavy)". */
export const formatSet = (
  segments: SegmentDraft[],
  kind: ExerciseKind,
  loadStyle: LoadStyle,
  bandNames: Map<string, string>
) => {
  const loads = segments.map(s => load(s, loadStyle, bandNames));
  const sameLoad = loads.every(l => l === loads[0]);
  const sideBySide = segments.every(s => s.side !== "both") && segments.every(s => s.kind === "full");

  if (sameLoad) {
    const values = segments.map(s => value(s, kind)).join(sideBySide ? " " : " + ");
    return loads[0] ? `${values} · ${loads[0]}` : values;
  }
  return segments.map((s, i) => (loads[i] ? `${value(s, kind)} (${loads[i]})` : value(s, kind))).join(" + ");
};
```

Check the case "6 + 3 partial": the loads are equal (both ""), and `sideBySide` is false, so the values join with " + ". That gives "6 + 3 partial". ✓

`mobile/src/workout/ghostValues.ts`:

```ts
import type { HistoryEntry, SetDraft } from "./types";

const latestFirst = (a: HistoryEntry, b: HistoryEntry) => b.startedAt.localeCompare(a.startedAt);

/**
 * The entry ghost values come from: the latest finished entry with at least one set,
 * preferring the same preset. History must contain finished sessions only.
 */
export const pickLastEntry = (history: HistoryEntry[], presetId: number | null): HistoryEntry | null => {
  const withSets = history.filter(e => e.sets.length > 0).sort(latestFirst);
  return withSets.find(e => presetId != null && e.presetId === presetId) ?? withSets[0] ?? null;
};

/**
 * One ghost per row. Rows = planned sets, or last time's count for an added exercise.
 * Extra planned rows repeat last time's final set; null means an empty row.
 */
export const ghostSets = (last: SetDraft[], plannedSets: number): (SetDraft | null)[] => {
  const rows = plannedSets > 0 ? plannedSets : last.length;
  return Array.from({ length: rows }, (_, i) => last[i] ?? last[last.length - 1] ?? null);
};
```

- [ ] **Step 5: Run to verify they pass** → PASS.
- [ ] **Step 6: Commit** (`feat(mobile): Add ghost values and set formatting`, `Changelog: Feature`).

---

### Task 2: Rest rules, resume banner, template diff, planning (pure)

**Files:**
- Create: `mobile/src/workout/restTimer.ts`, `sessionResume.ts`, `templateDiff.ts`, `planWorkout.ts`
- Test: one `__tests__/*.test.ts` per module

- [ ] **Step 1: Write the failing tests**

`restTimer.test.ts`:

```ts
import { describe, expect, it } from "@jest/globals";
import { afterConfirm, extendEndsAt, remainingSec } from "../restTimer";

const we = (id: string, position: number, supersetGroup: string | null, restSec: number | null, section = "main") => ({
  id, position, section, supersetGroup, restSec,
});

describe("afterConfirm", () => {
  it("starts the exercise's rest for a single exercise", () => {
    expect(afterConfirm([we("a", 0, null, 180)], "a")).toEqual({ kind: "timer", seconds: 180 });
  });
  it("has no timer when no rest is set", () => {
    expect(afterConfirm([we("a", 0, null, null)], "a")).toEqual({ kind: "none" });
  });
  it("highlights the next superset member instead of resting", () => {
    const list = [we("a", 0, "A", 60), we("b", 1, "A", 120), we("c", 2, null, 90)];
    expect(afterConfirm(list, "a")).toEqual({ kind: "next", workoutExerciseId: "b" });
  });
  it("rests after the group's last member, using its rest", () => {
    const list = [we("a", 0, "A", 60), we("b", 1, "A", 120)];
    expect(afterConfirm(list, "b")).toEqual({ kind: "timer", seconds: 120 });
  });
  it("treats the same letter in another section as another group", () => {
    const list = [we("a", 0, "A", 60, "warmup"), we("b", 0, "A", 120)];
    expect(afterConfirm(list, "a")).toEqual({ kind: "timer", seconds: 60 });
  });
});

describe("countdown math", () => {
  const now = new Date("2026-12-02T10:00:00.000Z");
  it("rounds remaining seconds up and never goes negative", () => {
    expect(remainingSec("2026-12-02T10:01:00.500Z", now)).toBe(61);
    expect(remainingSec("2026-12-02T09:59:00.000Z", now)).toBe(0);
  });
  it("+30 s extends from the end, or from now once it has passed", () => {
    expect(extendEndsAt("2026-12-02T10:01:00.000Z", now, 30)).toBe("2026-12-02T10:01:30.000Z");
    expect(extendEndsAt("2026-12-02T09:00:00.000Z", now, 30)).toBe("2026-12-02T10:00:30.000Z");
  });
});
```

`sessionResume.test.ts`:

```ts
import { describe, expect, it } from "@jest/globals";
import { resumeState } from "../sessionResume";

const now = new Date("2026-12-02T20:00:00.000Z");

describe("resumeState", () => {
  it("is null without an active workout", () => {
    expect(resumeState(null, now)).toBeNull();
    expect(resumeState({ status: "finished", startedAt: "2026-12-02T19:00:00.000Z" }, now)).toBeNull();
  });
  it("is fresh under 6 hours and unfinished from 6 hours", () => {
    expect(resumeState({ status: "active", startedAt: "2026-12-02T14:00:01.000Z" }, now)).toEqual({ unfinished: false });
    expect(resumeState({ status: "active", startedAt: "2026-12-02T14:00:00.000Z" }, now)).toEqual({ unfinished: true });
  });
});
```

`templateDiff.test.ts`:

```ts
import { describe, expect, it } from "@jest/globals";
import { templateDiff, toSkip } from "../templateDiff";

const item = (id: string, exerciseId: string, sets: number) => ({ id, exerciseId, sets });
const done = (exerciseId: string, status: string, plannedSets: number, workSets: number) => ({
  id: `we-${exerciseId}`, exerciseId, status, plannedSets, workSets,
});

describe("templateDiff", () => {
  it("lists added, skipped and extra-set changes with their defaults", () => {
    const lines = templateDiff(
      [item("t1", "pull", 3), item("t2", "row", 3), item("t3", "dip", 3)],
      [done("pull", "planned", 3, 4), done("row", "skipped", 3, 0), done("dip", "planned", 3, 3), done("curl", "added", 0, 2)]
    );
    expect(lines).toEqual([
      { type: "add", workoutExerciseId: "we-curl", exerciseId: "curl", sets: 2, checked: true },
      { type: "remove", templateItemId: "t2", exerciseId: "row", checked: false },
      { type: "sets", templateItemId: "t1", exerciseId: "pull", from: 3, to: 4, checked: false },
    ]);
  });
  it("is empty when the session matched the template", () => {
    expect(templateDiff([item("t1", "pull", 3)], [done("pull", "planned", 3, 3)])).toEqual([]);
  });
});

describe("toSkip", () => {
  it("returns planned exercises without confirmed sets", () => {
    expect(toSkip([done("pull", "planned", 3, 0), done("dip", "planned", 3, 1), done("curl", "added", 0, 0)])).toEqual([
      "we-pull",
    ]);
  });
});
```

`toSkip` counts every confirmed set, warm-ups included, because the spec says "zero confirmed sets". `workSets` counts non-warm-up sets only, for the "more sets than planned" line. The caller passes `confirmedSets` and `workSets` separately; see the implementation.

`planWorkout.test.ts`:

```ts
import { describe, expect, it } from "@jest/globals";
import { defaultSegments, planFromTemplate, resolveEventPreset } from "../planWorkout";

const preset = (id: number, title: string, archived = false) => ({
  id, title, archived, color: "#000", locked: false, pinned: false, position: 0,
});

describe("planFromTemplate", () => {
  it("copies targets and carries the last note, falling back to the template note", () => {
    let n = 0;
    const rows = planFromTemplate(
      "w1",
      [
        { id: "t1", presetId: 1, exerciseId: "pull", position: 0, section: "main", supersetGroup: "A", sets: 3, targetMin: 6, targetMax: 8, restSec: 180, note: "template note" },
        { id: "t2", presetId: 1, exerciseId: "dip", position: 1, section: "main", supersetGroup: null, sets: 2, targetMin: null, targetMax: null, restSec: null, note: "rings 7" },
      ],
      new Map([["pull", "last time: slow negatives"]]),
      () => `id${++n}`
    );
    expect(rows).toEqual([
      { id: "id1", workoutId: "w1", exerciseId: "pull", position: 0, section: "main", supersetGroup: "A", plannedSets: 3, targetMin: 6, targetMax: 8, restSec: 180, status: "planned", note: "last time: slow negatives" },
      { id: "id2", workoutId: "w1", exerciseId: "dip", position: 1, section: "main", supersetGroup: null, plannedSets: 2, targetMin: null, targetMax: null, restSec: null, status: "planned", note: "rings 7" },
    ]);
  });
});

describe("resolveEventPreset", () => {
  const presets = [preset(1, "Push"), preset(2, "Pull", true), preset(3, "Pull")];
  it("uses presetId, archived or not", () => {
    expect(resolveEventPreset({ presetId: 2, title: "x" }, presets)?.id).toBe(2);
  });
  it("falls back to a non-archived preset with the same title for old events", () => {
    expect(resolveEventPreset({ presetId: null, title: "Pull" }, presets)?.id).toBe(3);
    expect(resolveEventPreset({ presetId: null, title: "Nope" }, presets)).toBeNull();
  });
});

describe("defaultSegments", () => {
  it("gives L and R for per-side exercises", () => {
    expect(defaultSegments(true).map(s => s.side)).toEqual(["left", "right"]);
    expect(defaultSegments(false).map(s => s.side)).toEqual(["both"]);
  });
});
```

- [ ] **Step 2: Run to verify they fail** → FAIL (modules missing).

- [ ] **Step 3: Implement**

`mobile/src/workout/restTimer.ts`:

```ts
type RestItem = { id: string; position: number; section: string; supersetGroup: string | null; restSec: number | null };

export type AfterConfirm =
  | { kind: "timer"; seconds: number }
  | { kind: "next"; workoutExerciseId: string }
  | { kind: "none" };

/** What confirming a set of `id` triggers: rest, the next superset member, or nothing. */
export const afterConfirm = (exercises: RestItem[], id: string): AfterConfirm => {
  const current = exercises.find(e => e.id === id);
  if (!current) return { kind: "none" };

  if (current.supersetGroup) {
    const group = exercises
      .filter(e => e.supersetGroup === current.supersetGroup && e.section === current.section)
      .sort((a, b) => a.position - b.position);
    const index = group.findIndex(e => e.id === id);
    if (index < group.length - 1) return { kind: "next", workoutExerciseId: group[index + 1].id };
  }
  return current.restSec ? { kind: "timer", seconds: current.restSec } : { kind: "none" };
};

export const remainingSec = (endsAt: string, now: Date) =>
  Math.max(0, Math.ceil((Date.parse(endsAt) - now.getTime()) / 1000));

export const extendEndsAt = (endsAt: string, now: Date, seconds: number) =>
  new Date(Math.max(Date.parse(endsAt), now.getTime()) + seconds * 1000).toISOString();
```

`mobile/src/workout/sessionResume.ts`:

```ts
export const UNFINISHED_AFTER_MS = 6 * 60 * 60 * 1000;

/** Banner state for the calendar: null when nothing is active. */
export const resumeState = (workout: { status: string; startedAt: string } | null, now: Date) => {
  if (!workout || workout.status !== "active") return null;
  return { unfinished: now.getTime() - Date.parse(workout.startedAt) >= UNFINISHED_AFTER_MS };
};
```

`mobile/src/workout/templateDiff.ts`:

```ts
type TemplateRef = { id: string; exerciseId: string; sets: number };
/** workSets = confirmed non-warm-up sets; confirmedSets (optional) = all confirmed sets. */
type DoneRef = { id: string; exerciseId: string; status: string; plannedSets: number; workSets: number; confirmedSets?: number };

export type DiffLine =
  | { type: "add"; workoutExerciseId: string; exerciseId: string; sets: number; checked: boolean }
  | { type: "remove"; templateItemId: string; exerciseId: string; checked: boolean }
  | { type: "sets"; templateItemId: string; exerciseId: string; from: number; to: number; checked: boolean };

/** Differences from the template, in the order: added, skipped, more sets. Run after toSkip is applied. */
export const templateDiff = (template: TemplateRef[], done: DoneRef[]): DiffLine[] => {
  const itemFor = (exerciseId: string) => template.find(t => t.exerciseId === exerciseId);

  const added: DiffLine[] = done
    .filter(d => d.status === "added" && d.workSets > 0 && !itemFor(d.exerciseId))
    .map(d => ({ type: "add", workoutExerciseId: d.id, exerciseId: d.exerciseId, sets: d.workSets, checked: true }));

  const removed: DiffLine[] = done
    .filter(d => d.status === "skipped")
    .flatMap(d => {
      const t = itemFor(d.exerciseId);
      return t ? [{ type: "remove" as const, templateItemId: t.id, exerciseId: d.exerciseId, checked: false }] : [];
    });

  const more: DiffLine[] = done
    .filter(d => d.status === "planned" && d.workSets > d.plannedSets)
    .flatMap(d => {
      const t = itemFor(d.exerciseId);
      return t ? [{ type: "sets" as const, templateItemId: t.id, exerciseId: d.exerciseId, from: t.sets, to: d.workSets, checked: false }] : [];
    });

  return [...added, ...removed, ...more];
};

/** Planned exercises with zero confirmed sets (warm-ups count) become `skipped` at finish. */
export const toSkip = (done: DoneRef[]) =>
  done.filter(d => d.status === "planned" && (d.confirmedSets ?? d.workSets) === 0).map(d => d.id);
```

`mobile/src/workout/planWorkout.ts`:

```ts
import type { SelectPreset, SelectTemplateItem, SelectWorkoutExercise } from "../db/types";
import type { SegmentDraft } from "./types";

/** workout_exercise rows copied from the template at start. */
export const planFromTemplate = (
  workoutId: string,
  template: SelectTemplateItem[],
  lastNotes: Map<string, string | null>,
  newId: () => string
): SelectWorkoutExercise[] =>
  template.map(t => ({
    id: newId(),
    workoutId,
    exerciseId: t.exerciseId,
    position: t.position,
    section: t.section,
    supersetGroup: t.supersetGroup,
    plannedSets: t.sets,
    targetMin: t.targetMin,
    targetMax: t.targetMax,
    restSec: t.restSec,
    status: "planned",
    note: lastNotes.get(t.exerciseId) ?? t.note,
  }));

/** The event's preset: by id when stored, otherwise by title among non-archived presets (old events). */
export const resolveEventPreset = (
  event: { presetId: number | null; title: string },
  presets: SelectPreset[]
): SelectPreset | null =>
  event.presetId != null
    ? (presets.find(p => p.id === event.presetId) ?? null)
    : (presets.find(p => !p.archived && p.title === event.title) ?? null);

export const emptySegment = (side: SegmentDraft["side"] = "both"): SegmentDraft => ({
  kind: "full", side, reps: null, seconds: null, loadKg: null, bands: [],
});

export const defaultSegments = (perSide: boolean): SegmentDraft[] =>
  perSide ? [emptySegment("left"), emptySegment("right")] : [emptySegment()];
```

- [ ] **Step 4: Run to verify they pass** → `npx jest src/workout --watchAll=false` → PASS.
- [ ] **Step 5: Commit** (`feat(mobile): Add rest, resume and template diff rules`, `Changelog: Feature`).

---

### Task 3: Session data module

**Files:**
- Create: `mobile/src/db/workoutSession.ts`
- Modify: `mobile/src/hooks/EventContext.tsx`, `mobile/app/_layout.tsx`

This module touches the database, so it has no Jest tests; the pure rules it calls are tested. It is exercised on the device in Tasks 6–9.

- [ ] **Step 1: `mobile/src/db/workoutSession.ts`**

```ts
import { add } from "date-fns";
import { and, asc, desc, eq, inArray, isNotNull } from "drizzle-orm";
import { db } from "../../app/_layout";
import { onDataChanged } from "../data/onDataChanged";
import { markDataChanged } from "../sync/upload";
import { planFromTemplate } from "../workout/planWorkout";
import { DiffLine, toSkip } from "../workout/templateDiff";
import { totalKg } from "../workout/totalKg";
import type { HistoryEntry, SetDraft } from "../workout/types";
import { newId } from "./ids";
import {
  eventsTable,
  exercisesTable,
  templateItemsTable,
  workoutExercisesTable,
  workoutSetSegmentsTable,
  workoutSetsTable,
  workoutsTable,
} from "./schema";
import type {
  BandUse,
  LoadStyle,
  SelectEvent,
  SelectExercise,
  SelectPreset,
  SelectWorkout,
  SelectWorkoutExercise,
  SelectWorkoutSet,
  SelectWorkoutSetSegment,
} from "./types";

export type LoggedSet = SelectWorkoutSet & { segments: SelectWorkoutSetSegment[] };
export type SessionExercise = SelectWorkoutExercise & { exercise: SelectExercise; sets: LoggedSet[] };
export type SessionDetail = { workout: SelectWorkout; exercises: SessionExercise[] };

const toDraft = (s: LoggedSet): SetDraft => ({
  warmup: s.warmup,
  segments: s.segments.map(g => ({
    kind: g.kind as SetDraft["segments"][number]["kind"],
    side: g.side as SetDraft["segments"][number]["side"],
    reps: g.reps,
    seconds: g.seconds,
    loadKg: g.loadKg,
    bands: JSON.parse(g.bands) as BandUse[],
  })),
});
export { toDraft };

// ---------- reads ----------

export const getActiveWorkout = async () =>
  (await db.select().from(workoutsTable).where(eq(workoutsTable.status, "active")).limit(1))[0] ?? null;

export const getWorkoutForEvent = async (eventId: number) =>
  (await db.select().from(workoutsTable).where(eq(workoutsTable.eventId, eventId)).limit(1))[0] ?? null;

export const loadWorkoutStatuses = async () => {
  const rows = await db
    .select({ eventId: workoutsTable.eventId, status: workoutsTable.status })
    .from(workoutsTable)
    .where(isNotNull(workoutsTable.eventId));
  return new Map(rows.map(r => [r.eventId as number, r.status]));
};

export const hasTemplate = async (presetId: number) =>
  (await db.select({ id: templateItemsTable.id }).from(templateItemsTable).where(eq(templateItemsTable.presetId, presetId)).limit(1))
    .length > 0;

/** Prefills for the start sheet: last finished bodyweight (any preset), last label of this preset. */
export const loadStartDefaults = async (presetId: number) => {
  const [lastAny] = await db
    .select({ bodyweightKg: workoutsTable.bodyweightKg })
    .from(workoutsTable)
    .where(and(eq(workoutsTable.status, "finished"), isNotNull(workoutsTable.bodyweightKg)))
    .orderBy(desc(workoutsTable.startedAt))
    .limit(1);
  const [lastPreset] = await db
    .select({ programLabel: workoutsTable.programLabel })
    .from(workoutsTable)
    // A "Didn't train" row has no label; it mustn't wipe the prefill
    .where(and(eq(workoutsTable.presetId, presetId), isNotNull(workoutsTable.programLabel)))
    .orderBy(desc(workoutsTable.startedAt))
    .limit(1);
  return { bodyweightKg: lastAny?.bodyweightKg ?? null, programLabel: lastPreset?.programLabel ?? null };
};

const loadSets = async (workoutExerciseIds: string[]): Promise<Map<string, LoggedSet[]>> => {
  const result = new Map<string, LoggedSet[]>();
  if (!workoutExerciseIds.length) return result;

  const sets = await db
    .select()
    .from(workoutSetsTable)
    .where(inArray(workoutSetsTable.workoutExerciseId, workoutExerciseIds))
    .orderBy(asc(workoutSetsTable.position));
  const segments = sets.length
    ? await db
        .select()
        .from(workoutSetSegmentsTable)
        .where(inArray(workoutSetSegmentsTable.workoutSetId, sets.map(s => s.id)))
        .orderBy(asc(workoutSetSegmentsTable.position))
    : [];

  for (const s of sets) {
    const list = result.get(s.workoutExerciseId) ?? [];
    list.push({ ...s, segments: segments.filter(g => g.workoutSetId === s.id) });
    result.set(s.workoutExerciseId, list);
  }
  return result;
};

export const loadSession = async (workoutId: string): Promise<SessionDetail | null> => {
  const [workout] = await db.select().from(workoutsTable).where(eq(workoutsTable.id, workoutId));
  if (!workout) return null;

  const rows = await db
    .select({ we: workoutExercisesTable, exercise: exercisesTable })
    .from(workoutExercisesTable)
    .innerJoin(exercisesTable, eq(exercisesTable.id, workoutExercisesTable.exerciseId))
    .where(eq(workoutExercisesTable.workoutId, workoutId));
  const sets = await loadSets(rows.map(r => r.we.id));

  return {
    workout,
    exercises: rows.map(r => ({ ...r.we, exercise: r.exercise, sets: sets.get(r.we.id) ?? [] })),
  };
};

/** Finished history per exercise, for ghost values (excluding the current session). */
export const loadHistory = async (exerciseIds: string[], excludeWorkoutId: string) => {
  const result = new Map<string, HistoryEntry[]>();
  if (!exerciseIds.length) return result;

  const rows = await db
    .select({
      id: workoutExercisesTable.id,
      exerciseId: workoutExercisesTable.exerciseId,
      presetId: workoutsTable.presetId,
      startedAt: workoutsTable.startedAt,
      workoutId: workoutsTable.id,
    })
    .from(workoutExercisesTable)
    .innerJoin(workoutsTable, eq(workoutsTable.id, workoutExercisesTable.workoutId))
    .where(and(inArray(workoutExercisesTable.exerciseId, exerciseIds), eq(workoutsTable.status, "finished")))
    .orderBy(desc(workoutsTable.startedAt));

  // Only the latest few per exercise matter; cap to keep the set query small
  const recent = rows.filter(r => r.workoutId !== excludeWorkoutId);
  const perExercise = new Map<string, typeof recent>();
  for (const r of recent) {
    const list = perExercise.get(r.exerciseId) ?? [];
    if (list.length < 10) list.push(r);
    perExercise.set(r.exerciseId, list);
  }
  const kept = [...perExercise.values()].flat();
  const sets = await loadSets(kept.map(r => r.id));

  for (const r of kept) {
    const list = result.get(r.exerciseId) ?? [];
    list.push({
      workoutExerciseId: r.id,
      presetId: r.presetId,
      startedAt: r.startedAt,
      sets: (sets.get(r.id) ?? []).map(toDraft),
    });
    result.set(r.exerciseId, list);
  }
  return result;
};

// ---------- start ----------

/** Creates the workout and copies the template into workout_exercise rows. Returns the workout id. */
export const startWorkout = (input: {
  eventId: number | null;
  presetId: number;
  bodyweightKg: number | null;
  programLabel: string | null;
}) => {
  const id = newId();

  db.transaction(tx => {
    tx.insert(workoutsTable)
      .values({ id, ...input, status: "active", startedAt: new Date().toISOString() })
      .run();

    const template = tx
      .select()
      .from(templateItemsTable)
      .where(eq(templateItemsTable.presetId, input.presetId))
      .orderBy(asc(templateItemsTable.position))
      .all();

    // Last note per exercise in this preset (latest session first)
    const noteRows = tx
      .select({ exerciseId: workoutExercisesTable.exerciseId, note: workoutExercisesTable.note })
      .from(workoutExercisesTable)
      .innerJoin(workoutsTable, eq(workoutsTable.id, workoutExercisesTable.workoutId))
      .where(and(eq(workoutsTable.presetId, input.presetId), eq(workoutsTable.status, "finished")))
      .orderBy(desc(workoutsTable.startedAt))
      .all();
    const lastNotes = new Map<string, string | null>();
    for (const r of noteRows) if (!lastNotes.has(r.exerciseId)) lastNotes.set(r.exerciseId, r.note);

    const rows = planFromTemplate(id, template, lastNotes, newId);
    if (rows.length) tx.insert(workoutExercisesTable).values(rows).run();
  });

  markDataChanged();
  return id;
};

/** "Start now": today's event first, then the session. */
export const startWorkoutNow = async (
  preset: SelectPreset,
  defaults: { bodyweightKg: number | null; programLabel: string | null }
) => {
  const now = new Date();
  const [event] = await db
    .insert(eventsTable)
    .values({
      title: preset.title,
      color: preset.color,
      presetId: preset.id,
      start: now.toISOString(),
      end: add(now, { hours: 2 }).toISOString(),
      locked: false,
    })
    .returning();
  onDataChanged();
  return { event, workoutId: startWorkout({ eventId: event.id, presetId: preset.id, ...defaults }) };
};

/** "Didn't train": a cancelled session with a note and no exercises. */
export const cancelTraining = async (event: SelectEvent, presetId: number | null, note: string) => {
  await db.insert(workoutsTable).values({
    id: newId(),
    eventId: event.id,
    presetId,
    status: "cancelled",
    startedAt: event.start,
    note: note.trim() || null,
  });
  markDataChanged();
};

// ---------- sets ----------

const insertSegments = (
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  setId: string,
  draft: SetDraft,
  loadStyle: LoadStyle,
  bodyweightKg: number | null
) => {
  tx.insert(workoutSetSegmentsTable)
    .values(
      draft.segments.map((s, i) => ({
        id: newId(),
        workoutSetId: setId,
        position: i,
        kind: s.kind,
        side: s.side,
        reps: s.reps,
        seconds: s.seconds,
        loadKg: s.loadKg,
        bands: JSON.stringify(s.bands),
        totalKg: totalKg(loadStyle, bodyweightKg, s.loadKg),
      }))
    )
    .run();
};

/** Confirms a set (✓ or editor save). totalKg uses today's bodyweight. */
export const confirmSet = (
  workoutExerciseId: string,
  draft: SetDraft,
  loadStyle: LoadStyle,
  bodyweightKg: number | null
) => {
  db.transaction(tx => {
    const last = tx
      .select({ position: workoutSetsTable.position })
      .from(workoutSetsTable)
      .where(eq(workoutSetsTable.workoutExerciseId, workoutExerciseId))
      .orderBy(desc(workoutSetsTable.position))
      .limit(1)
      .all()[0];
    const setId = newId();
    tx.insert(workoutSetsTable)
      .values({
        id: setId,
        workoutExerciseId,
        position: (last?.position ?? -1) + 1,
        warmup: draft.warmup,
        completedAt: new Date().toISOString(),
      })
      .run();
    insertSegments(tx, setId, draft, loadStyle, bodyweightKg);
  });
  markDataChanged();
};

export const updateSet = (setId: string, draft: SetDraft, loadStyle: LoadStyle, bodyweightKg: number | null) => {
  db.transaction(tx => {
    tx.update(workoutSetsTable).set({ warmup: draft.warmup }).where(eq(workoutSetsTable.id, setId)).run();
    tx.delete(workoutSetSegmentsTable).where(eq(workoutSetSegmentsTable.workoutSetId, setId)).run();
    insertSegments(tx, setId, draft, loadStyle, bodyweightKg);
  });
  markDataChanged();
};

export const deleteSet = (setId: string) => {
  db.transaction(tx => {
    tx.delete(workoutSetSegmentsTable).where(eq(workoutSetSegmentsTable.workoutSetId, setId)).run();
    tx.delete(workoutSetsTable).where(eq(workoutSetsTable.id, setId)).run();
  });
  markDataChanged();
};

// ---------- exercises ----------

export const addSessionExercise = async (workoutId: string, exerciseId: string, position: number) => {
  await db.insert(workoutExercisesTable).values({
    id: newId(),
    workoutId,
    exerciseId,
    position,
    section: "main",
    supersetGroup: null,
    plannedSets: 0,
    status: "added",
  });
  markDataChanged();
};

export const skipSessionExercise = async (id: string, reason: string) => {
  await db
    .update(workoutExercisesTable)
    .set({ status: "skipped", ...(reason.trim() ? { note: reason.trim() } : {}) })
    .where(eq(workoutExercisesTable.id, id));
  markDataChanged();
};

export const updateSessionExerciseNote = async (id: string, note: string) => {
  await db.update(workoutExercisesTable).set({ note: note.trim() || null }).where(eq(workoutExercisesTable.id, id));
  markDataChanged();
};

// ---------- workout ----------

export const updateWorkout = async (
  id: string,
  changes: Partial<Pick<SelectWorkout, "note" | "programLabel">>
) => {
  await db.update(workoutsTable).set(changes).where(eq(workoutsTable.id, id));
  markDataChanged();
};

/** Changes bodyweight and recomputes totalKg of this session's bodyweight-style segments. */
export const updateWorkoutBodyweight = async (detail: SessionDetail, bodyweightKg: number | null) => {
  db.transaction(tx => {
    tx.update(workoutsTable).set({ bodyweightKg }).where(eq(workoutsTable.id, detail.workout.id)).run();
    for (const we of detail.exercises) {
      if (we.exercise.loadStyle !== "bodyweight") continue;
      for (const s of we.sets) {
        for (const g of s.segments) {
          tx.update(workoutSetSegmentsTable)
            .set({ totalKg: totalKg("bodyweight", bodyweightKg, g.loadKg) })
            .where(eq(workoutSetSegmentsTable.id, g.id))
            .run();
        }
      }
    }
  });
  markDataChanged();
};

/** Counts used by the finish flow. */
export const finishCounts = (detail: SessionDetail) =>
  detail.exercises.map(we => ({
    id: we.id,
    exerciseId: we.exerciseId,
    status: we.status,
    plannedSets: we.plannedSets,
    workSets: we.sets.filter(s => !s.warmup).length,
    confirmedSets: we.sets.length,
  }));

/** Counts as they will be after finishing: unconfirmed planned exercises become skipped (in memory only). */
export const finalCounts = (detail: SessionDetail) => {
  const counts = finishCounts(detail);
  const skip = new Set(toSkip(counts));
  return counts.map(c => (skip.has(c.id) ? { ...c, status: "skipped" } : c));
};

/** Writes the skips, applies checked template changes and closes the session, all at once. */
export const finishWorkout = (detail: SessionDetail, lines: DiffLine[]) => {
  const presetId = detail.workout.presetId;
  const skipIds = toSkip(finishCounts(detail));

  db.transaction(tx => {
    // Only here, at finish: closing the finish sheet must leave every exercise as it was
    if (skipIds.length) {
      tx.update(workoutExercisesTable).set({ status: "skipped" }).where(inArray(workoutExercisesTable.id, skipIds)).run();
    }
    if (presetId != null) {
      const template = tx.select().from(templateItemsTable).where(eq(templateItemsTable.presetId, presetId)).all();
      let nextMain = Math.max(-1, ...template.filter(t => t.section === "main").map(t => t.position)) + 1;

      for (const line of lines.filter(l => l.checked)) {
        if (line.type === "add") {
          const we = detail.exercises.find(e => e.id === line.workoutExerciseId)!;
          tx.insert(templateItemsTable)
            .values({
              id: newId(), presetId, exerciseId: line.exerciseId, position: nextMain++, section: "main",
              supersetGroup: null, sets: line.sets, targetMin: we.targetMin, targetMax: we.targetMax,
              restSec: we.restSec, note: we.note,
            })
            .run();
        } else if (line.type === "remove") {
          tx.delete(templateItemsTable).where(eq(templateItemsTable.id, line.templateItemId)).run();
        } else {
          tx.update(templateItemsTable).set({ sets: line.to }).where(eq(templateItemsTable.id, line.templateItemId)).run();
        }
      }
    }
    tx.update(workoutsTable)
      .set({ status: "finished", finishedAt: new Date().toISOString() })
      .where(eq(workoutsTable.id, detail.workout.id))
      .run();
  });
  markDataChanged();
};

export const loadTemplateRefs = (presetId: number) =>
  db
    .select({ id: templateItemsTable.id, exerciseId: templateItemsTable.exerciseId, sets: templateItemsTable.sets })
    .from(templateItemsTable)
    .where(eq(templateItemsTable.presetId, presetId));
```

`discardWorkout` is plan 1's `deleteWorkout` (`src/db/workouts.ts`); the screen imports that one directly.

- [ ] **Step 2: Workout statuses in `EventContext`** (for the calendar ✓ and the event modal)

In `mobile/src/hooks/EventContext.tsx`, add to `ContextType`:

```ts
  /** eventId → workout status, for the ✓ mark and the event modal */
  workoutStatus: Map<number, string>;
  reloadWorkoutStatus: () => Promise<void>;
```

Add to the provider:

```ts
  const [workoutStatus, setWorkoutStatus] = useState<Map<number, string>>(new Map());
  const reloadWorkoutStatus = async () => setWorkoutStatus(await loadWorkoutStatuses());
```

Import `loadWorkoutStatuses` from `../db/workoutSession`, and pass both in `value`. In `reloadEvents` (used after a restore), also call `reloadWorkoutStatus()`.

In `mobile/app/_layout.tsx` `RootLayoutNav`, this needs to run inside the provider, so add a child component:

```tsx
const WorkoutStatusLoader = () => {
  const { reloadWorkoutStatus } = useEvent();
  useEffect(() => {
    reloadWorkoutStatus();
  }, []);
  return null;
};
```

Render `<WorkoutStatusLoader />` just inside `<EventProvider>`, and import `useEvent`. Also register the screen: `<Stack.Screen name="workout/[id]" options={{ headerShown: false, gestureEnabled: false }} />`.

- [ ] **Step 3: Typecheck** → clean.
- [ ] **Step 4: Commit** (`feat(mobile): Add workout session data module`, `Changelog: Feature`).

---

### Task 4: Rest timer store, notification and hook

**Files:**
- Modify: `mobile/src/workout/restTimerStore.ts` (plan 1 created `getStoredRestTimer`/`clearRestTimer`)
- Create: `mobile/src/workout/useRestTimer.ts`
- Modify: `mobile/src/notifications/dailyDigest.ts:12-27`

- [ ] **Step 1: Extend `restTimerStore.ts`** (append; keep the existing exports)

```ts
import { Platform } from "react-native";
import { extendEndsAt } from "./restTimer";

export const REST_CHANNEL_ID = "rest";

const listeners = new Set<() => void>();
export const subscribeRestTimer = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
const emit = () => listeners.forEach(l => l());

const schedule = async (endsAt: string, body: string) => {
  try {
    const { granted } = await Notifications.getPermissionsAsync();
    if (!granted) return null;
    return await Notifications.scheduleNotificationAsync({
      content: { title: "Rest over", body, data: { type: REST_NOTIFICATION_TYPE } },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(endsAt),
        ...(Platform.OS === "android" ? { channelId: REST_CHANNEL_ID } : {}),
      },
    });
  } catch (error) {
    console.warn("Failed to schedule rest notification", error);
    return null;
  }
};

/** Starts (or restarts) the rest countdown; `body` names what comes next. */
export const startRestTimer = async (seconds: number, workoutExerciseId: string, body: string) => {
  await clearRestTimer();
  const endsAt = new Date(Date.now() + seconds * 1000).toISOString();
  Storage.setItemSync(REST_TIMER_KEY, JSON.stringify({ endsAt, notificationId: null, workoutExerciseId, body }));
  emit();
  const notificationId = await schedule(endsAt, body);
  const current = getStoredRestTimer();
  // Skipped while scheduling: don't resurrect it
  if (current?.endsAt === endsAt) {
    Storage.setItemSync(REST_TIMER_KEY, JSON.stringify({ ...current, notificationId }));
  } else if (notificationId) {
    await Notifications.cancelScheduledNotificationAsync(notificationId).catch(() => {});
  }
};

export const extendRestTimer = async (seconds: number) => {
  const current = getStoredRestTimer();
  if (!current) return;
  const endsAt = extendEndsAt(current.endsAt, new Date(), seconds);
  if (current.notificationId) {
    await Notifications.cancelScheduledNotificationAsync(current.notificationId).catch(() => {});
  }
  Storage.setItemSync(REST_TIMER_KEY, JSON.stringify({ ...current, endsAt, notificationId: null }));
  emit();
  const notificationId = await schedule(endsAt, current.body ?? "");
  const latest = getStoredRestTimer();
  if (latest?.endsAt === endsAt) {
    Storage.setItemSync(REST_TIMER_KEY, JSON.stringify({ ...latest, notificationId }));
  } else if (notificationId) {
    // Extended again or skipped while scheduling: this notification is stale
    await Notifications.cancelScheduledNotificationAsync(notificationId).catch(() => {});
  }
};
```

Also:
- add `body?: string` to `StoredRestTimer`;
- make `clearRestTimer` call `emit()` after removing the key, by moving the `listeners` and `emit` definitions above it.

- [ ] **Step 2: Rest notifications stay silent in the foreground; add the channel** (`dailyDigest.ts`)

Replace the `setNotificationHandler` call in `setupNotifications` with:

```ts
  Notifications.setNotificationHandler({
    // In the app the rest bar vibrates instead, so rest notifications aren't shown
    handleNotification: async notification => {
      const isRest = notification.request.content.data?.type === "rest";
      return { shouldShowBanner: !isRest, shouldShowList: !isRest, shouldPlaySound: !isRest, shouldSetBadge: false };
    },
  });
```

In the Android block, after the digest channel:

```ts
    await Notifications.setNotificationChannelAsync("rest", {
      name: "Rest timer",
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 400, 200, 400],
    });
```

The digest's `cancelDigests` filters on its own type (`dailyDigest.ts:41-44`), so it never cancels a rest notification.

- [ ] **Step 3: `mobile/src/workout/useRestTimer.ts`**

```ts
import { useEffect, useState } from "react";
import { AppState, Vibration } from "react-native";
import { remainingSec } from "./restTimer";
import { clearRestTimer, getStoredRestTimer, StoredRestTimer, subscribeRestTimer } from "./restTimerStore";

/**
 * The stored rest timer as a ticking countdown. With `watch`, it also vibrates and clears the timer at 0.
 * Only the app-wide RestTimerWatcher passes `watch`, so the buzz happens on any screen, once.
 */
export const useRestTimer = (watch = false) => {
  const [timer, setTimer] = useState<StoredRestTimer | null>(getStoredRestTimer);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => subscribeRestTimer(() => setTimer(getStoredRestTimer())), []);

  useEffect(() => {
    if (!timer) return;
    const tick = setInterval(() => setNow(new Date()), 250);
    return () => clearInterval(tick);
  }, [timer]);

  const left = timer ? remainingSec(timer.endsAt, now) : 0;

  useEffect(() => {
    if (!watch || !timer || left > 0) return;
    // Buzz only when it just ran out with the app open; a timer that expired while closed clears silently
    const justEnded = Date.now() - Date.parse(timer.endsAt) < 2000;
    if (justEnded && AppState.currentState === "active") Vibration.vibrate([0, 400, 200, 400]);
    clearRestTimer();
  }, [watch, timer, left]);

  return { timer, secondsLeft: left };
};
```

- [ ] **Step 4: App-wide watcher** (`mobile/app/_layout.tsx`)

The handler hides rest notifications in the foreground, so the phone must buzz on whatever screen is open. Next to `WorkoutStatusLoader` (Task 3), add and render inside `<EventProvider>`:

```tsx
const RestTimerWatcher = () => {
  useRestTimer(true);
  return null;
};
```

Import `useRestTimer` from `../src/workout/useRestTimer`.

- [ ] **Step 5: Typecheck** → clean. **Commit** (`feat(mobile): Add rest timer with notification`, `Changelog: Feature`).

---

### Task 5: Start flow: event modal, start sheet, Start now

**Files:**
- Create: `mobile/src/components/workout/StartWorkoutSheet.tsx`, `mobile/src/components/workout/useStartWorkout.ts`
- Modify: `mobile/src/components/calendar/event/EditEventModal.tsx`, `mobile/app/presets/[id].tsx`

- [ ] **Step 1: `useStartWorkout.ts`** (one place for "only one active session")

```ts
import { router } from "expo-router";
import { Alert } from "react-native";
import { deleteWorkout } from "../../db/workouts";
import { getActiveWorkout } from "../../db/workoutSession";
import { clearRestTimer } from "../../workout/restTimerStore";

/**
 * Resolves true when no other session is active. Otherwise offers Open or Discard and resolves false.
 * `beforeOpen` runs before navigating (the event modal closes itself there, or it stays on top).
 */
export const ensureNoActiveWorkout = async (onChanged: () => void, beforeOpen?: () => void) => {
  const active = await getActiveWorkout();
  if (!active) return true;

  return new Promise<boolean>(resolve =>
    Alert.alert("A workout is still running", "Finish or discard it before starting another.", [
      { text: "Cancel", style: "cancel", onPress: () => resolve(false) },
      {
        text: "Discard it",
        style: "destructive",
        onPress: async () => {
          await clearRestTimer();
          deleteWorkout(active.id);
          onChanged();
          resolve(true);
        },
      },
      {
        text: "Open it",
        onPress: () => {
          beforeOpen?.();
          router.push(`/workout/${active.id}`);
          resolve(false);
        },
      },
    ], { cancelable: true, onDismiss: () => resolve(false) })
  );
};
```

- [ ] **Step 2: `StartWorkoutSheet.tsx`**

```tsx
import React, { useEffect, useState } from "react";
import { Pressable } from "react-native";
import { loadStartDefaults } from "../../db/workoutSession";
import { P } from "../P";
import { Field, toNumber } from "../ui/Field";
import { Sheet } from "../ui/Sheet";

export const StartWorkoutSheet = ({
  presetId, title, visible, onClose, onStart,
}: {
  presetId: number;
  title: string;
  visible: boolean;
  onClose: () => void;
  onStart: (values: { bodyweightKg: number | null; programLabel: string | null }) => void | Promise<void>;
}) => {
  const [bodyweight, setBodyweight] = useState("");
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setBusy(false);
    loadStartDefaults(presetId).then(d => {
      setBodyweight(d.bodyweightKg?.toString() ?? "");
      setLabel(d.programLabel ?? "");
    });
  }, [visible, presetId]);

  return (
    <Sheet visible={visible} onClose={onClose}>
      <P className="text-xl" fontFamily="Rubik-SemiBold">Start {title}</P>
      <Field label="Bodyweight kg" keyboardType="decimal-pad" value={bodyweight} onChangeText={setBodyweight} placeholder="e.g. 80" />
      <Field label="Program (optional)" value={label} onChangeText={setLabel} placeholder="e.g. Simon phase 3 wk 1" />
      <Pressable
        disabled={busy}
        onPress={async () => {
          setBusy(true); // a double tap would insert a second workout for the same event
          await onStart({ bodyweightKg: toNumber(bodyweight), programLabel: label.trim() || null });
        }}
        className="items-center justify-center h-[52px] rounded-[14px] bg-primary"
      >
        <P className="text-base text-white" fontFamily="Rubik-SemiBold">Start workout</P>
      </Pressable>
    </Sheet>
  );
};
```

- [ ] **Step 3: Workout actions in `EditEventModal.tsx`**

Add the state and loading near the top of the component. Reset `workout`, `canStart` and `cancelling` at the start of the effect so the previous event's buttons don't flash. Hooks must run before the `if (!selectedEvent) return` early return at line 24, so move that return below the new hooks:

```tsx
  const { events, setEvents, presets, workoutStatus, reloadWorkoutStatus } = useEvent();
  const [workout, setWorkout] = useState<SelectWorkout | null>(null);
  const [canStart, setCanStart] = useState(false);
  const [starting, setStarting] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelNote, setCancelNote] = useState("");

  const preset = selectedEvent ? resolveEventPreset(selectedEvent, presets) : null;

  useEffect(() => {
    if (!selectedEvent || !isEditEventModalVisible) return;
    setWorkout(null);
    setCanStart(false);
    setCancelling(false);
    getWorkoutForEvent(selectedEvent.id).then(setWorkout);
    if (preset) hasTemplate(preset.id).then(setCanStart);
    else setCanStart(false);
  }, [selectedEvent?.id, isEditEventModalVisible, workoutStatus]);
```

`useEvent` already exposes `presets` (`EventContext.tsx:6`). Below the lock/colour row, add:

```tsx
        <View className="gap-2.5 mt-8">
          {!workout && canStart && (
            <Pressable onPress={async () => (await ensureNoActiveWorkout(reloadWorkoutStatus, closeModal)) && setStarting(true)} className="items-center justify-center h-[52px] rounded-[14px] bg-primary">
              <P className="text-base text-white" fontFamily="Rubik-SemiBold">Start workout</P>
            </Pressable>
          )}
          {workout?.status === "active" && (
            <Pressable onPress={() => { closeModal(); router.push(`/workout/${workout.id}`); }} className="items-center justify-center h-[52px] rounded-[14px] bg-primary">
              <P className="text-base text-white" fontFamily="Rubik-SemiBold">Resume</P>
            </Pressable>
          )}
          {workout?.status === "finished" && (
            <Pressable onPress={() => { closeModal(); router.push(`/workout/${workout.id}`); }} className="items-center justify-center h-[52px] rounded-[14px] bg-[#2c2c2b]">
              <P className="text-base" fontFamily="Rubik-Medium">View workout</P>
            </Pressable>
          )}
          {workout?.status === "cancelled" && (
            <P className="text-center text-[#a1a1a6]">Didn't train{workout.note ? `: ${workout.note}` : ""}</P>
          )}
          {!workout &&
            (cancelling ? (
              <View className="gap-2">
                <Field label="Why? (optional)" value={cancelNote} onChangeText={setCancelNote} placeholder="e.g. sick" autoFocus />
                <Pressable
                  onPress={async () => {
                    await cancelTraining(event, preset?.id ?? null, cancelNote);
                    setCancelling(false);
                    setCancelNote("");
                    reloadWorkoutStatus();
                  }}
                  className="items-center justify-center h-11 rounded-[14px] bg-[#3a2321]"
                >
                  <P className="text-base text-[#ff6961]">Save as not trained</P>
                </Pressable>
              </View>
            ) : (
              <Pressable onPress={() => setCancelling(true)} className="items-center justify-center h-11">
                <P className="text-base text-[#a1a1a6]">Didn't train</P>
              </Pressable>
            ))}
        </View>
        {preset && (
          <StartWorkoutSheet
            presetId={preset.id}
            title={preset.title}
            visible={starting}
            onClose={() => setStarting(false)}
            onStart={values => {
              if (workout) return; // double tap: the first start already created it
              const id = startWorkout({ eventId: event.id, presetId: preset.id, ...values });
              setWorkout({ id } as SelectWorkout);
              setStarting(false);
              closeModal();
              reloadWorkoutStatus();
              router.push(`/workout/${id}`);
            }}
          />
        )}
```

Imports:
- `useEffect` and `useState` from react
- `router` from expo-router
- `SelectWorkout` from `../../../db/types`
- `cancelTraining`, `getWorkoutForEvent`, `hasTemplate` and `startWorkout` from `../../../db/workoutSession`
- `resolveEventPreset` from `../../../workout/planWorkout`
- `ensureNoActiveWorkout` from `../../workout/useStartWorkout`
- `StartWorkoutSheet` from `../../workout/StartWorkoutSheet`
- `Field` from `../../ui/Field`

The modal is a React Native `Modal`. A second `Modal` (the `Sheet`) opened from inside it stacks correctly on Android and iOS. If iOS doesn't present it (unverified), close the event modal first, render `StartWorkoutSheet` from `app/(tabs)/index.tsx`, and pass the event there.

- [ ] **Step 4: Start now in the template editor** (`app/presets/[id].tsx`)

Pass `right` to `ScreenHeader`, shown only when the template has items:

```tsx
      <ScreenHeader
        title={preset?.title ?? "Template"}
        right={
          items.length > 0 && preset ? (
            <Pressable onPress={async () => (await ensureNoActiveWorkout(reloadWorkoutStatus)) && setStarting(true)} className="px-3.5 h-11 justify-center rounded-full bg-primary">
              <P className="text-base text-white" fontFamily="Rubik-SemiBold">Start now</P>
            </Pressable>
          ) : undefined
        }
      />
```

Then add `const [starting, setStarting] = useState(false);`, read `reloadWorkoutStatus` and `reloadEvents` from `useEvent()`, and render:

```tsx
      {preset && (
        <StartWorkoutSheet
          presetId={preset.id}
          title={preset.title}
          visible={starting}
          onClose={() => setStarting(false)}
          onStart={async values => {
            const { workoutId } = await startWorkoutNow(preset, values);
            setStarting(false);
            reloadEvents();
            reloadWorkoutStatus();
            router.replace(`/workout/${workoutId}`);
          }}
        />
      )}
```

Imports: `router` from expo-router, `startWorkoutNow`, `ensureNoActiveWorkout` and `StartWorkoutSheet`.

- [ ] **Step 5: Typecheck** → clean. Until Task 6, `app/workout/[id].tsx` doesn't exist. Create it as `export default function WorkoutScreen() { return null; }`, then let Metro bundle once (`npx expo start`) so `.expo/types/router.d.ts` includes `/workout/[id]` (plan 2, Task 4 Step 4).
- [ ] **Step 6: Commit** (`feat(mobile): Start workouts from events and templates`, `Changelog: Feature`).

---

### Task 6: Set editor

**Files:**
- Create: `mobile/src/components/workout/SetEditor.tsx`

The editor is a `Sheet` for one set, holding the reps/seconds stepper, load field, band chips, side, segments and warm-up toggle. It saves through a callback; the screen decides whether that means `confirmSet` or `updateSet`.

- [ ] **Step 1: `SetEditor.tsx`**

```tsx
import Ionicons from "@expo/vector-icons/Ionicons";
import React, { useState } from "react";
import { Pressable, Switch, TextInput, View } from "react-native";
import type { BandUse, ExerciseKind, SegmentKind, SelectEquipment, Side } from "../../db/types";
import { defaultSegments, emptySegment } from "../../workout/planWorkout";
import type { SegmentDraft, SetDraft } from "../../workout/types";
import { inputTextStyle } from "../calendar/addSheet/ColorSwatches";
import { BandPicture } from "../equipment/BandPicture";
import { P } from "../P";
import { ChoiceChips } from "../ui/Chips";
import { Sheet } from "../ui/Sheet";

const Stepper = ({ value, onChange, step, unit }: { value: number; onChange: (v: number) => void; step: number; unit: string }) => (
  <View className="flex-row items-center gap-3">
    <Pressable accessibilityLabel="Less" onPress={() => onChange(Math.max(0, value - step))} className="items-center justify-center rounded-full size-12 bg-[#3a3a39]">
      <Ionicons name="remove" size={24} color="#fff" />
    </Pressable>
    <P className="text-3xl min-w-[72px] text-center" fontFamily="Rubik-SemiBold">{value}{unit}</P>
    <Pressable accessibilityLabel="More" onPress={() => onChange(value + step)} className="items-center justify-center rounded-full size-12 bg-[#3a3a39]">
      <Ionicons name="add" size={24} color="#fff" />
    </Pressable>
  </View>
);

// Tapping a band chip cycles off → ×1 → ×2 → off
const cycleBand = (bands: BandUse[], id: string): BandUse[] => {
  const current = bands.find(b => b.equipmentId === id);
  if (!current) return [...bands, { equipmentId: id, wraps: 1 }];
  if (current.wraps === 1) return bands.map(b => (b.equipmentId === id ? { ...b, wraps: 2 } : b));
  return bands.filter(b => b.equipmentId !== id);
};

const SegmentEditor = ({
  segment, kind, bands, onChange, onRemove, onAddBands,
}: {
  segment: SegmentDraft;
  kind: ExerciseKind;
  bands: SelectEquipment[];
  onChange: (s: SegmentDraft) => void;
  onRemove?: () => void;
  onAddBands: () => void;
}) => {
  const isReps = kind === "reps";
  const minutes = kind === "duration";
  const shown = isReps ? (segment.reps ?? 0) : minutes ? Math.round((segment.seconds ?? 0) / 60) : (segment.seconds ?? 0);
  const [load, setLoad] = useState(segment.loadKg?.toString() ?? "");

  return (
    <View className="gap-3 p-4 rounded-[18px] bg-[#2c2c2b]">
      <View className="flex-row items-center justify-between">
        <ChoiceChips<SegmentKind>
          options={[{ value: "full", label: "Full" }, { value: "partial", label: "Partial" }, { value: "negative", label: "Negative" }]}
          value={segment.kind}
          onChange={k => onChange({ ...segment, kind: k })}
        />
        {onRemove && (
          <Pressable accessibilityLabel="Remove segment" onPress={onRemove} hitSlop={8}>
            <Ionicons name="close" size={22} color="#8e8e93" />
          </Pressable>
        )}
      </View>
      <Stepper
        value={shown}
        step={isReps ? 1 : minutes ? 1 : 5}
        unit={isReps ? "" : minutes ? " min" : " s"}
        onChange={v => onChange(isReps ? { ...segment, reps: v } : { ...segment, seconds: minutes ? v * 60 : v })}
      />
      <ChoiceChips<Side>
        options={[{ value: "both", label: "Both" }, { value: "left", label: "Left" }, { value: "right", label: "Right" }]}
        value={segment.side}
        onChange={side => onChange({ ...segment, side })}
      />
      <TextInput
        accessibilityLabel="Load kg"
        placeholder="Load kg (empty = none)"
        placeholderTextColor="#8e8e93"
        keyboardType="decimal-pad"
        value={load}
        onChangeText={text => {
          setLoad(text);
          const n = Number(text.replace(",", "."));
          onChange({ ...segment, loadKg: text.trim() === "" || !Number.isFinite(n) ? null : n });
        }}
        className="h-12 px-4 rounded-[14px] text-base text-white bg-[#222221]"
        style={[inputTextStyle, { fontFamily: "Rubik-Regular" }]}
      />
      {bands.length === 0 ? (
        <Pressable onPress={onAddBands} className="flex-row items-center gap-2 h-10">
          <Ionicons name="add-circle-outline" size={20} color="#0A84FF" />
          <P className="text-[15px] text-primary">Add your bands</P>
        </Pressable>
      ) : (
        <View className="flex-row flex-wrap gap-2">
          {bands.map(b => {
            const use = segment.bands.find(u => u.equipmentId === b.id);
            return (
              <Pressable
                key={b.id}
                accessibilityLabel={`${b.name}${use ? ` ×${use.wraps}` : ""}`}
                onPress={() => onChange({ ...segment, bands: cycleBand(segment.bands, b.id) })}
                className="flex-row items-center gap-2 px-3 h-10 rounded-full"
                style={{ backgroundColor: use ? "#0A84FF" : "#3a3a39" }}
              >
                <BandPicture image={b.image} color={b.color} size={22} />
                <P className="text-[15px] text-white">{b.name}{use ? ` ×${use.wraps}` : ""}</P>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
};

export const SetEditor = ({
  visible, title, kind, perSide, initial, bands, onSave, onDelete, onClose, onAddBands,
}: {
  visible: boolean;
  title: string;
  kind: ExerciseKind;
  perSide: boolean;
  /** Ghost or the confirmed set being edited; null starts empty. */
  initial: SetDraft | null;
  bands: SelectEquipment[];
  onSave: (draft: SetDraft) => void;
  onDelete?: () => void;
  onClose: () => void;
  onAddBands: () => void;
}) => {
  // The screen mounts a fresh editor per edit, so the initial state is read once here.
  // (An effect would run after SegmentEditor already captured an empty load text.)
  const [draft, setDraft] = useState<SetDraft>(() => initial ?? { warmup: false, segments: defaultSegments(perSide) });
  // Stable keys, so removing a middle segment doesn't move another segment's load text
  const [keys, setKeys] = useState(() => draft.segments.map((_, i) => i));
  const [nextKey, setNextKey] = useState(draft.segments.length);

  const setSegment = (i: number, s: SegmentDraft) =>
    setDraft(d => ({ ...d, segments: d.segments.map((x, j) => (j === i ? s : x)) }));

  return (
    <Sheet visible={visible} onClose={onClose} tall>
      <P className="text-xl" fontFamily="Rubik-SemiBold">{title}</P>
      {draft.segments.map((s, i) => (
        <SegmentEditor
          key={keys[i]}
          segment={s}
          kind={kind}
          bands={bands}
          onChange={next => setSegment(i, next)}
          onRemove={
            draft.segments.length > 1
              ? () => {
                  setDraft(d => ({ ...d, segments: d.segments.filter((_, j) => j !== i) }));
                  setKeys(k => k.filter((_, j) => j !== i));
                }
              : undefined
          }
          onAddBands={onAddBands}
        />
      ))}
      <Pressable
        onPress={() => {
          setDraft(d => ({ ...d, segments: [...d.segments, { ...emptySegment(), loadKg: d.segments.at(-1)?.loadKg ?? null }] }));
          setKeys(k => [...k, nextKey]);
          setNextKey(n => n + 1);
        }}
        className="flex-row items-center justify-center gap-2 h-12 rounded-[14px] border-2 border-dashed border-[#48484a]"
      >
        <Ionicons name="add" size={18} color="#E5E5E7" />
        <P className="text-base">Segment (partial / negative / extra)</P>
      </Pressable>
      <View className="flex-row items-center justify-between">
        <P className="text-[17px]">Warm-up set</P>
        <Switch value={draft.warmup} onValueChange={warmup => setDraft(d => ({ ...d, warmup }))} trackColor={{ true: "#0A84FF", false: "#48484a" }} thumbColor="#fff" />
      </View>
      <View className="flex-row gap-2.5">
        {onDelete && (
          <Pressable onPress={onDelete} className="items-center justify-center px-4 h-[52px] rounded-[14px] bg-[#3a2321]">
            <P className="text-base text-[#ff6961]">Delete</P>
          </Pressable>
        )}
        <Pressable onPress={() => onSave(draft)} className="items-center justify-center flex-1 h-[52px] rounded-[14px] bg-primary">
          <P className="text-base text-white" fontFamily="Rubik-SemiBold">Save set</P>
        </Pressable>
      </View>
    </Sheet>
  );
};
```

`SegmentEditor` keeps its own `load` text, read once on mount. That's why the screen renders `{editing && <SetEditor … />}`: each edit mounts a fresh editor with the right initial values.

- [ ] **Step 2: Typecheck** → clean. **Commit** (`feat(mobile): Add set editor with segments and bands`, `Changelog: Feature`).

---

### Task 7: Session screen

**Files:**
- Create: `mobile/src/components/workout/ExerciseCard.tsx`, `mobile/src/components/workout/RestBar.tsx`
- Replace: `mobile/app/workout/[id].tsx` (the Task 5 placeholder)

- [ ] **Step 1: `RestBar.tsx`**

```tsx
import React from "react";
import { Pressable, View } from "react-native";
import { formatRest } from "../../workout/formatTarget";
import { clearRestTimer, extendRestTimer } from "../../workout/restTimerStore";
import { useRestTimer } from "../../workout/useRestTimer";
import { P } from "../P";

export const RestBar = () => {
  const { timer, secondsLeft } = useRestTimer();
  if (!timer) return null;

  return (
    <View className="flex-row items-center gap-3 px-5 py-3 bg-[#1f2a3a]">
      <View className="flex-1">
        <P className="text-[13px] uppercase tracking-wider text-[#a1a1a6]">Rest</P>
        <P className="text-2xl" fontFamily="Rubik-SemiBold">{formatRest(secondsLeft)}</P>
      </View>
      <Pressable onPress={() => extendRestTimer(30)} className="items-center justify-center px-4 h-11 rounded-full bg-[#2c2c2b]">
        <P className="text-base">+30 s</P>
      </Pressable>
      <Pressable onPress={() => clearRestTimer()} className="items-center justify-center px-4 h-11 rounded-full bg-primary">
        <P className="text-base text-white" fontFamily="Rubik-SemiBold">Skip</P>
      </Pressable>
    </View>
  );
};
```

`formatRest(61)` gives "1:01" and `formatRest(60)` gives "1 min". That's fine for a countdown.

- [ ] **Step 2: `ExerciseCard.tsx`**

The card takes one exercise, or a superset group of several, and renders its rows. Each row is a confirmed set (solid) or a ghost (grey), with a ✓ button on ghost rows.

```tsx
import Ionicons from "@expo/vector-icons/Ionicons";
import clsx from "clsx";
import React from "react";
import { Pressable, View } from "react-native";
import type { ExerciseKind, LoadStyle } from "../../db/types";
import type { SessionExercise } from "../../db/workoutSession";
import { toDraft } from "../../db/workoutSession";
import { formatSet } from "../../workout/formatSet";
import { formatTarget } from "../../workout/formatTarget";
import { ghostSets } from "../../workout/ghostValues";
import type { SetDraft } from "../../workout/types";
import { P } from "../P";

export type CardHandlers = {
  onConfirmGhost: (we: SessionExercise, ghost: SetDraft) => void;
  onOpenRow: (we: SessionExercise, row: { setId?: string; draft: SetDraft | null }) => void;
  onAddSet: (we: SessionExercise) => void;
  onMenu: (we: SessionExercise) => void;
};

const Rows = ({
  we, last, bandNames, editable, h,
}: { we: SessionExercise; last: SetDraft[]; bandNames: Map<string, string>; editable: boolean; h: CardHandlers }) => {
  const kind = we.exercise.kind as ExerciseKind;
  const loadStyle = we.exercise.loadStyle as LoadStyle;
  const ghosts = ghostSets(last, we.plannedSets);
  const rows = Math.max(ghosts.length, we.sets.length);

  return (
    <View className="gap-1.5">
      {Array.from({ length: rows }, (_, i) => {
        const done = we.sets[i];
        const ghost = ghosts[i] ?? null;
        const draft = done ? toDraft(done) : ghost;
        const text = draft ? formatSet(draft.segments, kind, loadStyle, bandNames) : "—";
        return (
          <View key={i} className="flex-row items-center gap-3 h-11">
            <P className="w-6 text-[#8e8e93]">{done?.warmup ? "W" : i + 1}</P>
            <Pressable
              disabled={!editable}
              onPress={() => h.onOpenRow(we, { setId: done?.id, draft })}
              className="justify-center flex-1 h-full"
            >
              <P className={clsx("text-[17px]", done ? "text-white" : "text-[#6b6b6e]")}>{text}</P>
            </Pressable>
            {!done && editable && (
              <Pressable
                accessibilityLabel={`Confirm set ${i + 1}`}
                disabled={!ghost}
                onPress={() => ghost && h.onConfirmGhost(we, ghost)}
                className="items-center justify-center rounded-full size-10"
                style={{ backgroundColor: ghost ? "#14532d" : "#2c2c2b" }}
              >
                <Ionicons name="checkmark" size={22} color={ghost ? "#fff" : "#555"} />
              </Pressable>
            )}
            {done && <Ionicons name="checkmark-circle" size={22} color="#22c55e" />}
          </View>
        );
      })}
    </View>
  );
};

export const ExerciseCard = ({
  members, lastByExercise, bandNames, highlightedId, editable, handlers,
}: {
  members: SessionExercise[];
  lastByExercise: Map<string, SetDraft[]>;
  bandNames: Map<string, string>;
  highlightedId: string | null;
  editable: boolean;
  handlers: CardHandlers;
}) => (
  <View className="gap-4 p-4 rounded-[18px] bg-[#2c2c2b]">
    {members.map(we => (
      <View
        key={we.id}
        className={clsx("gap-2", highlightedId === we.id && "border-l-4 border-primary pl-3")}
        style={{ opacity: we.status === "skipped" ? 0.45 : 1 }}
      >
        <View className="flex-row items-center gap-2">
          {we.supersetGroup && (
            <View className="items-center justify-center rounded-md size-6 bg-[#3a3a39]">
              <P className="text-[13px]" fontFamily="Rubik-SemiBold">{we.supersetGroup}</P>
            </View>
          )}
          <View className="flex-1">
            <P className="text-[17px]" fontFamily="Rubik-Medium">{we.exercise.name}{we.status === "skipped" ? " (skipped)" : ""}</P>
            <P className="text-sm text-[#a1a1a6]">
              {formatTarget(we.exercise.kind as ExerciseKind, we.plannedSets, we.targetMin, we.targetMax, we.restSec)}
            </P>
          </View>
          {editable && (
            <Pressable accessibilityLabel={`${we.exercise.name} actions`} onPress={() => handlers.onMenu(we)} hitSlop={8}>
              <Ionicons name="ellipsis-horizontal" size={22} color="#E5E5E7" />
            </Pressable>
          )}
        </View>
        {we.note && <P className="text-sm text-[#eab308]">{we.note}</P>}
        <Rows we={we} last={lastByExercise.get(we.id) ?? []} bandNames={bandNames} editable={editable} h={handlers} />
        {editable && (
          <Pressable onPress={() => handlers.onAddSet(we)} className="flex-row items-center gap-1.5 h-9">
            <Ionicons name="add" size={18} color="#0A84FF" />
            <P className="text-[15px] text-primary">Set</P>
          </Pressable>
        )}
      </View>
    ))}
  </View>
);
```

`lastByExercise` is keyed by the **workout_exercise id**: the ghost source already resolved for that row (Step 3).

- [ ] **Step 3: `app/workout/[id].tsx`**

```tsx
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ActionSheetIOS, Alert, Platform, Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { EquipmentForm } from "../../src/components/equipment/EquipmentForm";
import { ExercisePicker } from "../../src/components/exercises/ExercisePicker";
import { P } from "../../src/components/P";
import { Field, toNumber } from "../../src/components/ui/Field";
import { ScreenHeader } from "../../src/components/ui/ScreenHeader";
import { Sheet } from "../../src/components/ui/Sheet";
import { CardHandlers, ExerciseCard } from "../../src/components/workout/ExerciseCard";
import { FinishSheet } from "../../src/components/workout/FinishSheet";
import { RestBar } from "../../src/components/workout/RestBar";
import { SetEditor } from "../../src/components/workout/SetEditor";
import { createEquipment, loadEquipment } from "../../src/db/equipment";
import { loadExercises } from "../../src/db/exercises";
import type { ExerciseKind, LoadStyle, SelectEquipment, SelectExercise } from "../../src/db/types";
import { deleteWorkout } from "../../src/db/workouts";
import {
  addSessionExercise, confirmSet, deleteSet, loadHistory, loadSession, SessionDetail, SessionExercise,
  skipSessionExercise, updateSessionExerciseNote, updateSet, updateWorkout, updateWorkoutBodyweight,
} from "../../src/db/workoutSession";
import { useEvent } from "../../src/hooks/EventContext";
import { pickLastEntry } from "../../src/workout/ghostValues";
import { afterConfirm } from "../../src/workout/restTimer";
import { clearRestTimer, startRestTimer } from "../../src/workout/restTimerStore";
import { sortLayout } from "../../src/workout/templateLayout";
import { SECTION_LABEL, SECTIONS } from "../../src/workout/labels";
import type { SetDraft } from "../../src/workout/types";

type Editing = { we: SessionExercise; setId?: string; draft: SetDraft | null };

export default function WorkoutScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { presets, reloadWorkoutStatus } = useEvent();
  const [detail, setDetail] = useState<SessionDetail | null>(null);
  const [lastByWe, setLastByWe] = useState<Map<string, SetDraft[]>>(new Map());
  const [bands, setBands] = useState<SelectEquipment[]>([]);
  const [exercises, setExercises] = useState<SelectExercise[]>([]);
  const [highlighted, setHighlighted] = useState<string | null>(null);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [addingBands, setAddingBands] = useState(false);
  const [picking, setPicking] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [noteFor, setNoteFor] = useState<{ we: SessionExercise; mode: "note" | "skip" } | null>(null);
  const [noteText, setNoteText] = useState("");

  const reload = useCallback(async () => {
    const d = await loadSession(id);
    setDetail(d);
    if (!d) return;
    const history = await loadHistory([...new Set(d.exercises.map(e => e.exerciseId))], d.workout.id);
    setLastByWe(
      new Map(d.exercises.map(we => [we.id, pickLastEntry(history.get(we.exerciseId) ?? [], d.workout.presetId)?.sets ?? []]))
    );
  }, [id]);

  useEffect(() => {
    reload();
  }, [reload]);

  // Also after coming back from the library, where "+ Exercise → Create" sends the user
  useFocusEffect(
    useCallback(() => {
      loadEquipment().then(setBands);
      loadExercises().then(setExercises);
    }, [])
  );

  const activeBands = bands.filter(b => !b.archived);
  const bandNames = useMemo(() => new Map(bands.map(b => [b.id, b.name])), [bands]);

  if (!detail) return <SafeAreaView className="flex-1 bg-background" />;
  const { workout } = detail;
  const editable = workout.status !== "cancelled";
  const isActive = workout.status === "active";
  const title = presets.find(p => p.id === workout.presetId)?.title ?? "Workout";
  const sorted = sortLayout(detail.exercises);

  const save = async (we: SessionExercise, draft: SetDraft, setId?: string) => {
    const loadStyle = we.exercise.loadStyle as LoadStyle;
    if (setId) {
      updateSet(setId, draft, loadStyle, workout.bodyweightKg);
    } else {
      confirmSet(we.id, draft, loadStyle, workout.bodyweightKg);
      if (isActive) {
        const next = afterConfirm(detail.exercises, we.id);
        setHighlighted(next.kind === "next" ? next.workoutExerciseId : null);
        if (next.kind === "timer") await startRestTimer(next.seconds, we.id, `Next: ${we.exercise.name}`);
        else await clearRestTimer();
      }
    }
    setEditing(null);
    reload();
  };

  const handlers: CardHandlers = {
    onConfirmGhost: (we, ghost) => save(we, ghost),
    onOpenRow: (we, row) => setEditing({ we, setId: row.setId, draft: row.draft }),
    onAddSet: we => setEditing({ we, draft: we.sets.length ? null : (lastByWe.get(we.id)?.[0] ?? null) }),
    onMenu: we => {
      const actions = ["Edit note", "Skip exercise", "Cancel"];
      const pick = (i: number) => {
        if (i === 0 || i === 1) {
          setNoteText(i === 0 ? (we.note ?? "") : "");
          setNoteFor({ we, mode: i === 0 ? "note" : "skip" });
        }
      };
      if (Platform.OS === "ios") ActionSheetIOS.showActionSheetWithOptions({ options: actions, cancelButtonIndex: 2 }, pick);
      else Alert.alert(we.exercise.name, undefined, [
        { text: actions[0], onPress: () => pick(0) },
        { text: actions[1], onPress: () => pick(1) },
        { text: actions[2], style: "cancel" },
      ]);
    },
  };

  // Group cards: consecutive members of one superset in one section share a card
  const cards: SessionExercise[][] = [];
  for (const we of sorted) {
    const prev = cards.at(-1);
    if (prev && we.supersetGroup && prev[0].supersetGroup === we.supersetGroup && prev[0].section === we.section) prev.push(we);
    else cards.push([we]);
  }

  const discard = () =>
    Alert.alert("Discard this workout?", "All its sets are deleted. The calendar event stays.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Discard",
        style: "destructive",
        onPress: async () => {
          await clearRestTimer();
          deleteWorkout(workout.id);
          reloadWorkoutStatus();
          router.back();
        },
      },
    ]);

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <ScreenHeader
        title={title}
        right={
          isActive ? (
            <Pressable onPress={() => setFinishing(true)} className="px-3.5 h-11 justify-center rounded-full bg-[#14532d]">
              <P className="text-base text-white" fontFamily="Rubik-SemiBold">Finish</P>
            </Pressable>
          ) : undefined
        }
      />
      <ScrollView contentContainerClassName="gap-3 px-5 pt-2 pb-10" keyboardShouldPersistTaps="handled">
        <View className="flex-row gap-2">
          <View className="flex-1">
            <Field
              label="Bodyweight kg"
              keyboardType="decimal-pad"
              defaultValue={workout.bodyweightKg?.toString() ?? ""}
              onEndEditing={async e => {
                await updateWorkoutBodyweight(detail, toNumber(e.nativeEvent.text));
                reload();
              }}
            />
          </View>
          <View className="flex-[2]">
            <Field
              label="Program"
              defaultValue={workout.programLabel ?? ""}
              onEndEditing={e => updateWorkout(workout.id, { programLabel: e.nativeEvent.text.trim() || null })}
            />
          </View>
        </View>

        {SECTIONS.map(section => {
          const sectionCards = cards.filter(c => c[0].section === section);
          if (!sectionCards.length) return null;
          return (
            <View key={section} className="gap-2">
              <P className="pt-3 text-[13px] uppercase tracking-wider text-[#a1a1a6]">{SECTION_LABEL[section]}</P>
              {sectionCards.map(members => (
                <ExerciseCard
                  key={members[0].id}
                  members={members}
                  lastByExercise={lastByWe}
                  bandNames={bandNames}
                  highlightedId={highlighted}
                  editable={editable}
                  handlers={handlers}
                />
              ))}
            </View>
          );
        })}

        <Field
          label="Session note"
          multiline
          defaultValue={workout.note ?? ""}
          onEndEditing={e => updateWorkout(workout.id, { note: e.nativeEvent.text.trim() || null })}
        />

        {editable && (
          <View className="flex-row gap-2.5">
            <Pressable onPress={() => setPicking(true)} className="flex-row items-center justify-center flex-1 gap-2 h-[52px] rounded-[14px] bg-[#2c2c2b]">
              <Ionicons name="add" size={18} color="#E5E5E7" />
              <P className="text-base">Exercise</P>
            </Pressable>
            {isActive && (
              <Pressable onPress={discard} className="items-center justify-center px-4 h-[52px] rounded-[14px] bg-[#3a2321]">
                <P className="text-base text-[#ff6961]">Discard</P>
              </Pressable>
            )}
          </View>
        )}
      </ScrollView>

      {isActive && <RestBar />}

      {editing && (
        <SetEditor
          visible
          title={editing.we.exercise.name}
          kind={editing.we.exercise.kind as ExerciseKind}
          perSide={editing.we.exercise.perSide}
          initial={editing.draft}
          bands={activeBands}
          onSave={draft => save(editing.we, draft, editing.setId)}
          onDelete={
            editing.setId
              ? () => {
                  deleteSet(editing.setId!);
                  setEditing(null);
                  reload();
                }
              : undefined
          }
          onClose={() => setEditing(null)}
          onAddBands={() => setAddingBands(true)}
        />
      )}

      <Sheet visible={addingBands} onClose={() => setAddingBands(false)}>
        <EquipmentForm
          onCancel={() => setAddingBands(false)}
          onSave={async input => {
            await createEquipment(input, Math.max(-1, ...bands.map(b => b.position)) + 1);
            setBands(await loadEquipment());
            setAddingBands(false);
          }}
        />
      </Sheet>

      <Sheet visible={picking} onClose={() => setPicking(false)} tall>
        <View className="h-[600px]">
          <ExercisePicker
            exercises={exercises}
            onPick={async e => {
              await addSessionExercise(workout.id, e.id, Math.max(-1, ...detail.exercises.filter(x => x.section === "main").map(x => x.position)) + 1);
              setPicking(false);
              reload();
            }}
            onCreate={() => {
              setPicking(false);
              router.push("/exercises");
            }}
          />
        </View>
      </Sheet>

      <Sheet visible={noteFor !== null} onClose={() => setNoteFor(null)}>
        <P className="text-xl" fontFamily="Rubik-SemiBold">
          {noteFor?.mode === "skip" ? `Skip ${noteFor.we.exercise.name}` : "Note"}
        </P>
        <Field
          label={noteFor?.mode === "skip" ? "Reason (optional)" : "Note"}
          value={noteText}
          onChangeText={setNoteText}
          autoFocus
          multiline
        />
        <Pressable
          onPress={async () => {
            if (!noteFor) return;
            if (noteFor.mode === "skip") await skipSessionExercise(noteFor.we.id, noteText);
            else await updateSessionExerciseNote(noteFor.we.id, noteText);
            setNoteFor(null);
            reload();
          }}
          className="items-center justify-center h-[52px] rounded-[14px] bg-primary"
        >
          <P className="text-base text-white" fontFamily="Rubik-SemiBold">Save</P>
        </Pressable>
      </Sheet>

      {finishing && (
        <FinishSheet
          detail={detail}
          onClose={() => setFinishing(false)}
          onFinished={async () => {
            await clearRestTimer();
            setFinishing(false);
            reloadWorkoutStatus();
            reload();
          }}
        />
      )}
    </SafeAreaView>
  );
}
```

Notes for the implementer:
- `+ Exercise`'s inline create sends the user to the library. The template editor already has inline create; this keeps the session screen smaller. To make it fully inline, render `ExerciseForm` in the same sheet the way `app/presets/[id].tsx` does.
- Finished sessions open in this same screen: `isActive` is false, so there's no Finish button, rest bar, ✓ ghosts or Discard. Sets, segments, notes and bodyweight stay editable, as the spec requires. Ghost rows still show (grey) and open the editor, and saving one adds a set.
- The back button leaves an active session running. The resume banner (Task 9) brings the user back.

- [ ] **Step 4: Typecheck** → clean once Task 8's `FinishSheet` exists. To check this task alone, temporarily stub `FinishSheet` as `export const FinishSheet = (_: any) => null;`.

- [ ] **Step 5: Device check (core loop)**

1. Give "Pull" a template with Pull-up (3 × 6–8, rest 120) and a superset A: Face pull on rings plus Band row (rest 90 on Band row).
2. Add a Pull event for today → open it → Start workout → enter bodyweight 80 → Start. The session screen opens with Main, the Pull-up card, and the A card holding both exercises.
3. With no history the rows show "—" and ✓ is disabled. Tap row 1 → editor → 8 reps, load 14 → Save set. The row turns white with "8 · +14 kg ✓", and the rest bar counts down from 2:00.
4. +30 s → 2:30. Skip → the bar is gone.
5. In the A card, confirm Face pull → no timer, and Band row is highlighted. Confirm Band row → the rest bar starts at 1:30.
6. Open Band row's editor → "Add your bands" (if no bands) → add one → the chip appears. Tap it to cycle through ×1, ×2 and off.
7. Lock the phone during a rest. The "Rest over" notification arrives at 0.
8. Kill the app mid-rest and reopen it. Through the banner (Task 9) or the event's **Resume**, the sets are intact and the bar shows the remaining time.

- [ ] **Step 6: Commit** (`feat(mobile): Add live workout session screen`, `Changelog: Feature`).

---

### Task 8: Finish flow

**Files:**
- Create: `mobile/src/components/workout/FinishSheet.tsx`

- [ ] **Step 1: `FinishSheet.tsx`**

```tsx
import Ionicons from "@expo/vector-icons/Ionicons";
import { differenceInMinutes } from "date-fns";
import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { finalCounts, finishWorkout, loadTemplateRefs, SessionDetail } from "../../db/workoutSession";
import { DiffLine, templateDiff } from "../../workout/templateDiff";
import { P } from "../P";
import { Sheet } from "../ui/Sheet";

const lineText = (line: DiffLine, name: (exerciseId: string) => string) =>
  line.type === "add"
    ? `Add ${name(line.exerciseId)} to template`
    : line.type === "remove"
      ? `Remove ${name(line.exerciseId)} from template`
      : `${name(line.exerciseId)}: ${line.from} → ${line.to} sets`;

export const FinishSheet = ({
  detail, onClose, onFinished,
}: { detail: SessionDetail; onClose: () => void; onFinished: () => void }) => {
  const [step, setStep] = useState<"summary" | "template">("summary");
  const [lines, setLines] = useState<DiffLine[]>([]);
  const [busy, setBusy] = useState(false);
  const current = detail;

  const name = (exerciseId: string) => current.exercises.find(e => e.exerciseId === exerciseId)?.exercise.name ?? "Exercise";
  const minutes = differenceInMinutes(new Date(), new Date(current.workout.startedAt));
  // Final statuses in memory; nothing is written until finishWorkout
  const counts = finalCounts(current);

  const finish = (chosen: DiffLine[]) => {
    if (busy) return; // a double tap would add template items twice
    setBusy(true);
    finishWorkout(current, chosen);
    onFinished();
  };

  const toTemplateStep = async () => {
    const template = current.workout.presetId != null ? await loadTemplateRefs(current.workout.presetId) : [];
    const diff = templateDiff(template, counts);
    if (diff.length === 0) return finish([]);
    setLines(diff);
    setStep("template");
  };

  return (
    <Sheet visible onClose={onClose} tall>
      {step === "summary" ? (
        <>
          <P className="text-xl" fontFamily="Rubik-SemiBold">Finish workout</P>
          <P className="text-[#a1a1a6]">{minutes} min</P>
          {current.exercises.map(we => {
            const c = counts.find(x => x.id === we.id)!;
            const skipped = c.status === "skipped";
            return (
              <View key={we.id} className="flex-row justify-between">
                <P className="flex-1 text-[17px]" style={{ opacity: skipped ? 0.5 : 1 }}>{we.exercise.name}</P>
                <P className="text-[17px] text-[#a1a1a6]">{skipped ? "skipped" : `${c.workSets}${we.plannedSets ? ` / ${we.plannedSets}` : ""} sets`}</P>
              </View>
            );
          })}
          {current.workout.note && <P className="text-[#a1a1a6]">{current.workout.note}</P>}
          <Pressable onPress={toTemplateStep} className="items-center justify-center h-[52px] rounded-[14px] bg-[#14532d]">
            <P className="text-base text-white" fontFamily="Rubik-SemiBold">Finish</P>
          </Pressable>
        </>
      ) : (
        <>
          <P className="text-xl" fontFamily="Rubik-SemiBold">Update the template?</P>
          {lines.map((line, i) => (
            <Pressable
              key={i}
              onPress={() => setLines(ls => ls.map((l, j) => (j === i ? { ...l, checked: !l.checked } : l)))}
              className="flex-row items-center gap-3 min-h-[48px]"
            >
              <Ionicons name={line.checked ? "checkbox" : "square-outline"} size={24} color={line.checked ? "#0A84FF" : "#8e8e93"} />
              <P className="flex-1 text-[17px]">{lineText(line, name)}</P>
            </Pressable>
          ))}
          <Pressable
            onPress={() => finish(lines)}
            className="items-center justify-center h-[52px] rounded-[14px] bg-primary"
          >
            <P className="text-base text-white" fontFamily="Rubik-SemiBold">Done</P>
          </Pressable>
        </>
      )}
    </Sheet>
  );
};
```

Closing the sheet at either step writes nothing: the session stays `active` with every exercise as it was, and the user can keep logging. Skips are written only inside `finishWorkout`'s transaction (spec: "at finish").

- [ ] **Step 2: Typecheck** → clean (remove the Task 7 stub if you used one).

- [ ] **Step 3: Device check**

1. In the Pull session from Task 7, add a 4th work set to Pull-up. Skip Band row. Add an exercise "Bicep curl" and log 2 sets.
2. Finish → the summary shows the minutes and "Pull-up 4 / 3 sets", with "Band row" marked skipped → Finish.
3. The checklist shows "Add Bicep curl to template" ☑, "Remove Band row from template" ☐ and "Pull-up: 3 → 4 sets" ☐. Tick the third → Done.
4. Open the template editor: Bicep curl is under Main with 2 sets, Pull-up has 4 sets, and Band row is still there.
5. Repeat with a session that matches the template exactly. Finish ends it immediately, with no checklist.

- [ ] **Step 4: Commit** (`feat(mobile): Add workout finish summary and template update`, `Changelog: Feature`).

---

### Task 9: Calendar: resume banner and ✓ mark

**Files:**
- Create: `mobile/src/components/workout/ResumeBanner.tsx`
- Modify: `mobile/app/(tabs)/index.tsx`, `mobile/src/components/calendar/CalendarEvent.tsx`

- [ ] **Step 1: `ResumeBanner.tsx`**

```tsx
import { useFocusEffect, router } from "expo-router";
import { format } from "date-fns";
import React, { useCallback, useState } from "react";
import { AppState, Pressable, View } from "react-native";
import type { SelectWorkout } from "../../db/types";
import { getActiveWorkout } from "../../db/workoutSession";
import { useEvent } from "../../hooks/EventContext";
import { resumeState } from "../../workout/sessionResume";
import { P } from "../P";

export const ResumeBanner = () => {
  const { presets, workoutStatus } = useEvent();
  const [active, setActive] = useState<SelectWorkout | null>(null);

  useFocusEffect(
    useCallback(() => {
      getActiveWorkout().then(setActive);
      const sub = AppState.addEventListener("change", s => s === "active" && getActiveWorkout().then(setActive));
      return () => sub.remove();
    }, [workoutStatus])
  );

  const state = resumeState(active, new Date());
  if (!active || !state) return null;
  const title = presets.find(p => p.id === active.presetId)?.title ?? "Workout";

  return (
    <View className="flex-row items-center gap-3 px-4 py-3 mx-3 mb-2 rounded-[18px]" style={{ backgroundColor: state.unfinished ? "#3a2a12" : "#1f2a3a" }}>
      <P className="flex-1 text-[15px]">
        {title} · {state.unfinished ? "unfinished" : `started ${format(active.startedAt, "HH:mm")}`}
      </P>
      <Pressable onPress={() => router.push(`/workout/${active.id}`)} className="px-3.5 h-9 justify-center rounded-full bg-primary">
        <P className="text-[15px] text-white" fontFamily="Rubik-SemiBold">{state.unfinished ? "Open" : "Resume"}</P>
      </Pressable>
    </View>
  );
};
```

The spec's banner reads "Resume / Finish". Both live on the session screen, so one button opens it, labelled "Resume", or "Open" when the session is unfinished, and the Finish button sits in that screen's header.

- [ ] **Step 2: Mount it** in `app/(tabs)/index.tsx` between `<DynamicHeader … />` and `<MonthPager … />`: `<ResumeBanner />`.

- [ ] **Step 3: ✓ on finished events** (`CalendarEvent.tsx`)

```tsx
import Ionicons from "@expo/vector-icons/Ionicons";
import { useEvent } from "../../hooks/EventContext";
// …
export const CalendarEvent = ({ id, color, title, onPress }: Props) => {
  const { workoutStatus } = useEvent();
  const textColor = color === "#eab308" ? "#121212" : "#FFFFFF";
  const done = workoutStatus.get(id) === "finished";
  return (
    <Pressable /* unchanged props */ className={clsx("px-[0.3rem] rounded-md mb-1 justify-center items-center flex-row gap-0.5")}>
      {done && <Ionicons name="checkmark" size={12} color={textColor} />}
      <P className="text-sm" fontFamily="Rubik-Medium" style={{ color: textColor }}>{title}</P>
    </Pressable>
  );
};
```

`CalendarDay` is `React.memo`, but `CalendarEvent` reads the context itself, so it re-renders when `workoutStatus` changes.

- [ ] **Step 4: Typecheck + all tests** (`npx tsc --noEmit && npx jest --watchAll=false`) → clean.

- [ ] **Step 5: Device check** (the spec's §6 manual list)

1. Start a workout, go back to the calendar → the banner shows "Pull · started HH:mm · Resume". Resume reopens the session.
2. Kill the app mid-session and reopen → the banner is there, and the sets and rest bar are intact.
3. In Drizzle Studio, set the active workout's `startedAt` to 7 h ago and reopen the app → the banner says "unfinished".
4. Finish → the banner is gone, and the event shows a ✓.
5. Delete that event → the session row stays (`eventId` null in Drizzle Studio). Delete the Pull preset → it's archived (plan 1 rule).
6. On an event → Didn't train → "sick" → the modal shows "Didn't train: sick", with no Start button.
7. Save a backup and restore it during a rest → the rest bar disappears, and an active workout in the file shows the banner.

- [ ] **Step 6: Commit** (`feat(mobile): Show active and finished workouts on the calendar`, `Changelog: Feature`).

---

## Self-review against the spec

| Spec §4 item | Task |
|---|---|
| Event modal: Start / Resume / View / Didn't train; preset by `presetId`, title fallback | 2 (`resolveEventPreset`), 5 |
| Start sheet with bodyweight + program prefills; template copied into rows | 3 (`loadStartDefaults`, `startWorkout`), 5 |
| Only one active session | 5 (`ensureNoActiveWorkout`) |
| Sections, superset cards, carried note, target text | 2 (`planFromTemplate`), 7 |
| Ghost values: finished only, has sets, same preset preferred, extras repeat last | 1, 3 (`loadHistory`), 7 |
| ✓ confirms the ghost with today's bodyweight; row tap opens the editor (stepper, load, bands, side, segments, warm-up) | 6, 7 |
| Card actions: + set, edit/delete set, skip with reason, note; screen: + exercise, finish, discard | 7 |
| Rest timer: superset rule, no rest → none, +30 s, Skip, next ✓ cancels it (startRestTimer clears first), notification, foreground vibrate on any screen (RestTimerWatcher), kv restore, `data.type = "rest"` | 2, 4, 7 |
| Writes immediately; banner with 6 h "unfinished" | 3, 9 |
| Finish: summary, skip rule (written only at finish), checklist defaults, apply, ✓ on calendar | 2, 3, 8, 9 |
| Finished sessions editable; bodyweight edit recomputes totals | 3, 7 |
| §3 Start now, §2 Add your bands | 5, 7 |
