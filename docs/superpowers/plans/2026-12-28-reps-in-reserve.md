# Reps in Reserve Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers-extended-cc:subagent-driven-development (if subagents available) or superpowers-extended-cc:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** After each work set, a one-tap "How many more could you have done?" (holds: seconds scaled to the hold) is
stored on the set. It shows on the set, prefills the finish page's 1–10 and feeds the Plan's clean check. A card that
turns done stays open until a set in another card is ticked.

**Architecture:**
- **Pure logic:** a module `workout/reserve.ts` holds the rules: which sets ask, hold steps, labels and the RPE
  from answers.
- **Data:** one nullable column, `workout_set.reserve` (0–3). Backup, Plan sessions and progress sets carry it.
- **UI:** a `ReserveChips` component is used by the set row (the question under the set just ticked) and by the
  long-press sheet. The workout screen owns which set is asking and which done cards are held open.

**Tech Stack:**
- Expo / React Native
- expo-router
- NativeWind
- drizzle on expo-sqlite
- jest-expo, with plain jest tests and no React Native Testing Library

**Spec:** `docs/superpowers/specs/2026-12-28-reps-in-reserve-design.md`. Read it first; it is the source of truth.

**Conventions:**
- Run every command from `mobile/`.
- Tests: `npx jest <path>`. Types: `npx tsc --noEmit`. Format changed files with `npx prettier --write <files>`.
- There is no eslint config in the project; skip eslint.
- **Do not commit.** The controller commits once at the end, through the user (`/commit` skill).
- No per-task reviews; one review after all tasks.
- Comments in this codebase explain *why*, in plain sentences. Match the surrounding style.
- The PreToolUse hook asks for the `design-library` skill before UI edits. Invoke it before Tasks 5–7.

---

### Task 1: The `reserve` column, migration, db write and backup

**Files:**
- Modify: `mobile/src/db/schema.ts:203-222` (`workoutSetsTable`)
- Create (generated): `mobile/src/drizzle/0074_set_reserve.sql`, and updates to `mobile/src/drizzle/meta/_journal.json`,
  a new `mobile/src/drizzle/meta/0074_snapshot.json`, and `mobile/src/drizzle/migrations.js`
- Modify: `mobile/src/backup/backup.ts:399-413` (the workout set parser)
- Modify: `mobile/src/db/workoutSession.ts:737` (add `setSetReserve` after `setSetRest`)
- Test: `mobile/src/backup/__tests__/backup.test.ts`
- Create: `mobile/src/db/__tests__/setReserveDb.test.ts`

- [ ] **Step 1: Write the failing backup test.** In `backup.test.ts`, add `reserve: 2,` to the `s1` fixture
  (after `settings: null,`, around line 230). Then add this test after "keeps a set's rest…" (around line 359):

```ts
  it("keeps a set's reserve, and reads older sets without one as null", () => {
    const { reserve: _r, ...oldSet } = workoutData.workoutSets[0];
    const current = parseBackup(JSON.stringify(createBackup([event], [preset], now, workoutData)))
      .workoutSets[0];
    const old = parseBackup(
      JSON.stringify(
        createBackup([event], [preset], now, {
          ...workoutData,
          workoutSets: [oldSet as (typeof workoutData.workoutSets)[number]],
        })
      )
    ).workoutSets[0];

    expect(current.reserve).toBe(2);
    expect(old.reserve).toBeNull();
  });
```

- [ ] **Step 2: Run it and see it fail.** `npx jest src/backup/__tests__/backup.test.ts`. Expected: a type error
  that `reserve` is not on `SelectWorkoutSet`, or `current.reserve` is undefined.

- [ ] **Step 3: Add the column.** In `schema.ts`, after `settings: text(),` in `workoutSetsTable`:

```ts
  // How many more reps the set had left (0, 1, 2, 3 = "3+"); for a hold, the same chip index, the
  // seconds shown come from the time held (workout/reserve). Null when not answered
  reserve: int(),
```

- [ ] **Step 4: Generate the migration.** `npx drizzle-kit generate --name set_reserve`. Expected: a new
  `src/drizzle/0074_set_reserve.sql` containing `ALTER TABLE \`workout_set\` ADD \`reserve\` integer;`, plus
  journal, snapshot and `migrations.js` changes. Open the SQL and check it has only that line.

