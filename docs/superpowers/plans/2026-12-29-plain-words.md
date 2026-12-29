# Plain Words and Findable Features Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers-extended-cc:subagent-driven-development (if subagents available) or superpowers-extended-cc:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Plainer labels across Progress, warnings, workout, badges, settings and calendar; a next-workout nudge that
doesn't ask for a session the missed-day note says to leave skipped; and four entry points to features that were hard
to find (empty-day "+ Add", Away/Busy toggles, next week's drafts, body measurements).

**Architecture:** Mostly string edits in place. Two small pure functions carry the logic: `missedFamilies` (new file
`workout/progress/missedFamilies.ts`), passed into `nextWorkout` as a new `leaveOut` option by both callers, and
`weekRangeText` in `weeklyGuide.ts` for the goal sheet's ranges. The drafts row reuses `useWeekDrafts` for next week's
Monday and pages through a `goTo` the week pager hands to each page.

**Tech Stack:** Expo / React Native, TypeScript, NativeWind, date-fns, drizzle on expo-sqlite, Jest.

Spec: `docs/superpowers/specs/2026-12-29-plain-words-design.md` (roadmap 9, piece ⑤).

Commands run from `mobile/`: tests `npx jest <path>`, typecheck `npx tsc --noEmit -p .`. Commits: stage the listed
files, then commit with the `commit` skill (never a hand-written `git commit -m`). The messages given are the intended
ones: `type(scope): Capitalised subject` (3+ words), a short body, last line `Changelog: …`. No Co-authored-by line.
Don't push.

**Piece ① overlap:** the first-launch plan (`docs/superpowers/specs/2026-12-28-first-launch-design.md`) adds a `level`
argument to `loadNextNudge` and an early `null` when nothing is finished. Task 1 here only adds one `leaveOut:` line to
the `nextWorkout({...})` calls and a new file, so it merges cleanly before or after that work: keep both changes.

---

## Spec deviations

Checked against the code on `main` (aba19d62). Where the spec and the code disagree, the plan follows the code:

1. **Goal sheet title is already right.** `GoalSheet.tsx:61-63` already says "What are you training for?". Only
   the chip changes.
2. **The Next workout card already says "last 7 days".** `nextWhy` gives "3 of 12" + " pull sets in the last 7
   days…" (`nextWorkout.ts:279-282`), and the notification body says "… sets in the last 7 days." (`:310`). Wording
   item 9 needs no change and has no task.
3. **A lighter week isn't exactly "half the sets".** `SETS_PCT.deload` is 0.5 (`applyFix.ts:60`), but `scale`
   rounds up, always takes at least one set off and never goes below 1 (`applyFix.ts:103-107`): 3 sets become 2,
   1 set stays 1. It runs 7 days from its first workout (`:135-141`). The page says **"About half the sets for 7 days,
   same exercises"** (one constant, `LIGHTER_WEEK_EFFECT`, also used as the start card's effect line).
4. **The badge's streak isn't "every planned session done".** `noGapWeeks` (`achievements/weeks.ts:37-71`) also lets
   sick, injured, trip and busy days pass, counts any workout that day, and skips weeks with no planned training
   (they don't break the run). The rule reads **"Every planned session done, N weeks in a row. Sick and away days
   don't break it"**. The medal's own text, `sub: "week streak"` (`catalogue.ts:245`), also says streak; it becomes
   "weeks on plan" so the badge stops using the word.
5. **"Deload" appears in more places than the spec lists.** The start card button "Deload this week"
   (`copy.ts:328`), the running-fix label "Deload" (`copy.ts:284`), the workout lines "Deload week · half the sets"
   (`startCards.ts:161`) and "Deload · 2 sets" (`startCards.ts:233`) change too, so the word is gone from the
   warning flow. Line refs: the spec's `copy.ts:177` is `:178`. The "Deload taken" badge (`catalogue.ts:272`) stays:
   the spec doesn't list it.
6. **Away/Busy without a title would leave Add disabled.** The sheet's target is null without a picked routine
   or a typed title (`AddSheet.tsx:114-119`), and a routine's event ignores the toggles (`:158`). So turning a
   toggle on while the field is empty types "Trip" or "Busy" into it. That clears any picked routine, as typing
   does (`AddSheet.tsx:318-321`).
7. **"Legs / running" already has a subtitle.** It's generated: "Focus: Legs · Maintain: Vertical push, Horizontal
   push" (`GoalSheet.tsx:32-41`). The new description goes on a second line under it.

Gaps the spec leaves open, decided here:

- **What "missed" means for the nudge.** It's a routine day this week (Mon–Sun) before today with no workout, or one
  marked Didn't train, Sick or Injured, up to and including today. `loadPlannedSessions` already drops days with a
  workout and days made up later in the week (`plannedSessions.ts:45-50`). It folds the three marks into one
  `skipped` flag (`:13, :73`), so Sick and Injured count too, unlike the note. One marked ahead hasn't been missed yet.
- **A session's family** is the nudge family (`FAMILY_LABEL`, `nextWorkout.ts:16-22`) that holds most of its
  working sets. On a tie, every tied family is left out.
- **The mode sheet** (a suggestion card's ⋯, `ModeSheet.tsx:10-14`) gets the same range under each row, from the
  same function. The spec lists it among the places where the modes go unexplained.

---

## File structure

- Create `mobile/src/workout/progress/missedFamilies.ts`: `missedFamilies`, pure.
- Create `mobile/src/workout/progress/__tests__/missedFamilies.test.ts`.
- Modify `mobile/src/workout/progress/nextWorkout.ts`: `leaveOut` option.
- Modify `mobile/src/db/nextWorkout.ts`, `mobile/src/components/progress/NextWorkoutCard.tsx`: pass `leaveOut`.
- Modify `mobile/src/workout/progress/weeklyGuide.ts`: `weekRangeText`.
- Modify Progress: `WeekVolumeCard.tsx`, `GoalSheet.tsx`, `ModeSheet.tsx`, `RecordCards.tsx`, `BodyweightRow.tsx`
  (all in `mobile/src/components/progress/`).
- Modify warnings: `mobile/src/workout/guardrails/{deload,copy,startCards,empty}.ts`,
  `mobile/src/components/guardrails/WarningTopCard.tsx`.
- Modify workout, badges, settings: `mobile/app/workout/[id].tsx`, `mobile/src/components/workout/ExerciseMenuSheet.tsx`,
  `mobile/src/achievements/catalogue.ts`, `mobile/app/settings.tsx`.
- Modify calendar: `mobile/src/workout/trip.ts`, `mobile/src/components/calendar/addSheet/AddView.tsx`,
  `mobile/src/components/calendar/week/{MissedDayNote,WeekPage,WeekPager}.tsx`.
- Tests updated for old strings: `guardrails/__tests__/{copy,empty,deload,startCards}.test.ts`,
  `achievements/__tests__/catalogue.test.ts`, `workout/__tests__/trip.test.ts`, plus new cases in
  `progress/__tests__/{nextWorkout,weeklyGuide}.test.ts`.

---

### Task 1: The nudge leaves out a missed session's family

**Files:**
- Create: `mobile/src/workout/progress/missedFamilies.ts`
- Test: `mobile/src/workout/progress/__tests__/missedFamilies.test.ts`
- Modify: `mobile/src/workout/progress/nextWorkout.ts:76-96, 153-155`
- Test: `mobile/src/workout/progress/__tests__/nextWorkout.test.ts`
- Modify: `mobile/src/db/nextWorkout.ts:69-111`
- Modify: `mobile/src/components/progress/NextWorkoutCard.tsx:55-69`

- [ ] **Step 1: Write the failing test for `missedFamilies`**

Create `mobile/src/workout/progress/__tests__/missedFamilies.test.ts`:

```ts
process.env.TZ = "Europe/Tallinn";

import { describe, expect, it } from "@jest/globals";
import { missedFamilies } from "../missedFamilies";
import type { PlannedSession } from "../plannedVolume";
import type { ProgressExercise } from "../types";

const ex = (id: string, pattern: string): ProgressExercise => ({
  id,
  name: id,
  pattern,
  kind: "reps",
  perSide: false,
  loadStyle: "bodyweight",
});
const exercises = new Map(
  [
    ex("pullup", "vertical_pull"),
    ex("ringrow", "horizontal_pull"),
    ex("squat", "legs"),
    ex("dip", "vertical_push"),
    ex("wrist", "wrist_forearm"),
  ].map(e => [e.id, e])
);
const local = (y: number, m: number, d: number, h = 0) => new Date(y, m - 1, d, h);
const event = (start: Date, rows: [string, number][], skipped = false): PlannedSession => ({
  kind: "event",
  start: start.toISOString(),
  rows: rows.map(([exerciseId, sets]) => ({ exerciseId, sets })),
  presetId: 1,
  title: "Pull",
  ...(skipped ? { skipped: true } : {}),
});
const pull: [string, number][] = [
  ["pullup", 4],
  ["ringrow", 3],
];
// 2026-12-28 is a Monday; now is Wednesday noon
const now = local(2026, 12, 30, 12);

describe("missedFamilies", () => {
  it("gives the family of a day gone by with no workout", () => {
    expect(missedFamilies([event(local(2026, 12, 28, 18), pull)], exercises, now)).toEqual(
      new Set(["pull"])
    );
  });

  it("doesn't count today's sessions, last week's or a workout in progress", () => {
    const sessions: PlannedSession[] = [
      event(local(2026, 12, 30, 8), pull),
      event(local(2026, 12, 30, 18), pull),
      event(local(2026, 12, 27, 18), pull),
      { ...event(local(2026, 12, 29, 18), pull), kind: "active" },
    ];
    expect(missedFamilies(sessions, exercises, now)).toEqual(new Set());
  });

  it("counts one marked off up to today, not one marked off ahead", () => {
    expect(missedFamilies([event(local(2026, 12, 30, 18), pull, true)], exercises, now)).toEqual(
      new Set(["pull"])
    );
    expect(missedFamilies([event(local(2027, 1, 1, 18), pull, true)], exercises, now)).toEqual(
      new Set()
    );
  });

  it("gives the family most of the session's sets are in, each one on a tie", () => {
    const mon = local(2026, 12, 28, 18);
    const legsDay = event(mon, [
      ["squat", 6],
      ["pullup", 2],
    ]);
    const tie = event(mon, [
      ["squat", 3],
      ["dip", 3],
    ]);
    expect(missedFamilies([legsDay], exercises, now)).toEqual(new Set(["legs"]));
    expect(missedFamilies([tie], exercises, now)).toEqual(new Set(["legs", "push"]));
  });

  it("leaves out wrist work and exercises it doesn't know", () => {
    const mixed = event(local(2026, 12, 28, 18), [
      ["wrist", 6],
      ["gone", 4],
      ["pullup", 2],
    ]);
    expect(missedFamilies([mixed], exercises, now)).toEqual(new Set(["pull"]));
  });

  it("counts the family again from next Monday", () => {
    const missed = [event(local(2026, 12, 28, 18), pull)];
    expect(missedFamilies(missed, exercises, local(2027, 1, 4, 9))).toEqual(new Set());
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `npx jest src/workout/progress/__tests__/missedFamilies.test.ts`
Expected: FAIL, `Cannot find module '../missedFamilies'`.

- [ ] **Step 3: Write `missedFamilies`**

Create `mobile/src/workout/progress/missedFamilies.ts`:

```ts
import { addDays, startOfDay, startOfWeek } from "date-fns";
import { FAMILY_LABEL, type Family } from "./nextWorkout";
import type { PlannedSession } from "./plannedVolume";
import type { ProgressExercise } from "./types";
import { familyOf } from "./weekSuggestions";

const isFamily = (f: string | undefined): f is Family => !!f && f in FAMILY_LABEL;

/**
 * The families of this week's missed routine days, Monday to Sunday: a day gone by with no workout,
 * or one marked Didn't train, Sick or Injured up to today (one marked ahead hasn't been missed yet).
 * Days with a workout, or made up later in the week, never reach here (loadPlannedSessions). A
 * session's family is the one most of its working sets are in; a tie gives each. The next-workout
 * nudge leaves them out, so it doesn't ask to squeeze a missed session into the rest of the week,
 * which the missed-day note says not to do. From next Monday they count again.
 */
export const missedFamilies = (
  sessions: readonly PlannedSession[],
  exercises: Map<string, ProgressExercise>,
  now: Date
): Set<Family> => {
  const monday = startOfWeek(now, { weekStartsOn: 1 }).getTime();
  const today = startOfDay(now).getTime();
  const tomorrow = addDays(startOfDay(now), 1).getTime();
  const out = new Set<Family>();
  for (const s of sessions) {
    if (s.kind !== "event") continue;
    const t = Date.parse(s.start);
    if (t < monday || t >= (s.skipped ? tomorrow : today)) continue;
    const sets = new Map<Family, number>();
    for (const r of s.rows) {
      const family = familyOf(exercises.get(r.exerciseId)?.pattern);
      if (isFamily(family) && r.sets > 0) sets.set(family, (sets.get(family) ?? 0) + r.sets);
    }
    const most = Math.max(0, ...sets.values());
    for (const [family, n] of sets) if (n === most) out.add(family);
  }
  return out;
};
```

- [ ] **Step 4: Run it to see it pass**

Run: `npx jest src/workout/progress/__tests__/missedFamilies.test.ts`
Expected: PASS, 6 tests.

- [ ] **Step 5: Write the failing test for `leaveOut`**

In `mobile/src/workout/progress/__tests__/nextWorkout.test.ts`, add `type Family,` to the `../nextWorkout` import
(after `nudgeContent,`), then add this case inside `describe("nextWorkout", …)`, after "picks the group furthest
behind by share of its minimums":

```ts
  it("leaves out the families in leaveOut", () => {
    // Legs would win (0 of 8); left out, pull is next (6 of 15 short)
    const s = full(["legs", "vertical_pull", "horizontal_pull"]).concat(
      sets("pullup", "2026-12-20T10:00:00Z", 6)
    );
    expect(nextWorkout({ ...base, sets: s, leaveOut: new Set<Family>(["legs"]) })?.family).toBe(
      "pull"
    );
    expect(nextWorkout({ ...base, sets: s, leaveOut: new Set<Family>(["legs", "pull"]) })).toBeNull();
  });
```

- [ ] **Step 6: Run it to see it fail**

Run: `npx jest src/workout/progress/__tests__/nextWorkout.test.ts -t "leaveOut"`
Expected: FAIL: the first expect gets `"legs"` (jest-expo runs through Babel, so the unknown option isn't a type
error here; tsc would flag it).

- [ ] **Step 7: Add `leaveOut` to `nextWorkout`**

In `mobile/src/workout/progress/nextWorkout.ts`, add one sentence at the end of the doc comment above
`export const nextWorkout` (before ` */`):

```ts
 * `leaveOut` holds families it may not pick: this week's missed sessions (missedFamilies).
```

Add `leaveOut,` to the destructured parameters after `picked,`, and to the parameter type after
`picked?: number | null;`:

```ts
  leaveOut?: ReadonlySet<Family>;
```

Change the group filter (currently lines 153-155):

```ts
  }).filter(
    g => g.need > 0 && g.target > 0 && !(g.daysSince != null && g.daysSince < RECOVER_DAYS)
  );
```

to:

```ts
  }).filter(
    g =>
      !leaveOut?.has(g.family) &&
      g.need > 0 &&
      g.target > 0 &&
      !(g.daysSince != null && g.daysSince < RECOVER_DAYS)
  );
