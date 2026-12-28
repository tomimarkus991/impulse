# A Draft for the Goal (Roadmap 29, Drafts from Goals)

## Problem

From Friday, next week shows last week's sessions as drafts (`workout/nextWeekDraft.ts`). Your training goal on the
Progress tab (Pull-up strength, Front lever, …) asks for more sets in its focus patterns, but the drafts only copy
what you did. If last week had 6 vertical pull sets and your goal wants 9–15, next week's drafts repeat the gap.

## What it does

Next to the copied drafts, at most one extra draft: a routine you already have, on a free day, for the focus pattern
furthest below its range. It looks and behaves like any other draft, plus one line saying why it's there.

Out of scope: drafting a week from the goal when last week was empty, more than one extra session, and changing what
is inside a routine.

## UI

A normal `DraftCard` (dashed outline in the routine's colour). Under it, in the same day column, one line:

- `★ For your goal: vertical pull 6 of 9–15 sets`, 12 px, `#f5c26b`, with `paddingLeft` 4. The pattern is
  `PATTERN_LABEL[pattern]` in lower case. The range is `min–max`, or `min+` when it has no max.

The banner (`DraftBanner`) gains a clause when a goal draft is there:

- Today: "3 sessions on the same days. Tap one to move or drop it."
- With a goal draft: "3 sessions on the same days, plus 1 for your goal (Pull-up strength). Tap one to move or drop
  it." The count is the copied drafts only: `WeekPage` passes `drafts.drafts.filter(d => !d.goal).length`. The goal's name is `goalLabel(goal)` (`workout/progress/patternModes.ts`).

The draft sheet's subtitle, today "Draft, copied from Monday 21 Dec", says for the goal draft: "Draft for your goal:
vertical pull 6 of 9–15 sets". Its actions are unchanged: Accept, Move to another day, Swap to mobility, Drop.
Accept all plans it with the rest.

## Rules

A pure function `goalDraft(input)` in `src/workout/goalDraft.ts` returns one `WeekDraft` or null. Its input:

- `weekStart`: next week's Monday.
- `drafts`: the copied drafts (`draftWeek`'s result).
- `target`: next week's events (as `loadDraftWeeks` returns them).
- `lastEvents`: `Map<presetId, { start: string; end: string }>`, each routine's latest event starting before
  `weekStart`, for its usual time.
- `presets`: the routines.
- `presetSets`: `Map<presetId, Map<Pattern, number>>`, each routine's sets per pattern, warm-up rows left out.
- `goal`: the `GoalSetting`.
- `dropped`: the week's dropped draft keys.

It returns null when any of these holds:

- `drafts` is empty (no copied session: the goal draft never shows alone).
- The goal has no focus pattern (`modesOf(goal)` has no `"focus"`; Balanced has none).
- `dropped` holds the goal draft's key (below).
- No focus pattern is short, no routine trains the short pattern, or no day is free.

**The week's sets.** For each pattern, the sum of `presetSets` over the copied drafts' routines and next week's events
that have a routine (`resolveEventPreset`), not trips or busy events. A pattern is short when this sum is below
`modeRange(WEEK_TARGET[p], "focus").min`. Of the short focus patterns, the one with the largest gap (min − sets) wins;
a tie goes to the first in `PATTERNS` order.

**The routine.** Of the routines not archived and not Rest (`isRestPreset`), the one with the most sets of that
pattern in `presetSets`. A tie goes to the lower preset id. None with more than 0 sets: null.

**The day.** A day of next week is free when no copied draft and no next-week event covers it (multi-day events cover
every day they span, as in `draftWeek`). Of the free days, the first one, Monday first, whose day before and day after
hold no draft or event whose routine trains the pattern (more than 0 sets in `presetSets`). Only days of next week count
as neighbours: Monday has only Tuesday, Sunday only Saturday. If every free day has such a neighbour, the first free day.
No free day: null.

**Dropped copied drafts** don't count: `draftWeek` already leaves them out, so their sets aren't in the week and their
day is free. Dropping a session is choosing not to train it, so the goal draft may take its day.

**The time.** The start time of day and length of the routine's entry in `lastEvents`. None: 18:00, 1 hour.
`WeekDraft.sourceStart` becomes optional; the goal draft has none (the sheet shows the goal line instead).

**The key.** `goal`, one per week (the dropped list is already per week), so whichever pattern it was for, a dropped goal draft stays dropped for that week even though the day it
would pick can change. The draft carries `goal: { pattern, sets, range }` (`range` is the `WeekTarget` from
`modeRange`); a copied draft has no `goal`.

**Accept, Move, Swap to mobility and Accept all** plan it like any other draft (`planDrafts`), and for the goal draft
they also store its key with `dropWeekDraft`. Otherwise, once planned, a still-short week (say 2 + 4 of 9 sets) would
bring up a second goal draft on another day; with the key stored there is at most one a week. **Drop** stores its key,
as today.

**Staying current.** The drafts are worked out on each load. The hook reloads on the calendar's events and
`dataVersion` (so planning an event next week can close the gap and remove the goal draft), and now also when the goal
changes: `goal` from `useTrainingGoal()` becomes a dependency of `load`. A routine edited on another screen shows in
the goal draft on the next load, not at once.

## Code

- `src/workout/goalDraft.ts` (new): `goalDraft(input)`.
- `src/workout/nextWeekDraft.ts`: `WeekDraft` gains `goal?: { pattern: Pattern; sets: number; range: WeekTarget }`.
- `src/db/goalDraftData.ts` (new): `loadGoalDraftData(weekStart)` returns `{ presetSets, lastEvents }`:
  - `presetSets` from `template_item` (not section `warmup`, as `loadPlannedSessions` does) joined with
    `exercise.pattern`, summing `sets`.
  - `lastEvents`: per routine, its latest event (`event.presetId` not null, not trip or busy) starting before
    `weekStart`. Old events tied to a routine only by title (which `resolveEventPreset` still matches) aren't
    found, so such a routine falls back to 18:00.
- `src/components/calendar/week/NextWeekDrafts.tsx`:
  - `useWeekDrafts` also calls `loadGoalDraftData`, reads the goal with `useTrainingGoal()` (added to `load`'s deps),
    and appends `goalDraft(...)`'s result to the list.
  - The accept, move, swap and accept-all handlers store a goal draft's key with `dropWeekDraft`.
  - `DraftBanner` takes the goal's label (or null) and words the clause.
  - `DraftCard`'s goal line; the sheet's subtitle.
- `WeekPage.tsx`: passes what the banner needs. Nothing else changes there.

## Tests

`src/workout/__tests__/goalDraft.test.ts` (TZ Europe/Tallinn, fixtures as in `nextWeekDraft.test.ts`):

- Pull-up strength, drafts with 6 vertical pull sets: a Pull draft on the first free day, with `goal.sets` 6 and range
  9–15.
- Already at 9 sets from drafts plus a planned next-week event: null.
- No copied drafts, Balanced goal, dropped key, no routine with that pattern, no free day: each null.
- Two short patterns (Front lever): the larger gap wins.
- The routine: most sets of the pattern; archived and Rest routines skipped.
- The day: skips a free day next to a session that trains the pattern; falls back to the first free day; a multi-day
  event's days aren't free.
- The time: from `lastEvents`; 18:00 and 1 hour without one.
- A dropped copied draft's day is free and its sets don't count.
- With several short patterns, a stored `goal` key gives null even though another pattern now has the largest gap.
- Custom goal: its focus modes count.

`src/db/__tests__/goalDraftDataDb.test.ts`, following `plannedSessionsDb.test.ts`: warm-up rows left out, sets summed
per pattern, the latest earlier event per routine, trip and busy events and events from `weekStart` on left out.

Emulator check: on a Friday to Sunday (or with the date set), with a goal set and a gap, the goal draft shows with its
line and the banner clause; Drop hides it after a reload; Accept plans it and no second goal draft appears; changing the goal to Balanced removes it.