- [ ] **Step 5: Read it in backups.** In `backup.ts`'s workout set parser, after the `settings` line (around 412):

```ts
    // Absent from backups made before reps in reserve (spec 33)
    reserve: num(r.reserve),
```

- [ ] **Step 6: Fix the fixtures.** `npx tsc --noEmit`. Add `reserve: null,` to every `SelectWorkoutSet` or
  `LoggedSet` literal it flags, in tests and in source. Repeat until it's clean.

- [ ] **Step 7: Write the failing db test.** Create `setReserveDb.test.ts`, following `setRestDb.test.ts`:

```ts
import { describe, expect, it, jest } from "@jest/globals";
import { eq } from "drizzle-orm";
import { db } from "../../../app/_layout";
import { setSetReserve } from "../workoutSession";
import { workoutSetsTable } from "../schema";

// The app's database, swapped for an in-memory one with every migration run
jest.mock("../../../app/_layout", () => ({ db: require("../testing/memoryDb").memoryDb() }));
jest.mock("../../sync/upload", () => ({ markDataChanged: () => {} }));
jest.mock("expo-crypto", () => ({ randomUUID: () => require("crypto").randomUUID() }));

const reserveOf = (id: string) =>
  db.select().from(workoutSetsTable).where(eq(workoutSetsTable.id, id)).get()?.reserve;

describe("setSetReserve", () => {
  it("starts unanswered, stores an answer, and clears it with null", () => {
    db.insert(workoutSetsTable)
      .values({ id: "s1", workoutExerciseId: "we1", position: 0, completedAt: "2026-12-28T10:00:00.000Z" })
      .run();
    expect(reserveOf("s1")).toBeNull();
    setSetReserve("s1", 2);
    expect(reserveOf("s1")).toBe(2);
    setSetReserve("s1", null);
    expect(reserveOf("s1")).toBeNull();
  });
});
```

  Run `npx jest src/db/__tests__/setReserveDb.test.ts`. Expected: FAIL, `setSetReserve` is not exported.

- [ ] **Step 8: Add the db write.** In `workoutSession.ts`, after `setSetRest`:

```ts
/** A logged set's reps in reserve (spec 33), 0–3; null clears it */
export const setSetReserve = (setId: string, reserve: number | null) => {
  db.update(workoutSetsTable).set({ reserve }).where(eq(workoutSetsTable.id, setId)).run();
  markDataChanged();
};
```

- [ ] **Step 9: Run the tests.** `npx jest src/backup src/db/__tests__/setReserveDb.test.ts`. Expected: PASS.

---

### Task 2: Pure rules in `workout/reserve.ts`

**Files:**
- Create: `mobile/src/workout/reserve.ts`
- Modify: `mobile/src/workout/progression.ts:81` (`reached` takes only the segments it reads)
- Test: `mobile/src/workout/__tests__/reserve.test.ts`

- [ ] **Step 1: Write the failing tests.** Create `reserve.test.ts`:

```ts
import { describe, expect, it } from "@jest/globals";
import {
  asksReserve,
  holdStep,
  reserveChip,
  reserveLabel,
  reserveQuestion,
  rpeFromReserve,
} from "../reserve";

describe("asksReserve", () => {
  const work = { warmup: false, skipped: false };
  it("asks on work sets of reps and holds outside the Warm-up section", () => {
    expect(asksReserve(work, "reps", "main")).toBe(true);
    expect(asksReserve(work, "time", "accessory")).toBe(true);
  });
  it("never asks on warm-ups, skips, the Warm-up section, durations or runs", () => {
    expect(asksReserve({ ...work, warmup: true }, "reps", "main")).toBe(false);
    expect(asksReserve({ ...work, skipped: true }, "reps", "main")).toBe(false);
    expect(asksReserve(work, "time", "warmup")).toBe(false);
    expect(asksReserve(work, "duration", "main")).toBe(false);
    expect(asksReserve(work, "distance", "main")).toBe(false);
  });
});

describe("holdStep", () => {
  it("is a sixth of the hold, whole seconds, at least 1", () => {
    expect(holdStep(5)).toBe(1);
    expect(holdStep(12)).toBe(2);
    expect(holdStep(30)).toBe(5);
    expect(holdStep(60)).toBe(10);
    expect(holdStep(0)).toBe(1);
  });
});

describe("reserveChip and reserveLabel", () => {
  it("counts reps, with 3 as 3+", () => {
    expect([0, 1, 2, 3].map(v => reserveChip("reps", 0, v))).toEqual(["0", "1", "2", "3+"]);
    expect(reserveLabel("reps", 0, 2)).toBe("2 left");
  });
  it("scales a hold's chips to the time held", () => {
    expect([0, 1, 2, 3].map(v => reserveChip("time", 5, v))).toEqual(["0 s", "1 s", "2 s", "3 s+"]);
    expect([0, 1, 2, 3].map(v => reserveChip("time", 30, v))).toEqual(["0 s", "5 s", "10 s", "15 s+"]);
    expect(reserveLabel("time", 60, 1)).toBe("10 s left");
  });
});

describe("reserveQuestion", () => {
  it("asks reps for reps and time for holds", () => {
    expect(reserveQuestion("reps")).toBe("How many more could you have done?");
    expect(reserveQuestion("time")).toBe("How much longer could you have held?");
  });
});

describe("rpeFromReserve", () => {
  it("averages 10 minus each answer, rounding half up", () => {
    expect(rpeFromReserve([3, 2, 1, 0])).toBe(9);
    expect(rpeFromReserve([2, 2])).toBe(8);
  });
  it("skips unanswered sets and is null with no answers", () => {
    expect(rpeFromReserve([null, 3])).toBe(7);
    expect(rpeFromReserve([null])).toBeNull();
    expect(rpeFromReserve([])).toBeNull();
  });
});
```

- [ ] **Step 2: Run them and see them fail.** `npx jest src/workout/__tests__/reserve.test.ts`. Expected: FAIL,
  cannot find module `../reserve`.

- [ ] **Step 3: Write the module.** Create `reserve.ts`:

```ts
import type { ExerciseKind } from "../db/types";
import { reached } from "./progression";
import type { SegmentDraft } from "./types";

/**
 * Reps in reserve (spec 33): after a work set, "How many more could you have done?". The answer is
 * the chip's index, 0–3, where 3 means "3 or more"; a hold uses the same index, and its seconds
 * come from the time held, so one 5 s step isn't asked of a 5 s front lever.
 */
export const RESERVE_VALUES = [0, 1, 2, 3] as const;

/** Red to green, as the effort colours run (rpe.ts): nothing left is red */
export const RESERVE_COLORS = ["#FF453A", "#FF9F0A", "#C9C93A", "#30D158"] as const;

/** Work sets of reps and holds ask; warm-ups, the Warm-up section, durations and runs never do */
export const asksReserve = (
  set: { warmup: boolean; skipped: boolean },
  kind: ExerciseKind,
  section: string
) => !set.warmup && !set.skipped && section !== "warmup" && (kind === "reps" || kind === "time");

/** A hold's step: a sixth of the time held, whole seconds, at least 1 */
export const holdStep = (heldSeconds: number) => Math.max(1, Math.round(heldSeconds / 6));

/** The time a hold set held: its weaker side for a per-side set, as the Plan reads it */
export const heldSeconds = (segments: SegmentDraft[]) => reached({ segments }, "time");

export const reserveQuestion = (kind: ExerciseKind) =>
  kind === "time" ? "How much longer could you have held?" : "How many more could you have done?";

/** One chip's text: "2", "3+", or for a hold "10 s", "15 s+" */
export const reserveChip = (kind: ExerciseKind, held: number, value: number) => {
  const amount = kind === "time" ? `${value * holdStep(held)} s` : `${value}`;
  return value === 3 ? `${amount}+` : amount;
};

/** On a logged set: "2 left", "10 s left" */
export const reserveLabel = (kind: ExerciseKind, held: number, value: number) =>
  `${reserveChip(kind, held, value)} left`;

/**
 * The finish page's effort from the answers: 10 minus each, averaged and rounded, so 3+ counts as 7.
 * Null when no set was answered.
 */
export const rpeFromReserve = (values: (number | null | undefined)[]) => {
  const answered = values.filter((v): v is number => v != null);
  if (!answered.length) return null;
  return Math.round(answered.reduce((sum, v) => sum + (10 - v), 0) / answered.length);
};
```

- [ ] **Step 4: Let `reached` take only segments.** In `progression.ts:81`, change the signature to
  `export const reached = (set: Pick<SetDraft, "segments">, kind: ExerciseKind) => {`. The body is unchanged.