```

- [ ] **Step 8: Run both test files**

Run: `npx jest src/workout/progress/__tests__/nextWorkout.test.ts src/workout/progress/__tests__/missedFamilies.test.ts`
Expected: PASS, all tests.

- [ ] **Step 9: Pass `leaveOut` from the nudge loader and the Progress card**

In `mobile/src/db/nextWorkout.ts`, add the import:

```ts
import { missedFamilies } from "../workout/progress/missedFamilies";
```

Change the doc comment on `loadNextNudge` to:

```ts
/**
 * The nudge for the calendar banner, the Progress tab dot and the notification: the next workout
 * on a free day at `now`, else null. A family missed this week isn't asked for (missedFamilies).
 * Reads the Progress tab's cached history.
 */
```

and its final call to:

```ts
  return nextWorkout({
    sets,
    exercises,
    routines,
    seedOrder: SEED_ORDER,
    now,
    modes,
    credits,
    planned,
    leaveOut: missedFamilies(planned, exercises, now),
  });
```

In `mobile/src/components/progress/NextWorkoutCard.tsx`, add the import
`import { missedFamilies } from "../../workout/progress/missedFamilies";` and add one line to the `nextWorkout({…})`
call in the `useMemo` (its deps already hold `planned`, `exercises` and `now`):

```ts
        picked,
        // Same rule as the nudge: a session missed this week stays skipped
        leaveOut: missedFamilies(planned, exercises, now),
      }),
