# Missed-day note

Roadmap 29, piece 3. Approved design: option A, a note under the missed session in the week view.

## Why

A skipped day stays skipped: nothing moves into the rest of the week, because cramming its sets into fewer days is a
load spike. The app says so where the user decides what to do next, so they don't fix the miss by doubling up.

Source: Bosquet et al. 2013, *Effect of training cessation on muscular performance: a meta-analysis*, Scand J Med Sci
Sports 23(3):e140-9, doi 10.1111/sms.12047. Strength loss grows with time off; the paper gives no clean cut-off. A
Stronger by Science reading of it puts it at about a month for younger adults and about 2 weeks over 65, so the note
says "about 3 weeks". The app doesn't cite the paper.

## What the user sees

Under a missed session in the current week, a grey card in the travel-day hint's style (`TravelDayHint.tsx`:
`bg-[#2c2c2b]`, `rounded-[14px]`, `px-3 py-2.5`), inside that day's column after its event cards:

- Title (Rubik-Medium, 14, `#E5E5E7`): "Missed Legs? Leave it skipped", with the event's title.
- Body (13, `#a1a1a6`): "One missed session costs next to nothing: strength and muscle hold for about 3 weeks.
  Don't squeeze it into the rest of the week."
- A ✕ at the top right (accessibility label "Hide note") hides it for that session for good.
- The title has `numberOfLines={2}`, for long routine names.
- Like `TravelDayHint`, the note sits inside the day row's Pressable; its outer View takes the touch
  (`onStartShouldSetResponder={() => true}`) so a tap on the note doesn't open "Add event".

The missed card keeps its look (faded, crossed out). Nothing moves or reschedules.

## Which session gets the note

`missedNoteEvent(weekEvents, ctx)` in `src/workout/missedNote.ts`, pure. `weekEvents` are the page's events,
de-duplicated by id; `ctx` is `{ weekStart: Date, presets, statusOf(eventId), now: Date, dismissed: Set<number>,
pausedDays: Set<string> }`.

- None unless the week is the **current** one: `isSameDay(weekStart, weekStartOf(now))` (`utils/week.ts:17`; two Dates never `===`). WeekPage
  passes `days[0]`; never `weekIndex === 0`, since the pager's anchor week is set once on mount
  (`app/(tabs)/index.tsx:56`) and goes stale past Sunday midnight.
- Candidates are the week's events that are **missed for the note**:
  - a routine (`resolveEventPreset`), not a rest routine (`isRestPreset`), a one-day event (`eventDays(e) === 1`;
    routines can't span days, `EditEventModal.tsx:418`);
  - not on a paused day: `pausedDays` (`workout/trip.ts:33`, trip or busy events over the page's events) doesn't hold
    its yyyy-MM-dd. Those days don't count as missed (`schema.ts:12-15`), like sick days;
  - and either no workout status with its day over (`endedBeforeToday`, `eventOutcome.ts:34`, the check that fades the
    card), or status `"cancelled"` ("Didn't train", `EditEventModal.tsx:478-481`) on today or earlier. A "Didn't
    train" marked ahead of time on a later day doesn't count.
  - Sick, injured and `didnt_rest` don't count, though `isMissed` (`eventOutcome.ts:24`) counts some of them: the user
    already knows why, or it was a rest day.
- Of the candidates not dismissed, the one with the **latest start** gets the note; with none, no note.
- `WeekPage` is memoized, so `now` moves only when it re-renders; the card's fading has the same limit
  (`WeekEventCard.tsx:76`), so the two stay in step.

## Dismissal

`src/settings/missedNote.ts`, like `settings/readinessDismissed.ts` with its parse and push helpers
(`workout/readiness.ts:47-57`): `expo-sqlite/kv-store` under `calendar.missedNoteDismissed`, a JSON list of event ids.
`parseDismissedMissedNotes(raw)` keeps only numbers; `pushDismissedMissedNote(list, id)` moves the id to the end and
keeps the 20 most recently dismissed (both in `missedNote.ts`, tested there). `loadDismissedMissedNotes()` returns a
`Set<number>`; `dismissMissedNote(eventId)` adds one. A failed read is an empty set; a failed write loses the
dismissal (the note comes back next visit). Event ids are never reused (`autoIncrement`, `schema.ts:4`).

## Where it renders

`WeekPage` works out the note's event once per render from its week's events (`days.flatMap(d =>
events.get(format(d, "dd-MM-yyyy")) ?? [])`, de-duplicated by id), `presets`, `workoutStatus` (`useEvent`),
`pausedDays` over those events, and the dismissed set it keeps in state (read on mount only when the week is current;
✕ updates state and storage). In that event's day column, after the event cards, `<MissedDayNote title=… onDismiss=…
/>` (new, `src/components/calendar/week/MissedDayNote.tsx`) shows.

## Out of scope

No note on sick days (a gentler "rest up" version is a possible later extra), none in the month view, no
notifications, no new tables.

## Tests

- `missedNote.test.ts`: a past routine with no status gets the note; a cancelled one does; today's unstarted one, an
  active one, a finished one, sick, injured, `didnt_rest`, a rest routine, a routine on a trip or busy day, a
  multi-day event and a non-routine event don't; a cancelled session later this week doesn't take the note from an
  earlier miss; a past or future week gives none; two missed give the later one; a dismissed one passes to the
  earlier one. The parse and push helpers: non-numbers dropped, bad JSON empty, a re-dismissed id moves to the end,
  only 20 kept.
- `settings/__tests__/missedNote.test.ts`, mocking the kv-store as `settings/__tests__/nextWeekDrafts.test.ts:3`
  does: dismiss then load.
- Emulator: a past unlogged session this week shows the note; tapping its body opens nothing; ✕ hides it and it stays
  hidden after a reload.