- [ ] **Step 5: Run the tests and types.** `npx jest src/workout/__tests__/reserve.test.ts` passes, and
  `npx tsc --noEmit` is clean.

---

### Task 3: The Plan's clean check

**Files:**
- Modify: `mobile/src/workout/loadPlan.ts:24-28` (`STOP_SHORT_WHY`), `:51` (`PlanSession.sets`), `:110-115` (`cleanSession`)
- Modify: `mobile/src/db/loadPlans.ts:303-307` (the session `.map`)
- Modify: `docs/superpowers/specs/2026-12-22-tendon-load-plan-design.md:74-85` ("A clean session")
- Test: `mobile/src/workout/__tests__/loadPlan.test.ts` (`describe("cleanSession")`, line 59)

- [ ] **Step 1: Write the failing tests.** Inside `describe("cleanSession")`:

```ts
  it("fails a session with a set answered 0 more, at or below the load", () => {
    const at = [{ loadKg: 8, reached: 10, tags: [], reserve: 0 }];
    const below = [
      { loadKg: 8, reached: 10, tags: [], reserve: 2 },
      { loadKg: 6, reached: 10, tags: [], reserve: 0 },
    ];
    expect(cleanSession(session("2026-12-02", { sets: at }), 8)).toBe(false);
    expect(cleanSession(session("2026-12-02", { sets: below }), 8)).toBe(false);
  });
  it("passes unanswered sets and answers above 0", () => {
    const sets = [
      { loadKg: 8, reached: 10, tags: [], reserve: null },
      { loadKg: 8, reached: 10, tags: [], reserve: 1 },
    ];
    expect(cleanSession(session("2026-12-02", { sets }), 8)).toBe(true);
  });
```

- [ ] **Step 2: Run them and see them fail.** `npx jest src/workout/__tests__/loadPlan.test.ts`. Expected: a type
  error on `reserve`, or the first test fails.

- [ ] **Step 3: Implement.** In `loadPlan.ts`:
  - **`PlanSession.sets` type:** `sets: { loadKg: number; reached: number; tags: string[]; reserve?: number | null }[];`
    Update the comment above it to mention the answer.
  - **`cleanSession` last line:**
    ```ts
      // A set with nothing left (spec 33) holds the step like a failed tag, at any load
      return !s.sets.some(x => x.reserve === 0 || x.tags.some(t => BAD_TAGS.includes(tagBase(t))));
    ```
  - **`STOP_SHORT_WHY`:** replace "A missed rep or a failed tag holds the next step." with "A missed rep, a failed
    tag or a set with 0 left holds the next step."

- [ ] **Step 4: Pass it from the db.** In `loadPlans.ts`, add `reserve: s.reserve,` to the object in the `.map`
  (after `tags: parseTags(s.tags),`).

- [ ] **Step 5: Update the tendon spec.** In "A clean session", add a third bullet: "no work set of the exercise is
  answered 0 in reps in reserve (spec 33, `2026-12-28-reps-in-reserve-design.md`); unanswered sets pass." Add it
  after the tags bullet.

- [ ] **Step 6: Run the tests and types.** `npx jest src/workout/__tests__/loadPlan.test.ts src/db` passes, and
  `npx tsc --noEmit` is clean.

---

### Task 4: The progress context line

**Files:**
- Modify: `mobile/src/workout/progress/types.ts:7-30` (`ProgressSet`)
- Modify: `mobile/src/db/progressHistory.ts:39` (select) and `:84` (map)
- Modify: `mobile/src/workout/progress/context.ts:11-24` (`sessionContext`)
- Test: `mobile/src/workout/progress/__tests__/context.test.ts`

- [ ] **Step 1: Write the failing tests.** In `describe("sessionContext")`:

```ts
  it("adds the best set's reps in reserve after the effort", () => {
    const segments = [{ kind: "full", side: "both", reps: 8, seconds: null, loadKg: 10, bands: [] }];
    expect(sessionContext({ readiness: 2, rpe: 8, tags: "[]", restSec: 45, reserve: 2, segments }))
      .toBe("Tired · Effort 8/10 · 2 left · 45 s rest");
  });
  it("scales a hold's reserve to its time", () => {
    const segments = [{ kind: "full", side: "both", reps: null, seconds: 30, loadKg: null, bands: [] }];
    expect(sessionContext({ reserve: 1, segments })).toBe("5 s left");
  });
```

  If the segment literals don't type, add `as const` to `kind` and `side`.