```

- [ ] **Step 10: Check**

Run: `npx tsc --noEmit -p .` → no output. `npx jest src/workout/progress src/db/__tests__/nextWorkoutDb.test.ts` → PASS.

- [ ] **Step 11: Commit**

```bash
git add mobile/src/workout/progress/missedFamilies.ts mobile/src/workout/progress/__tests__/missedFamilies.test.ts mobile/src/workout/progress/nextWorkout.ts mobile/src/workout/progress/__tests__/nextWorkout.test.ts mobile/src/db/nextWorkout.ts mobile/src/components/progress/NextWorkoutCard.tsx
```

Commit with the `commit` skill. Intended message:

```
feat(progress): Leave a missed session's family out of the nudge

The missed-day note says to leave a missed session skipped. The next-workout
nudge, banner, notification and Progress card no longer ask for that
session's family for the rest of the week.

Changelog: Feature
```

---

### Task 2: Progress tab wording, mode ranges and the Measure link

**Files:**
- Modify: `mobile/src/workout/progress/weeklyGuide.ts:51`
- Test: `mobile/src/workout/progress/__tests__/weeklyGuide.test.ts`
- Modify: `mobile/src/components/progress/WeekVolumeCard.tsx:207-222`
- Modify: `mobile/src/components/progress/GoalSheet.tsx:1-41, 82-87, 101-115`
- Modify: `mobile/src/components/progress/ModeSheet.tsx:1-56`
- Modify: `mobile/src/components/progress/RecordCards.tsx:95`
- Modify: `mobile/src/components/progress/BodyweightRow.tsx:63-96`

- [ ] **Step 1: Write the failing test for `weekRangeText`**

In `mobile/src/workout/progress/__tests__/weeklyGuide.test.ts`, add `weekRangeText,` to the `../weeklyGuide` import
(after `weekAdvice,`) and add at the end of the file:

```ts
describe("weekRangeText", () => {
  it("gives a pattern's weekly range in each mode", () => {
    expect(weekRangeText("vertical_pull", "normal")).toBe("6–10 sets a week");
    // Focus is half as much again, rounded up; maintain a third, at least 2
    expect(weekRangeText("vertical_pull", "focus")).toBe("9–15 sets a week");
    expect(weekRangeText("vertical_pull", "maintain")).toBe("2–4 sets a week");
    expect(weekRangeText("mobility", "focus")).toBe("5+ sets a week");
    expect(weekRangeText("arms", "normal")).toBeNull();
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `npx jest src/workout/progress/__tests__/weeklyGuide.test.ts -t weekRangeText`
Expected: FAIL, `weekRangeText is not a function`.

- [ ] **Step 3: Add `weekRangeText`**

In `mobile/src/workout/progress/weeklyGuide.ts`, right after `export const rangeText = …` (line 51), add:

```ts
/** A pattern's weekly range in `mode`, for the goal and mode sheets: "6–10 sets a week"; null without one */
export const weekRangeText = (pattern: Pattern, mode: Mode) => {
  const t = WEEK_TARGET[pattern];
  return t ? `${rangeText(modeRange(t, mode))} sets a week` : null;
};
```

(`Pattern`, `Mode`, `WEEK_TARGET` and `modeRange` are already imported at the top of the file.)

- [ ] **Step 4: Run it to see it pass**

Run: `npx jest src/workout/progress/__tests__/weeklyGuide.test.ts` → PASS.

- [ ] **Step 5: The goal chip says "Training for"**

In `mobile/src/components/progress/WeekVolumeCard.tsx`, change

```tsx
        accessibilityLabel={`Goal: ${goalLabel(goal)}. Change`}
```

to

```tsx
        accessibilityLabel={`Training for: ${goalLabel(goal)}. Change`}
```

and

```tsx
          Goal:{" "}
```

to

```tsx
          Training for:{" "}
```

- [ ] **Step 6: Ranges, the mode line and the Legs note in the goal sheet**

In `mobile/src/components/progress/GoalSheet.tsx`:

Add `type GoalId,` to the `../../workout/progress/patternModes` import (after `type GoalSetting,`), and a new import:

```ts
import { weekRangeText } from "../../workout/progress/weeklyGuide";
```

After the `subtitle` function, add:

```ts
// A line more where a goal's name promises something the ranges don't do
const GOAL_NOTE: Partial<Record<GoalId, string>> = {
  legs: "Leg sets get more room. Runs themselves aren't counted",
};
```

In the goal rows, change

```tsx
                  <P className="text-[12px] text-[#8e8e93]">{subtitle(g)}</P>
                </View>
```

to

```tsx
                  <P className="text-[12px] text-[#8e8e93]">{subtitle(g)}</P>
                  {GOAL_NOTE[g.id] && (
                    <P className="text-[12px] text-[#8e8e93]">{GOAL_NOTE[g.id]}</P>
                  )}
                </View>
```

Replace the pattern rows block (currently lines 101-115, `{RANGED.map(p => (` … `))}`) with:

```tsx
          {RANGED.map(p => (
            <View key={p} className="flex-row items-center gap-3">
              <View className="flex-1">
                <P className="text-[14px] text-[#c7c7cc]" numberOfLines={1}>
                  {PATTERN_LABEL[p]}
                </P>
                {/* The range the switch gives, so Focus and Maintain mean a number */}
                <P className="text-[12px] text-[#8e8e93]" numberOfLines={1}>
                  {weekRangeText(p, modes[p] ?? "normal")}
                </P>
              </View>
              <View className="w-[200px]">
                <SlidingTabs
                  options={MODE_OPTIONS}
                  value={modes[p] ?? "normal"}
                  onChange={m => onChange(withMode(goal, p, m))}
                  fontSize={12}
                />
              </View>
            </View>
          ))}
          <P className="text-[12px] text-[#8e8e93] pt-1">
            Focus adds sets, Maintain keeps just enough to hold your strength.
          </P>
```

- [ ] **Step 7: Ranges in the mode sheet**

In `mobile/src/components/progress/ModeSheet.tsx`, add the import
`import { weekRangeText } from "../../workout/progress/weeklyGuide";` and replace the row's content:

```tsx
          className="flex-row items-center gap-3 px-4 min-h-[52px] active:opacity-70"
          style={i > 0 ? { borderTopWidth: 1, borderTopColor: "#3a3a39" } : undefined}
        >
          <P className="flex-1 text-[16px]">{r.label}</P>
```

with:

```tsx
          className="flex-row items-center gap-3 px-4 py-2 min-h-[52px] active:opacity-70"
          style={i > 0 ? { borderTopWidth: 1, borderTopColor: "#3a3a39" } : undefined}
        >
          <View className="flex-1">
            <P className="text-[16px]">{r.label}</P>
            {pattern && (
              <P className="text-[12px] text-[#8e8e93]">{weekRangeText(pattern, r.mode)}</P>
            )}
          </View>
```

- [ ] **Step 8: "Max for 1 rep" on the record cards**

In `mobile/src/components/progress/RecordCards.tsx:95`, change `1RM ≈{" "}` to `Max for 1 rep ≈{" "}`.

- [ ] **Step 9: A Measure link on the Bodyweight row**

In `mobile/src/components/progress/BodyweightRow.tsx`, inside `<View className="flex-1">`, after the
`{latest ? (…) : (…)}` block and before that View's closing `</View>`, add:

```tsx
        {/* Body measurements were only behind + → Measure body; this puts them in sight */}
        <Pressable
          accessibilityRole="link"
          accessibilityLabel="Measure body"
          hitSlop={8}
          onPress={() => router.push("/measure")}
          className="self-start mt-1 active:opacity-60"
        >
          <P className="text-[13px]" style={{ color: "#0A84FF" }} fontFamily="Rubik-Medium">
            Measure
          </P>
        </Pressable>
```

(`router`, `Pressable` and `P` are already imported. The inner Pressable takes the tap, so the card's own "open
chart" doesn't fire.)

- [ ] **Step 10: Check**

Run: `npx tsc --noEmit -p .` → no output. `npx jest src/workout/progress` → PASS.

- [ ] **Step 11: Commit**

```bash
git add mobile/src/workout/progress/weeklyGuide.ts mobile/src/workout/progress/__tests__/weeklyGuide.test.ts mobile/src/components/progress/WeekVolumeCard.tsx mobile/src/components/progress/GoalSheet.tsx mobile/src/components/progress/ModeSheet.tsx mobile/src/components/progress/RecordCards.tsx mobile/src/components/progress/BodyweightRow.tsx
```

Commit with the `commit` skill. Intended message:

```
feat(progress): Explain goal modes in plain words

The goal chip reads "Training for", each pattern shows its weekly range
for the picked mode, Legs / running says runs aren't counted, the 1RM tag
reads "Max for 1 rep", and the Bodyweight row links to Measure.

Changelog: Feature
```

---

### Task 3: Warnings say "lighter week" and the readiness words

**Files:**
- Modify: `mobile/src/workout/guardrails/deload.ts:53`, `mobile/src/workout/guardrails/types.ts:95` (comment)
- Modify: `mobile/src/workout/guardrails/copy.ts:15, 157-158, 178, 278-285, 327-328`
- Modify: `mobile/src/workout/guardrails/startCards.ts:161, 233`
- Modify: `mobile/src/workout/guardrails/empty.ts:21-22`
- Modify: `mobile/src/components/guardrails/WarningTopCard.tsx:4, 11, 18, 80`
- Test: `mobile/src/workout/guardrails/__tests__/{copy,empty,deload,startCards}.test.ts`

- [ ] **Step 1: Update the tests to the new copy**

`mobile/src/workout/guardrails/__tests__/empty.test.ts:32`:
`reason: "Tired, Wrecked, Tired over your last 3 workouts",`

`mobile/src/workout/guardrails/__tests__/deload.test.ts:33`: `subject: "Lighter week",`

`mobile/src/workout/guardrails/__tests__/copy.test.ts`:
- `:93` fixture `subject: "Lighter week",`
- `:104` fixture `reason: "Tired, Wrecked, Tired over your last 3 workouts",`
- `:119` and `:181` → `.toBe("Tired, Wrecked, Tired")`
- `:225`, `:241`, `:253` → `.toBe("Make this a lighter week")`
- `:283` → `expect(insteadLabel(deload)).toBe("Lighter week instead");`
- `:343` → `).toBe("Lighter week");`
- Add `fixButton,` and `LIGHTER_WEEK_EFFECT,` to the `../copy` import, and inside `describe("fixLabel", …)` add:

```ts
  it("says what a lighter week does on the start card", () => {
    expect(fixButton(deload, names)).toEqual({
      label: "Make this a lighter week",
      effect: LIGHTER_WEEK_EFFECT,
    });
    expect(LIGHTER_WEEK_EFFECT).toBe("About half the sets for 7 days, same exercises");
  });
```

`mobile/src/workout/guardrails/__tests__/startCards.test.ts`:
- `:347` → `{ actionId: "d", text: "Lighter week · half the sets", hero: null },`
- `:419` → `.toBe("Lighter week · 2 sets");`

- [ ] **Step 2: Run them to see them fail**

Run: `npx jest src/workout/guardrails`
Expected: FAIL in copy, empty, deload and startCards (old strings, and `fixButton`/`LIGHTER_WEEK_EFFECT` not exported).

- [ ] **Step 3: Change the copy**

`mobile/src/workout/guardrails/deload.ts:53`: `subject: "Lighter week",` (the warning page's heading). In
`mobile/src/workout/guardrails/types.ts:95`, the comment's `"Deload"` becomes `"Lighter week"`.

`mobile/src/workout/guardrails/empty.ts:21-22`: change

```ts
    ? `Readiness ${last3.map(w => w.readiness).join(", ")} over your last 3 workouts`
```

to

```ts
    ? // The words the user tapped (workout/readiness): "Tired, Wrecked, Tired"
      `${last3.map(w => readinessLevel(w.readiness)?.label).join(", ")} over your last 3 workouts`
```

(`readinessLevel` is already imported; readiness is 1 or 2 here, so a label is always found.)

`mobile/src/workout/guardrails/copy.ts`:
- `:15` comment → `/** The part of a reason before " over your last 3 …": "3 → 4 → 6", "Tired, Wrecked, Tired" */`
- `:158` → `return "Make this a lighter week";`
- `:178` → `deload: "Lighter week instead",`
- `:278` comment → `/** The Watch out row's suffix: "Queued", or the running fix ("Easing in", "Lighter week", "Lighter") */`
- `:284` → `return kind === "easeIn" ? "Easing in" : kind === "deload" ? "Lighter week" : "Lighter";`
- Right above `/** A start card's green button …` (before `fixButton`), add:

```ts
/**
 * What a lighter week does (applyFix): each exercise's sets halved, rounded up and at least one
 * fewer, for 7 days from its first workout
 */
export const LIGHTER_WEEK_EFFECT = "About half the sets for 7 days, same exercises";
```

- `:327-328` → 

```ts
    case "deload":
      return { label: "Make this a lighter week", effect: LIGHTER_WEEK_EFFECT };
```

`mobile/src/workout/guardrails/startCards.ts`:
- `:161` → `return [{ actionId: a.id, text: "Lighter week · half the sets", hero: null }];`
- `:233` → `? "Lighter week"`

- [ ] **Step 4: The warning page's running line and effect line**

In `mobile/src/components/guardrails/WarningTopCard.tsx`:
- Import: `import { fixLabel, headline, LIGHTER_WEEK_EFFECT, numbers, why } from "../../workout/guardrails/copy";`
- `:11` comment → `/** A fix already running: "Easing in · next workout at 80%", "Lighter week until 15 Dec" */`
- `:18` → `if (fix?.kind === "deload") return \`Lighter week until ${format(new Date(fix.until), "d MMM")}\`;`
- Under the green button, change

```tsx
          {label && <RealButton variant="success" title={label} onPress={onFix} />}
```

to

```tsx
          {label && <RealButton variant="success" title={label} onPress={onFix} />}
          {w.rule === "deload" && (
            <P className="text-[13px] text-[#8e8e93] text-center">{LIGHTER_WEEK_EFFECT}</P>
          )}
```

- [ ] **Step 5: Run the tests to see them pass**

Run: `npx jest src/workout/guardrails` → PASS. Then
`grep -rn '"Deload\|Deload ·\|Readiness \${' src app --include='*.ts' --include='*.tsx' --exclude-dir=__tests__` →
only the two "Deload taken" lines in `achievements/catalogue.ts` are left (out of scope).

- [ ] **Step 6: Check**

Run: `npx tsc --noEmit -p .` → no output.

- [ ] **Step 7: Commit**

```bash
git add mobile/src/workout/guardrails/deload.ts mobile/src/workout/guardrails/types.ts mobile/src/workout/guardrails/copy.ts mobile/src/workout/guardrails/startCards.ts mobile/src/workout/guardrails/empty.ts mobile/src/components/guardrails/WarningTopCard.tsx mobile/src/workout/guardrails/__tests__/copy.test.ts mobile/src/workout/guardrails/__tests__/empty.test.ts mobile/src/workout/guardrails/__tests__/deload.test.ts mobile/src/workout/guardrails/__tests__/startCards.test.ts
```

Commit with the `commit` skill. Intended message:

```
fix(guardrails): Replace deload jargon with lighter week

The deload warning, its buttons, start cards and workout lines say
"lighter week", and the page says what one does. Running on empty names
the readiness words the user picked instead of numbers.

Changelog: Fix
```

---

### Task 4: Workout, badge and settings copy

**Files:**
- Modify: `mobile/app/workout/[id].tsx:2955, 2968`
- Modify: `mobile/src/components/workout/ExerciseMenuSheet.tsx:739`
- Modify: `mobile/src/achievements/catalogue.ts:242-245`
- Test: `mobile/src/achievements/__tests__/catalogue.test.ts:155`
- Modify: `mobile/app/settings.tsx:298`

- [ ] **Step 1: Update the badge test**

In `mobile/src/achievements/__tests__/catalogue.test.ts:155`, change `sub: "week streak"` to `sub: "weeks on plan"`.
After the test "marks each kind of badge (plan 2 table)" (it ends before line 162), add:

```ts
  it("names the no-gap badges by the plan, not as a streak", () => {
    const badge = buildCatalogue([]).find(b => b.id === "no-gap-12")!;
    expect(badge.name).toBe("12 weeks on plan");
    expect(badge.rule).toBe(
      "Every planned session done, 12 weeks in a row. Sick and away days don't break it"
    );
  });
```

- [ ] **Step 2: Run it to see it fail**

Run: `npx jest src/achievements/__tests__/catalogue.test.ts`
Expected: FAIL: gets `sub: "week streak"` and name `"12-week streak"`.

- [ ] **Step 3: Rename the badge**

In `mobile/src/achievements/catalogue.ts`, the `NO_GAP.map` entry:

```ts
    name: `${value} weeks on plan`,
    // weeks.ts noGapWeeks: sick, injured, trip and busy days pass; weeks with nothing planned are skipped
    rule: `Every planned session done, ${value} weeks in a row. Sick and away days don't break it`,
    level,
    mark: { glyph: "streaks", main: `${value}`, sub: "weeks on plan" },
```

- [ ] **Step 4: Run it to see it pass**

Run: `npx jest src/achievements` → PASS.

- [ ] **Step 5: "Effort saved"**

In `mobile/app/workout/[id].tsx`, change `title: "RPE saved",` (line 2955) to `title: "Effort saved",` and
`detail: "RPE is back as it was",` (line 2968) to `detail: "Effort is back as it was",`.

- [ ] **Step 6: "Kg plan"**

In `mobile/src/components/workout/ExerciseMenuSheet.tsx:739`, change

```tsx
                  label={kgGoal.text ? "Kg goal" : "Work up to a kg goal"}
```

to

```tsx
                  label={kgGoal.text ? "Kg plan" : "Plan a steady kg increase"}
```

The description line below it stays. This matches the workout card's "Plan" chip (`ExerciseCard.tsx:1429`).

- [ ] **Step 7: The light version switch says all it gates**

In `mobile/app/settings.tsx:298`, change `subtitle="When a planned workout hasn't started"` to:

```tsx
            subtitle="A shorter version when a planned workout hasn't started, and ideas on travel or busy days"
```

(The switch also gates the travel and busy-day offers: `lightOfferNotifications.ts:102-104, 158`.)

- [ ] **Step 8: Check**

Run: `npx tsc --noEmit -p .` → no output. `npx jest src/achievements src/components/workout` → PASS.

- [ ] **Step 9: Commit**

```bash
git add "mobile/app/workout/[id].tsx" mobile/src/components/workout/ExerciseMenuSheet.tsx mobile/src/achievements/catalogue.ts mobile/src/achievements/__tests__/catalogue.test.ts mobile/app/settings.tsx
```

Commit with the `commit` skill. Intended message:

```
fix(copy): Rename streak badge and plain labels

The no-gap badge becomes "N weeks on plan" so it isn't confused with the
Progress streak. The RPE toast says "Effort saved", the kg goal row says
"Kg plan", and the light version switch names everything it gates.

Changelog: Fix
```

---

### Task 5: Calendar: away caption, days off, "+ Add", drafts row, missed note

**Files:**
- Modify: `mobile/src/workout/trip.ts:52-54`
- Test: `mobile/src/workout/__tests__/trip.test.ts:76-81`
- Modify: `mobile/src/components/calendar/addSheet/AddView.tsx:235, 265-275`
- Modify: `mobile/src/components/calendar/week/MissedDayNote.tsx:13`
- Modify: `mobile/src/components/calendar/week/WeekPage.tsx`
- Modify: `mobile/src/components/calendar/week/WeekPager.tsx:134-142, 159-169`

- [ ] **Step 1: Update the caption test**

In `mobile/src/workout/__tests__/trip.test.ts`, replace the test "tells a busy day gets no reminders" with:

```ts
  it("tells a busy day gets no reminders and an away day keeps the ranges", () => {
    expect(dayOffCaption("busy", 5)).toBe(
      "These 5 days don't count as missed. No workout reminders."
    );
    expect(dayOffCaption("trip", 1)).toBe(
      "This day doesn't count as missed. Weekly ranges stay the same."
    );
  });
```

- [ ] **Step 2: Run it to see it fail**

Run: `npx jest src/workout/__tests__/trip.test.ts` → FAIL on the trip caption.

- [ ] **Step 3: Change the caption**

In `mobile/src/workout/trip.ts`, replace `dayOffCaption` and its comment with:

```ts
/** The day-off toggles' caption; away days keep the weekly ranges, busy days get no workout reminders */
export const dayOffCaption = (d: Exclude<DayOff, null>, days: number) =>
  d === "trip"
    ? `${tripCaption(days)} Weekly ranges stay the same.`
    : `${tripCaption(days)} No workout reminders.`;
```

Run: `npx jest src/workout/__tests__/trip.test.ts` → PASS.

- [ ] **Step 4: Away and Busy always in sight**

In `mobile/src/components/calendar/addSheet/AddView.tsx`:
- `:235` → `placeholder="Type your own… e.g. Run, Trip"`
- Replace the block at lines 265-275:

```tsx
        {customTitle.trim() !== "" && (
          <>
            <EndsRow
              start={date}
              days={spanDays}
              onChange={onChangeSpanDays}
              mark={{ kind: "bar", title: customTitle.trim(), color: customColor }}
            />
            <DayOffToggles value={dayOff} days={spanDays} onChange={onChangeDayOff} />
          </>
        )}
```

with:

```tsx
        {customTitle.trim() !== "" && (
          <EndsRow
            start={date}
            days={spanDays}
            onChange={onChangeSpanDays}
            mark={{ kind: "bar", title: customTitle.trim(), color: customColor }}
          />
        )}
        {/* Always shown, so Away and Busy are found without typing first. Turned on with an empty
            field, a toggle names the event: Add needs a title */}
        <DayOffToggles
          value={dayOff}
          days={spanDays}
          onChange={next => {
            if (next && customTitle.trim() === "") {
              onChangeCustomTitle(next === "trip" ? "Trip" : "Busy");
            }
            onChangeDayOff(next);
          }}
        />
```

- [ ] **Step 5: The missed note doesn't read like a button**

In `mobile/src/components/calendar/week/MissedDayNote.tsx:13`, change
`` {`Missed ${title}? Leave it skipped`} `` to `` {`Missed ${title}? It's fine to leave it skipped`} ``.

- [ ] **Step 6: The pager hands each page a `goTo`**

In `mobile/src/components/calendar/week/WeekPager.tsx`, replace

```ts
  useImperativeHandle(controlRef, () => ({
    goTo: target => {
      if (target === index.value) return;
      slideTo(index, offset, target, width, reduceMotion);
      setWeekIndex(target);
    },
  }));
```

with

```ts
  const goTo = useCallback(
    (target: number) => {
      if (target === index.value) return;
      slideTo(index, offset, target, width, reduceMotion);
      setWeekIndex(target);
    },
    [width, reduceMotion, setWeekIndex]
  );
  useImperativeHandle(controlRef, () => ({ goTo }));
```

and add `onGoTo={goTo}` to the `<WeekPage …/>` props (after `goalPills={goalPills}`). `useCallback` is already
imported.

- [ ] **Step 7: "+ Add" on empty days and the drafts row in `WeekPage.tsx`**

In `mobile/src/components/calendar/week/WeekPage.tsx`:

Change the drafts import to
`import { DraftBanner, DraftCard, DraftSheet, useDraftActions, useWeekDrafts } from "./NextWeekDrafts";`.

Add to `interface Props` (after `goalPills`):

```ts
  /** Pages the pager to a week index: the "Next week is drafted" row */
  onGoTo: (weekIndex: number) => void;
```

and `onGoTo,` to the destructured props (after `goalPills,`).

After `const drafts = useDraftActions(days[0]);`, add:

```ts
    // This week's page, Friday to Sunday: a row to next week's drafts, which only that page shows.
    // Next week's drafts are on (showsDrafts) only when this is the current week
    const nextMonday = useMemo(() => addWeeks(days[0], 1), [days]);
    const nextDrafts = useWeekDrafts(nextMonday);
```

Replace the empty-day hairline (lines 227-231):

```tsx
                ) : dayDrafts.length ? null : (
                  <View className="justify-center flex-1">
                    <View style={{ height: 1, backgroundColor: "#262625" }} />
                  </View>
                )}
```

with:

```tsx
                ) : dayDrafts.length ? null : (
                  // The row's tap opens the add sheet; "+ Add" says so
                  <View className="flex-1 flex-row items-center gap-2">
                    <P className="text-[13px]" style={{ color: "#636366" }}>
                      + Add
                    </P>
                    <View className="flex-1" style={{ height: 1, backgroundColor: "#262625" }} />
                  </View>
                )}
```

After the `days.map(…)` block's closing `})}` and before `{drafts.open && (`, add:

```tsx
        {nextDrafts.drafts.length > 0 && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Next week is drafted. Show next week"
            onPress={() => onGoTo(weekIndex + 1)}
            className="mt-2 px-3.5 py-3 rounded-[16px] bg-[#1d2a3d] active:opacity-70"
          >
            <P className="text-[15px] text-white" fontFamily="Rubik-Medium">
              Next week is drafted →
            </P>
          </Pressable>
        )}
```

- [ ] **Step 8: Check**

Run: `npx tsc --noEmit -p .` → no output. `npx jest src/workout src/components` → PASS.

- [ ] **Step 9: Commit**

```bash
git add mobile/src/workout/trip.ts mobile/src/workout/__tests__/trip.test.ts mobile/src/components/calendar/addSheet/AddView.tsx mobile/src/components/calendar/week/MissedDayNote.tsx mobile/src/components/calendar/week/WeekPage.tsx mobile/src/components/calendar/week/WeekPager.tsx
```

Commit with the `commit` skill. Intended message:

```
feat(calendar): Make adding and days off easier to find

Empty days show "+ Add", Away and Busy show without typing, this week's
page links to next week's drafts from Friday, the away caption says the
weekly ranges stay, and the missed note no longer reads like a button.

Changelog: Feature
```

---

### Task 6: Full check and emulator

- [ ] **Step 1:** From `mobile/`: `npx tsc --noEmit -p .` → no output; `npx jest` → all suites pass. If anything
  fails, fix it in the task it belongs to before going on.
- [ ] **Step 2:** Run the app with the `run-impulse` skill (Metro from this checkout). Check that impulse.dev, not
  the preview app, is in front, and never tap the floating workout bubble. Don't log, change or add workouts in the
  emulator's data. If a check needs data that isn't there, skip it and say so.
- [ ] **Step 3:** On the emulator, the spec's Testing list:
  - **The Progress tab chip and sheet:** the chip reads "Training for: Balanced ›". The sheet shows a range under
    each pattern that changes with its switch (Pull-ups 6–10, Focus 9–15, Maintain 2–4) and isn't cut off. The
    "Focus adds sets…" line sits under the switches, and Legs / running has its runs line. A suggestion card's ⋯
    shows a range under each mode.
  - **A deload warning page:** heading "Lighter week", button "Make this a lighter week" with "About half the sets
    for 7 days, same exercises" under it. Once queued and running: "Lighter week until …".
  - **The empty-day "+ Add":** a faint "+ Add" on empty day rows in the week view; tapping it opens the add sheet
    for that day.
  - **Away and Busy without typing:** both toggles show under "Type your own… e.g. Run, Trip". Turning Away on with
    an empty field fills "Trip" and enables Add; the caption ends "Weekly ranges stay the same."
  - **The drafts row on a Friday** (move the emulator's date if needed): this week's page ends with "Next week is
    drafted →" when next week has drafts, and tapping it slides to next week. It's gone after Dismiss on next week,
    and on Monday to Thursday.
  - **The Measure link:** the Bodyweight row on Progress shows "Measure", which opens the measure screen. Tapping
    elsewhere on the row still opens the chart.