- [ ] **Step 2: Run them and see them fail.** `npx jest src/workout/progress/__tests__/context.test.ts`.
  Expected: FAIL.

- [ ] **Step 3: Carry it.**
  - **`types.ts`:** after `restSec?: number | null;`, add `reserve?: number | null;` and widen the comment above to
    "the set's tags JSON, rest and reps in reserve".
  - **`progressHistory.ts`:** add `reserve: workoutSetsTable.reserve,` after `restSec: workoutSetsTable.restSec,` in
    the select, and `reserve: r.reserve,` after `restSec: r.restSec,` in the map.

- [ ] **Step 4: Show it.** In `context.ts`, import `heldSeconds` and `reserveLabel` from `"../reserve"` and
  `SegmentDraft` from `"../types"`. Then:

```ts
export const sessionContext = (
  best: Pick<ProgressSet, "readiness" | "rpe" | "tags" | "restSec" | "reserve"> & {
    segments?: SegmentDraft[];
  }
): string | null => {
  const tags = parseSetTags(best.tags).tags.filter(t =>
    (FEEL_TAGS as readonly string[]).includes(t)
  );
  // A set with no reps is a hold: its reserve is in seconds. ProgressSet has no kind; use one if it gets it
  const segments = best.segments ?? [];
  const hold = segments.length > 0 && segments.every(s => s.reps == null);
  const reserve =
    best.reserve != null
      ? reserveLabel(hold ? "time" : "reps", hold ? heldSeconds(segments) : 0, best.reserve)
      : null;
  const parts = [
    readinessLevel(best.readiness ?? null)?.label,
    best.rpe != null ? `Effort ${best.rpe}/10` : null,
    reserve,
    ...tags.map(t => TAG_LABEL[t]),
    best.restSec != null ? `${best.restSec} s rest` : null,
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : null;
};
```

  Update the doc comment's example to "Tired · Effort 8/10 · 2 left · Hard · 45 s rest". The only caller
  (`src/components/progress/ExerciseProgress.tsx:235`) passes a whole `ProgressSet`, so it needs no change.

- [ ] **Step 5: Run the tests and types.** `npx jest src/workout/progress` passes, and `npx tsc --noEmit` is clean.

---

### Task 5: The question under the ticked set, and done cards held open

Invoke the `design-library` skill first.

**Files:**
- Create: `mobile/src/components/workout/ReserveChips.tsx`
- Modify: `mobile/src/components/workout/ExerciseCard.tsx`: `CardHandlers` (:112), `SetRow` props (:542) and body
  (:740-1035), the card's props (:1680, :1715) and its `<SetRow>` (:2015)
- Modify: `mobile/app/workout/[id].tsx`: state (near :650), the section `holding` set (:1761-1769), the done
  effect (:1806-1820), `save` (:2047-2090),
  `toggle` (:2811), handlers (:2507, :2593), `<ExerciseCard>` (:3161)

- [ ] **Step 1: Check the db write.** `setSetReserve` comes from Task 1; nothing to do here.

- [ ] **Step 2: Write `ReserveChips`.** Create `ReserveChips.tsx`: the question and four lipped chips in one row.
  The picked chip is filled in its colour, and the others get a faint tint of it. Tapping the picked chip clears it.

```tsx
import React from "react";
import { Pressable, View } from "react-native";
import type { ExerciseKind } from "../../db/types";
import { RESERVE_COLORS, RESERVE_VALUES, reserveChip, reserveQuestion } from "../../workout/reserve";
import { P } from "../P";
import { Lip } from "../ui/Lip";
import { tint } from "../ui/tint";

/**
 * "How many more could you have done?" with 0 / 1 / 2 / 3+ (a hold's in seconds). Under the set
 * just ticked, and in the long-press sheet. Tapping the picked chip clears the answer.
 */
export const ReserveChips = ({
  kind,
  held,
  value,
  onPick,
}: {
  kind: ExerciseKind;
  /** The set's time held, for a hold's chips; ignored for reps */
  held: number;
  value: number | null;
  onPick: (value: number | null) => void;
}) => (
  <View className="gap-1.5">
    <P className="text-[14px] text-[#d1d1d6]">{reserveQuestion(kind)}</P>
    <View className="flex-row gap-1.5">
      {RESERVE_VALUES.map(v => {
        const color = RESERVE_COLORS[v];
        const picked = value === v;
        const text = reserveChip(kind, held, v);
        return (
          <Pressable
            key={v}
            className="flex-1"
            accessibilityRole="button"
            accessibilityState={{ selected: picked }}
            accessibilityLabel={`${text} left`}
            onPress={() => onPick(picked ? null : v)}
          >
            {({ pressed }) => (
              <Lip
                pressed={pressed}
                lip={3}
                sink={2}
                color={picked ? color : tint(color)}
                lipColor={picked ? `${color}99` : "#1f1f1e"}
                radius={9}
                height={38}
                faceClassName="items-center justify-center"
              >
                <P
                  className="text-[16px]"
                  fontFamily="Rubik-SemiBold"
                  style={{ color: picked ? "#000" : color }}
                >
                  {text}
                </P>
              </Lip>
            )}
          </Pressable>
        );
      })}
    </View>
  </View>
);
```

  `tint` is a private helper in `SetNoteSheet.tsx` (lines 33-46, with its `FACE` colour). Move both into a new
  `mobile/src/components/ui/tint.ts` and import it back into `SetNoteSheet.tsx`. Importing it from
  `SetNoteSheet` instead would make a cycle, because Task 6 has `SetNoteSheet` import `ReserveChips`. `Lip`'s `width` is optional
  (`Lip.tsx:41`), so the chip fills its flex-1 parent.

- [ ] **Step 3: Handlers and props on the card.**
  - **`CardHandlers`:**
    ```ts
      /** A chip under the set just ticked, or in its reserve label's row: the set's reps in reserve */
      onReserve: (setId: string, reserve: number | null) => void;
      /** Tap a set's "2 left": its chips open again */
      onAskReserve: (setId: string) => void;
    ```
  - **The card:** add a prop `askingSetId?: string | null` ("The set whose reps-in-reserve chips are open"). In the
    `<SetRow>` call at :2015, pass
    `asking={row.confirmed && !!askingSetId && we.sets[row.index]?.id === askingSetId}`.
  - **`SetRow`:** add the prop `asking?: boolean` ("The set was just ticked: its reps-in-reserve chips show under it").

- [ ] **Step 4: Render in `SetRow`.** Import `ReserveChips`, `asksReserve`, `heldSeconds`, `reserveLabel` and
  `RESERVE_COLORS`, plus `rowKind` from `../../workout/timedRows`. After `const latest = …` (around line 723):

```tsx
  // Reps in reserve (spec 33): this card's row kind, since a timed row is a hold whatever its exercise
  const reserveKind = rowKind(kind, we.timed);
  const asksHere = !!set && asksReserve(set, reserveKind, we.section);
  const held = set && reserveKind === "time" ? heldSeconds(toDraft(set).segments) : 0;
  const reserveText =
    asksHere && set!.reserve != null ? reserveLabel(reserveKind, held, set!.reserve) : null;
```

  - **The label:** change the tag/note line's condition to `labels.length > 0 || note || reserveText`. Before
    `{labels.map(…)}`, render the answer as its own chip:
    ```tsx
              {reserveText ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${reserveText}, change`}
                  disabled={!editable}
                  onPress={() => h.onAskReserve(set!.id)}
                  className="justify-center px-2 h-6 rounded-[7px]"
                  style={{ backgroundColor: `${RESERVE_COLORS[set!.reserve!]}2E` }}
                >
                  <P className="text-[13px]" fontFamily="Rubik-SemiBold" style={{ color: RESERVE_COLORS[set!.reserve!] }}>
                    {reserveText}
                  </P>
                </Pressable>
              ) : null}
    ```
  - **The chips:** just before `{bar && <GoalBar … />}`, add:
    ```tsx
          {asking && asksHere && editable && (
            // Under the set just ticked: one tap, or nothing; it closes on the next ✓
            <View className="pb-2.5 pl-11 pr-1">
              <ReserveChips
                kind={reserveKind}
                held={held}
                value={set!.reserve ?? null}
                onPick={v => h.onReserve(set!.id, v)}
              />
            </View>
          )}
    ```

- [ ] **Step 5: The workout screen's state.** In `[id].tsx`, next to `toggled` (:650):

```ts
  /** The set whose reps-in-reserve chips are open: the last one ticked that asks (spec 33) */
  const [askingSetId, setAskingSetId] = useState<string | null>(null);
  /** Cards that turned done during this visit: they stay open until a set in another card is ticked */
  const [heldOpen, setHeldOpen] = useState<Set<string>>(new Set());
```

- [ ] **Step 6: Hold fresh done cards open.** In the effect at :1806, after the `setToggled(…)` call, add:

```ts
    // Open until a set in another card is ticked, so the last set's reps-in-reserve chips stay in view
    setHeldOpen(h => new Set([...h, ...fresh.map(([id]) => id)]));
```

  Change the comment above the effect to "Confetti when a card becomes done during this visit; it stays open
  (heldOpen). Cards already done on open start collapsed."

- [ ] **Step 6b: Keep its section unfolded.** A section whose cards are all done folds into one summary row, and
  its cards aren't rendered then (`[id].tsx:3154`). Otherwise the last exercise of Main would vanish with its chips
  when the confetti ends. In the `holding` filter (:1764), add a third case:

```ts
          celebrating.has(c[0].id) ||
          heldOpen.has(c[0].id) ||
          (isActive && states.get(c[0].id) === "done" && !settled.has(c[0].id))
```

  Change the comment above it to "Held open: a card mid-confetti, held open since it turned done, or done since
  the last render (its confetti starts next)". `heldOpen` must be declared above this line (Step 5 puts it near
  :650, which is above).

- [ ] **Step 7: Ask and release in `save`.** In `save`'s `else` branch, right after
  `newId = confirmSet(…)`:

```ts
      const kind = rowKind(we.exercise.kind, we.timed);
      setAskingSetId(asksReserve({ ...draft, skipped: false }, kind, we.section) ? newId : null);
      // A ✓ in another card folds the cards held open since they turned done
      const cardId = cards.find(c => c.some(m => m.id === we.id))?.[0].id;
      setHeldOpen(h => (cardId && h.has(cardId) ? new Set([cardId]) : new Set()));
```

  Import `asksReserve` from `../../src/workout/reserve`, plus `rowKind` if it isn't imported yet. Leave the
  `updateSet` branch alone: editing a done set doesn't ask again.

- [ ] **Step 8: Fold a held-open card by tap.** Change `toggle` (:2811):

```ts
  const toggle = (id: string) => {
    // A card held open since it turned done folds on its first tap
    if (heldOpen.has(id)) {
      setHeldOpen(h => {
        const next = new Set(h);
        next.delete(id);
        return next;
      });
      return;
    }
    setToggled(t => {
      const next = new Set(t);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
```

- [ ] **Step 9: Wire the handlers and props.**
  - **Handlers** (next to `onEditRest`, :2586):
    ```ts
        onReserve: (setId, reserve) => {
          setSetReserve(setId, reserve);
          setAskingSetId(null);
          reload();
        },
        onAskReserve: setId => setAskingSetId(setId),
    ```
  - **`onUndoSet`** (:2593): also call `setAskingSetId(a => (a === setId ? null : a));`.
  - **`<ExerciseCard>`** (:3161):
    `collapsed={state !== "open" && !toggled.has(id) && !heldOpen.has(id)}` and `askingSetId={askingSetId}`.
    Update the comment above `collapsed` to "A done card stays open until a set in another card is ticked
    (heldOpen); its confetti bursts in the gutter".
  - **Imports:** add `setSetReserve` to the `workoutSession` import.

- [ ] **Step 10: Types and tests.** `npx tsc --noEmit` is clean and `npx jest` passes. Fix any other `CardHandlers`
  object that tsc flags as missing the two handlers, such as a read-only card: give it no-op handlers.

---

### Task 6: The long-press sheet's row

Invoke the `design-library` skill first, if it's not already loaded.

**Files:**
- Modify: `mobile/src/components/workout/SetNoteSheet.tsx:231-335` (`SetNoteSheet`)
- Modify: `mobile/app/workout/[id].tsx:3676-3698` (the `noting` sheet)

- [ ] **Step 1: Take an optional reserve.** In `SetNoteSheet`:
  - **The new prop:** `reserve?: { kind: ExerciseKind; held: number; value: number | null } | null;` with the
    comment "The set's reps in reserve (spec 33), when it asks; the chips show under How it felt".
  - **`onSave`:** becomes `(tags: SetTags, note: string, reserve: number | null) => void`.
  - **State:** `const [res, setRes] = useState(reserve?.value ?? null);`
  - **`changed`:** add `|| res !== (reserve?.value ?? null)`.
  - **The two `onSave(tags, note)` calls:** become `onSave(tags, note, res)`.
  - **Rendering:** in the headings map, after the chips' `</View>` and before the "How you did it" extras, add
    `{heading === "How it felt" && reserve && <ReserveChips kind={reserve.kind} held={reserve.held} value={res} onPick={setRes} />}`.
  - **Imports:** `ReserveChips`, and the `ExerciseKind` type from `../../db/types`.

- [ ] **Step 2: Pass it from the workout screen.** In the `noting` sheet:

```tsx
          reserve={(() => {
            const kind = rowKind(noting.we.exercise.kind, noting.we.timed);
            if (!asksReserve(noting.set, kind, noting.we.section)) return null;
            const held = kind === "time" ? heldSeconds(toDraft(noting.set).segments) : 0;
            return { kind, held, value: noting.set.reserve ?? null };
          })()}
          onSave={(tags, note, reserve) => {
            updateSetNote(noting.set, tags, note);
            if (reserve !== (noting.set.reserve ?? null)) setSetReserve(noting.set.id, reserve);
            setNotingSetId(null);
            reload();
          }}
```

  The `notingPlanned` sheet keeps its two-argument `onSave`; a planned row has no answer yet. Import `heldSeconds`.

- [ ] **Step 3: Types.** `npx tsc --noEmit` is clean.

---

### Task 7: The finish page prefill

**Files:**
- Modify: `mobile/src/components/workout/FinishPage.tsx:208-210`

- [ ] **Step 1: Prefill once.** Replace the two `useState(workout.rpe)` lines:

```tsx
  // No effort picked yet: the sets' reps in reserve pick it (spec 33), saved at once and changeable
  const [prefill] = useState(() =>
    workout.rpe != null
      ? null
      : rpeFromReserve(
          detail.exercises
            .filter(e => e.section !== "warmup")
            .flatMap(e => e.sets.filter(s => !s.warmup && !s.skipped).map(s => s.reserve))
        )
  );
  const [rpe, setRpe] = useState(workout.rpe ?? prefill);
  const [savedRpe, setSavedRpe] = useState(workout.rpe);
  // As the picker does (:654): write, then the calendar's effort and the badges re-read it
  useEffect(() => {
    if (prefill == null) return;
    updateWorkout(workout.id, { rpe: prefill }).then(() => {
      reloadWorkoutStatus();
      setSavedRpe(prefill);
    });
  }, []);
```

  Import `rpeFromReserve` from `../../workout/reserve`. `updateWorkout` is already imported (it's used at :655).
  `reloadWorkoutStatus` is declared lower down (:231), which is fine: the effect runs after render.

- [ ] **Step 2: Types and tests.** `npx tsc --noEmit` is clean and `npx jest` passes.

---

### Task 8: Verify on the phone

**Files:** none

- [ ] **Step 1: Run the whole suite.** `npx jest` and `npx tsc --noEmit` both pass. Run
  `npx prettier --write` on every changed file.
- [ ] **Step 2: Phone test.** Use the `run-impulse` skill, or the phone over adb with the dev app in front
  (`impulse.dev`; never tap the floating workout bubble).
  - **Rep set:** start a workout and tick a work set. The chips show under it. Tap 2: they close and the set
    shows "2 left".
  - **Not answering:** tick the next set without answering. The previous chips close, the new set's open, and
    nothing is stored for the unanswered one.
  - **Hold:** tick a hold, such as a 30 s plank. The chips read 0 s / 5 s / 10 s / 15 s+.
  - **Last set:** tick the last set of an exercise. Confetti plays and the card stays open with the chips. Tick a
    set in the next card: the done card folds.
  - **Folding by hand:** tap the held-open last card of Main. It folds, and the whole section folds into its summary
    row with it.
  - **Changing an answer:** tap "2 left" and the chips reopen; tap 2 again and it clears. Long-press a set: the
    sheet has the row under How it felt.
  - **Warm-up section:** a Warm-up section row never asks.
  - **Finish page:** finish the workout. The effort is already picked, matching the answers.
  - Take screenshots of the chips, the held-open card and the finish page for the report.
