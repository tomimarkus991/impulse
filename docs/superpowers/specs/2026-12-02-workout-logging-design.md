# Workout Logging — Design

**Date:** 2026-12-02
**Roadmap:** spec 1 of 9 (`2026-12-02-roadmap.md`)

## Goal

The user builds workouts from an exercise library and logs them live during training. Every set is a real, confirmed record: reps or time, added load, and bands. That record is the foundation for history import, check-ins, progress, guardrails and the AI coach.

## Decisions

| Topic | Decision | Why |
|---|---|---|
| When logging happens | Live, during the session | Ends the copy-paste logging seen in `docs/## Workouts.md` (e.g. identical sessions at `:1875`, `:1935`, `:1991`, `:2006`) |
| Load entry | **Added** load (`+14 kg`) or bands (`BW` when neither). The app stores the computed total as well | Comparable across bodyweight changes (73–82 kg in the log) |
| Set prefill | Each set shows last time's values in grey plus the template target. Nothing is logged until the user confirms (✓) or edits | Last session stays a reference, without stale data |
| Templates | A **preset becomes the template**: it gains an exercise list. A preset with no exercises stays a plain event (Rest, Massage, Climbing) | Reuses the calendar instead of adding a second concept |
| Session changes | At finish, offer a per-change "update template?" checklist | Skips and swaps are common and usually one-offs |
| Exercises | Tagged with movement pattern and stressed body areas. Seeded from the log | Later specs need push/pull balance and pain-to-exercise links |
| Bands | User-owned **equipment** (name, brand, strength, colour, picture, optional assist kg). Spec 1 covers bands only | Future users own different bands |
| Rest | Auto rest timer on ✓, with a notification when it ends | Rest is logged in almost every row of the log |
| Storage | Local-first SQLite (drizzle). The snapshot upload moves to v2 | Same decision as `2026-10-10-api-auth-and-snapshot-upload-design.md` |
| Ids | UUID text ids for all new tables | Restore reinserts rows with their ids (`mobile/src/backup/fileBackup.ts:66-69`). UUIDs avoid collisions across devices, imports and future users |

## 1. Data model (mobile SQLite)

All new tables use `id text primary key` holding a UUID from `expo-crypto`'s `randomUUID()` (new dependency). Booleans use `int({ mode: "boolean" })` and JSON columns are `text`, following `mobile/src/db/schema.ts`. Times are UTC ISO strings, like `event.start`.

### `equipment`

| Column | Type | Notes |
|---|---|---|
| `id` | text | UUID |
| `type` | text | `band` (the only value in spec 1) |
| `name` | text | e.g. "Gornation heavy" |
| `brand` | text, null | e.g. "Gornation" |
| `strength` | text | `light` \| `medium` \| `heavy` \| `extra_heavy` |
| `color` | text | hex |
| `image` | text | key of a bundled band illustration (e.g. `band-thin`, `band-medium`, `band-thick`, `band-extra-thick`), tinted with `color` |
| `assistKg` | real, null | optional estimated assistance |
| `position` | int | display order |
| `archived` | bool | hidden from pickers; history keeps resolving it |

### `exercise`

| Column | Type | Notes |
|---|---|---|
| `id` | text | seed exercises have fixed UUIDs in the seed file |
| `name` | text | label only; renaming never rewrites history |
| `kind` | text | `reps` \| `time` (holds in seconds) \| `duration` (climbing, elliptical, running: minutes plus a note) |
| `perSide` | bool | the editor defaults to two segments (L, R) |
| `loadStyle` | text | `bodyweight` (load = added kg, bands allowed) \| `external` (load = weight held) |
| `pattern` | text | `vertical_pull` \| `horizontal_pull` \| `vertical_push` \| `horizontal_push` \| `straight_arm` \| `arms` \| `legs` \| `core` \| `wrist_forearm` \| `mobility` \| `cardio` |
| `areas` | text (JSON array) | any of `wrist`, `fingers`, `elbow`, `shoulder`, `trapezius_neck`, `lower_back`, `knee`, `ankle` |
| `archived` | bool | |

An exercise that appears in any session can be archived but not deleted. A changed variant (e.g. "Pike push-ups on low parallettes" vs "Explosive pike push-ups") is a separate exercise.

### `preset` (existing table, changed)

Add `archived bool not null default false`. Deleting a preset that has sessions archives it instead, and archiving also unpins it. Archived presets are filtered out in the UI (add sheet, preset lists), but **not** in `loadPresets` (`mobile/src/db/presets.ts:8`). This keeps them in `nextPresetId`'s max+1 (`mobile/src/utils/presets.ts:18`), so a new preset never reuses an archived id and its template items and sessions. Their events and sessions keep their title and colour.

### `event` (existing table, changed)

Add `presetId int null`. Events created from a preset (`mobile/src/components/calendar/addSheet/AddSheet.tsx:76-85`, which today copies only `title` and `color`) store it.

### `template_item`

| Column | Type | Notes |
|---|---|---|
| `id` | text | |
| `presetId` | int | `preset.id` |
| `exerciseId` | text | |
| `position` | int | order within the preset |
| `section` | text | `warmup` \| `main` \| `accessory` |
| `supersetGroup` | text, null | `A`, `B`, … |
| `sets` | int | target sets |
| `targetMin`, `targetMax` | int, null | rep range, seconds for `time`, minutes for `duration` |
| `restSec` | int, null | planned rest after a set (after the group's last exercise for supersets) |
| `note` | text, null | starting note, e.g. "rings 7, 55 cm from wall" |

### `workout` (one session)

| Column | Type | Notes |
|---|---|---|
| `id` | text | |
| `eventId` | int, null, unique | the calendar event. Set to null when the event is deleted |
| `presetId` | int, null | |
| `status` | text | `active` \| `finished` \| `cancelled` |
| `startedAt` | text | **source of truth for the session's date.** Moving the event doesn't change it |
| `finishedAt` | text, null | |
| `bodyweightKg` | real, null | copied from the last finished session at start; editable in the workout |
| `programLabel` | text, null | not set by the app (the preset is the program); kept so backups round-trip |
| `note` | text, null | |

`cancelled` sessions come from the event's "Didn't train" action with a note (e.g. illness). They have no exercises.

### `workout_exercise` (an exercise within a session)

| Column | Type | Notes |
|---|---|---|
| `id` | text | |
| `workoutId` | text | |
| `exerciseId` | text | |
| `position`, `section`, `supersetGroup` | | copied from the template at start, editable |
| `plannedSets` | int | copied at start (0 for exercises added during the session) |
| `targetMin`, `targetMax`, `restSec` | | copied at start, so history doesn't depend on later template edits |
| `status` | text | `planned` \| `skipped` \| `added`. A planned exercise with zero confirmed sets at finish becomes `skipped` |
| `note` | text, null | carries forward (see §3) and holds the skip reason |

Planned vs done = `plannedSets` vs the count of confirmed non-warm-up sets.

### `workout_set`

| Column | Type | Notes |
|---|---|---|
| `id` | text | |
| `workoutExerciseId` | text | |
| `position` | int | |
| `warmup` | bool | excluded from volume and PRs |
| `completedAt` | text | when ✓ was pressed. Actual rest is derived from consecutive `completedAt` values, not stored |
| `tags` | text (JSON) | quick tags, default `[]`: `easy`, `hard`, `pain` (one `pain:<muscle|joint>:<part>[:<left|right>]` entry per spot picked on the body, e.g. `pain:muscle:traps:left`, or plain `pain`; old `pain:<area>` tags read as a joint with no side), `badForm`, `failed`. Nothing reads them yet |
| `note` | text, null | free note on this set |

A set row exists only once it is confirmed.

### `workout_set_segment`

Most sets have one segment. Extra segments cover per-side reps (`5L 5R`, `docs/## Workouts.md:116`), per-side weight (`10/12`, `:4077`), a band finish (`9/3|2B`, `:66`), partials (`:1384`) and negatives (`:3092`).

| Column | Type | Notes |
|---|---|---|
| `id` | text | |
| `workoutSetId` | text | |
| `position` | int | |
| `kind` | text | `full` \| `partial` \| `negative` |
| `side` | text | `both` \| `left` \| `right` |
| `reps` | int, null | for `reps` exercises |
| `seconds` | int, null | for `time` and `duration` (duration stored as seconds) |
| `loadKg` | real, null | added kg (bodyweight style) or held kg (external). Null = none |
| `bands` | text (JSON) | `[{ "equipmentId": "…", "wraps": 1 \| 2 }]`. `[]` = no band |
| `totalKg` | real, null | computed **when logged**: bodyweight style = `workout.bodyweightKg + (loadKg ?? 0)` (null if bodyweight is unknown); external = `loadKg`. Band assistance is not subtracted |

### Deletes and integrity

The app doesn't rely on SQLite foreign-key enforcement. Each data function below does its own cleanup in one transaction and reports the change through the existing path (`markDataChanged()` in `mobile/src/sync/upload.ts`, or `onDataChanged` where the caller already uses it):

- Deleting an event sets `workout.eventId = null` for its session. Event deletes are inline today, in `mobile/src/components/calendar/event/EditEventModal.tsx:78` and AddSheet's undo (`AddSheet.tsx:103`). Both move to one `deleteEvent(id)` in a new `mobile/src/db/events.ts` that does this cleanup.
- Deleting a preset with sessions archives it. Deleting a preset without sessions also deletes its `template_item` rows and sets `event.presetId = null` on its events, so a later preset that reuses the id (max+1) never claims them.
- Deleting a session deletes its `workout_exercise`, `workout_set` and `workout_set_segment` rows. The event stays.
- An exercise or equipment item referenced by history can only be archived.
- Removing a template item never touches sessions.

## 2. Equipment

- **Settings → Equipment** lists bands with their picture, colour and strength. The user can add, edit, reorder and archive them.
- The first time a band chip is needed in a set editor and the user has no bands, the editor offers **Add your bands** and opens the same form.
- Band chips in the set editor show the picture tinted in the band colour, plus the name. Tapping a chip turns the band on or off (saved as `wraps: 1`); there is no doubled-wrap choice. Older sets saved with `wraps: 2` still read `×2`. Suggested sets (ghosts and + Add set) use every band once, so an old double never comes back (`singleBands`).

## 3. Building workouts

### Exercise library (Settings → Exercises)

- List grouped by `pattern`, with search.
- Create or edit: name, kind, per side, load style, pattern, areas. Archive replaces delete once the exercise has history.
- **Seed:** `mobile/src/db/seed/exercises.json` with fixed UUIDs (list in the Appendix). It is inserted once, guarded by a kv-store flag `exercises.seeded` (so deleting every exercise doesn't bring the seed back), in the same place the default presets are seeded (`mobile/app/_layout.tsx:41-48`). A v1 restore is the one case that re-runs it, ignoring the flag (§5).

### Template editor

- Route: `app/presets/[id].tsx`. Opened with an **Exercises** button on every preset row in `mobile/src/components/calendar/addSheet/AllPresetsView.tsx`, which lists pinned and unpinned presets. `EditPresetsView.tsx` only shows pinned presets (`:56-57`), so it isn't enough on its own; it gets the same button for convenience.
- **+ Exercise** opens a library search with a pattern filter, and lets the user create a new exercise inline.
- Each item has section, sets, target range, rest and note fields.
- **Supersets:** select two or more items → **Group** assigns the next free letter. **Ungroup** removes it.
- **Reorder:** long-press and drag within a section.
- **Start now** starts a session from this preset without an event. It creates today's event first, then the session.

## 4. Live session

Route: `app/workout/[id].tsx` (full screen).

### Starting

- The event modal (`mobile/src/components/calendar/event/EditEventModal.tsx`) shows:
  - **Start workout** when the event's preset has template items and the event has no session
  - **Resume** when its session is active
  - **View workout** when it is finished
  - **Didn't train** (note → `cancelled` session)

  An event's preset is `event.presetId`. Only when that is null (events created before this spec) does it fall back to the non-archived preset with the same title.
- Start opens the session at once, with no start sheet. `bodyweightKg` is copied from the last finished session and can be changed in the workout. Starting copies the template into `workout_exercise` rows (§1).
- Only one session can be `active`. Starting another asks the user to finish or discard the active one first.

### The screen

- **Hero** in the preset colour with `HeroBackdrop` (shade bands + drifting bubbles): back, title, a ••• menu (Discard, active only), a green **Finish** button top right (active only; it asks "End workout?" in the app's own sheet, see below), the workout clock, a bodyweight chip `78.5 kg ✎`, and a progress bar (confirmed work sets / planned sets; skipped exercises don't count, and sets beyond the plan raise both sides so it never passes 100 %). A finished workout shows its duration instead of a running clock, a dark green (`#14532d`, white text) "✓ Finished · Tue 2 Dec, 18:40" label under the title, and no Finish button or Discard. Its first change in a visit (+ Exercise, confirming, adding, editing or deleting a set, the card ••• menu) asks "This workout is finished. Change it anyway?"; after Change, nothing asks again until the screen is left. Set notes and bodyweight don't ask.
- **Slim bar:** scrolling past the hero pins a slim bar in the preset colour with 3 drifting balls, the title, the workout clock on the right, and one tick per planned set underneath (filled white once done; over 20 planned sets a white fill bar with "5/24" replaces them, shown before the clock). The Finish button lives only in the hero. On a finished workout "✓ Finished" replaces the clock. During rest the compact countdown with +30 s and Skip replaces the title and the ticks become a green bar draining with the time left; the ticks return when rest ends. Rest bars are green everywhere (also in the hero rest panel), set progress is always white.
- **Timeline:** one dot per card on a line down the left; a superset is one dot and one card. Exercises keep their section order (Warm-up → Main → Accessory). Every card starts open.
- **Done:** an exercise is done once its confirmed non-warm-up sets reach `plannedSets` (exercises added in the session, with 0 planned, never auto-complete). A done card shows a green ✓ dot and is collapsed to one line, e.g. `Chin-up · 10, 9, 8` (each work set's blocks joined with `+`, per-side sets as `5/5`); tapping it reopens it. When an exercise becomes done during the session, confetti bursts from the dot first (none with reduced motion); on opening a workout, cards that are already done are simply collapsed. A skipped exercise collapses the same way with a grey dot and no confetti.
- **Superset card:** rows run in the order performed (A1, A2, A1, A2…) with A1/A2 tags. The next row to do is outlined in the preset colour. The card is done when every non-skipped member is done.
- An exercise card shows the name, the target (e.g. `3 × 6–8 · rest 3 min`), the carried note as a grey line under the target (`workout_exercise.note`, prefilled from this exercise's last workout_exercise in this preset, otherwise from `template_item.note`), and one row per planned set. Rows map to confirmed sets in the order they were confirmed (as today); a warm-up set adds a row, so the planned work rows stay.
- **Ghost values:** work set *n* shows work set *n* (warm-ups left out) of this exercise's most recent `workout_exercise` that belongs to a **finished** session and has at least one confirmed set (skipped rows are passed over). The same preset is preferred, falling back to any preset. When this session plans more sets than last time had, the extras repeat last time's final set. Ghost text looks like `8 · +14 kg` or `12 · Gornation heavy ×2` or `5L 5R`. With no history the row shows, in grey, the default its ✓ confirms: the default, one Full block at the bottom of the target range (8 for 8–12, seconds for timed exercises, LEFT and RIGHT for per-side ones) with no added load (bodyweight for bodyweight exercises). Confirming it starts the rest timer like any confirm. Tapping the row opens the editor with the same default.
- **Rows:** the set number has a small grey "set" under it, and a reps set's count a small grey "reps" after it (`8 reps · +14 kg`; shapes like `5L 5R` stay as they are). The ✓ RealButton is grey (neutral) until the set is confirmed, then a green ✓ replaces it. It confirms the ghost as-is (it copies its segments and recomputes `totalKg` with today's bodyweight). Tapping a row opens the set editor (with the saved set on a confirmed row). Tapping the green ✓ of an exercise's latest confirmed set undoes it, for a set confirmed by mistake: the set is deleted (with its tags and note), the row goes back to its ghost and grey ✓, and a rest that exercise started is cancelled. Earlier sets keep a plain green ✓, since undoing them would renumber the rest. Swiping a confirmed row left reveals Delete. Holding a confirmed row opens the **set note sheet**: tag chips (Easy, Hard, Pain, Bad form, Failed; several at once), a "Where?" body picker while Pain is on (front and back side by side, a Muscles | Joints tab, each side of a muscle or joint its own spot, several at once; the picked spots list under it and tap off), and a note field. Tags show under the set as coloured labels, then the note in grey (e.g. `Hard · Pain · left traps · slow negatives`). Tapping them opens the sheet too. So the sheet is easy to find, an exercise's latest confirmed set shows a lipped "🏷 Tag or note" chip under it until it has a tag or note, and the set editor of any confirmed set has a "Tag or note" button above Save (it saves the set, then opens the sheet). Holding an unconfirmed row does nothing, and ghosts never copy tags or notes.
- **Card ••• menu:** Skip (optional reason, saved to `note`), Edit note, Remove from workout (deletes the row and its sets, after a confirmation when it has sets; the template is untouched until finishing, where the checklist offers "Remove X from template", unchecked, as for a skipped exercise). A small **+ Set** link stays under the rows.
- **End of the timeline:** a dashed **+ Exercise** row (status `added`), then the session note.
- **Bodyweight:** the chip shows `— kg ✎` when unknown. Tapping it opens a small sheet with a big number (starting at 70.0 when unknown), − / + in 0.1 kg steps (hold to repeat) and the line "With clothes, during training". Saving calls `updateWorkoutBodyweight`, which recomputes `totalKg`. This is the clothed in-session weight, kept apart from spec 8's morning weigh-ins.

### Set editor

- A set is a stack of coloured **blocks** (segments): Full, Partial, Negative and Drop. A Full block whose load differs from the block above is coloured as a Drop, also when a saved set is reopened. A thin bar above them shows the mix (each block's width = its reps or seconds).
- The sheet is only as tall as its content. Each side's first block is big: a 56 pt number with large − / + and its kind under it ("full reps"). Further blocks are compact rows with their own − / +. Every number changed by − / + rolls (180 ms): up rolls down, down rolls up, the old value fading out as the new one slides in. Typed kg fields (load panel, bodyweight) dip briefly in the step direction instead. Every block has a remove ×; the last block can't be removed. Under **Keep going with**, three lipped tiles append a block, each with an icon and a hint: **Partial** ("half reps after failure"), **Negative** ("slow way down only"), **Drop** ("lighter, more reps"); timed exercises get "shorter range", "slow lowering", "lighter, keep going".
- **Load:** the set's starting load is a weight card right under the big reps: the kg at 70 % of the reps size (39 pt, `+14 kg` on bodyweight exercises, grey `+0` without added weight) with its own 44 px − / + (1 kg steps, hold to repeat) and a caption (`added weight ✎`, `no added weight ✎`, `weight ✎`). On bodyweight exercises the band chips sit in the card (cycle off → ×1 → ×2). Tapping the number opens the inline load panel to type an exact kg. Every block inherits load and bands from the block above. **+ Drop** adds a Full block with the inherited load and opens the panel for it; a block whose load differs from the one above shows it, e.g. `Full 5 · ↓ +10 kg` (band drops the same). A drop is stored as a `full` segment with its own `loadKg`/`bands`; no new columns.
- **Negative** blocks of a `reps` exercise hold reps plus optional seconds per rep (`2 × 5 s`, stored in `seconds`). For `time` and `duration` exercises every block, negatives included, counts only seconds (minutes on screen for `duration`).
- **Sides follow the exercise:** no side control. For a `perSide` exercise the set is a LEFT group then a RIGHT group of blocks (no `both`). Each group has its own weight card under its big reps, and its blocks inherit from it. RIGHT starts as a copy of LEFT, starting load included, and mirrors LEFT's edits until RIGHT's own load or blocks are edited (a ghost whose sides differ starts unmirrored). Ghost text shows differing side loads after the sides: `5L 5R · 10/12 kg` (`+10/12 kg` for bodyweight exercises, `heavy band / —` with bands). Old per-side data with `both` segments opens as LEFT with a RIGHT copy.
- **Prefill:** the editor opens with the row's ghost (blocks and load), or with one Full block at the bottom of the target range (8 for 8–12; the top when there is no bottom, else 0) when there is no history. A confirmed row opens with its saved set.
- A small **Warm-up** chip (off by default) and a full-width **Save set** RealButton. Warm-ups come before work sets, so the chip only shows while every earlier set of the exercise is a warm-up (`canWarmupAt`); a set that is already a warm-up keeps it, so it can be turned off. Saving confirms the set.

### Rest timer

- Confirming a set starts a countdown from `workout_exercise.restSec`. In a superset there is no timer until the last member of the round (the last member that still has a row in that round); the next row is outlined instead. The superset's rest is its last member's `restSec`. With no rest set, there is no timer.
- During rest the slim bar (and the hero, when it is in view) shows the time left, **+30 s** and **Skip**, replacing the bottom bar. Confirming the next set cancels the timer.
- When the timer starts, a local notification is scheduled for its end time with `expo-notifications` (already set up in `mobile/src/notifications/dailyDigest.ts`). It is cancelled on skip, cancel or finish. In the foreground the phone vibrates instead of showing a notification.
- **Ongoing notification (Android):** while a workout is `active`, an ongoing, silent notification ("Workout in progress" channel, low importance) shows the preset title and the workout clock, ticked by Android's own chronometer so it keeps counting while the app sleeps. During rest it reads "Rest · <title>", counts down to the rest end and shows the next set ("Next: Chin-up · set 3"); at 0 it switches back to the workout clock by itself. Tapping it opens the workout. It is removed when no workout is active. It is a local Expo module (`mobile/modules/workout-notification`), so it needs a dev build; on iOS and in Expo Go it does nothing. `OngoingWorkoutNotification` in the root layout posts it only when its state changes.
- **Rest sound:** three short 880 Hz beeps on 2, 1 and 0 seconds left (`mobile/assets/sounds/rest_countdown.wav`), on the media volume (ducking music, also on silent/vibrate). On Android the workout-notification module plays them at the exact second from an exact alarm (`RestSoundReceiver`), in the app and in the background alike; starting, extending and clearing the rest timer moves or cancels that alarm. The rest notification's channel (`rest-quiet`) is silent, because phones skipped notification sounds (notification volume at 0, or Samsung not playing them). Elsewhere (iOS) the app plays the beeps while open and the notification carries them in the background. Exact alarms need `USE_EXACT_ALARM` / `SCHEDULE_EXACT_ALARM`.
- The timer's `endsAt` and notification id are kept in the kv-store, so the countdown is restored after the app restarts.
- Rest notifications use `data.type = "rest"`. The digest only cancels its own type (`mobile/src/notifications/dailyDigest.ts:41-44`), so the two don't interfere.

### Interruptions

- Every confirm or edit is written to SQLite immediately.
- **Workout bubble:** while a session is `active`, a glowing ring floats over every screen except the workout screen (it replaces the calendar banner and its 6-hour "unfinished" label). It has a dark centre and a ring in the preset colour that fills with sets done over planned; inside it reads the preset title, the workout clock and "still going". During rest the ring turns green and drains with the countdown, and the centre shows "Rest", only the rest time left (not the workout clock) and the next exercise with its set number on its own line ("next Chin-up" / "set 3"). A soft glow in the ring's colour breathes slowly (steady with Reduce Motion). No bottom lip: a round bubble is never styled as a RealButton. Tapping it opens the workout. It can be dragged anywhere, snaps to the nearest side edge on release, and remembers its position in the kv-store (`workout.bubble`). Once the workout started six hours ago or more, the bubble turns grey with a small orange "!" badge.
- **Bubble over other apps (Android):** the same bubble floats over other apps while a workout is active and the app is in the background, so the clock and rest countdown stay visible while browsing. It looks like the in-app one (100 dp, same ring, text, green rest ring and grey six-hour state with the "!" badge) with a steady glow (no breathing). At 0 the rest view returns to the clock by itself. Tap opens the workout through the deep link; drag anywhere, it snaps to the nearest side and remembers its spot (native SharedPreferences, separate from `workout.bubble`). It hides as soon as the app is back in the foreground and when the workout finishes or is discarded; it can't be swiped away. It is native code in the `workout-notification` module: a `TYPE_APPLICATION_OVERLAY` window drawn on a Canvas that ticks every second, so it keeps counting while the app's JS is paused. A foreground service (type `specialUse`) keeps it alive and runs under the existing ongoing notification (id 4711), so there is no second notification. The app sends the title, preset colour, sets done over planned, rest end, rest length and the next set whenever they change (`OverlayWorkoutBubble`); sets done are reloaded when a rest starts and when the app goes to the background.
  - **Permission:** at the first active workout a sheet asks "See your rest timer over other apps". Allow turns the bubble on and opens Android's "Display over other apps" page; Not now never asks again and says it can be turned on later in Settings. Dragging the sheet away counts as Not now. The choice is kept in the kv-store (`workout.overlayBubble`: `on`/`off`, unset until asked).
  - **Settings → Training → "Workout bubble over other apps":** on only when chosen and allowed by Android; turning it on without the permission opens Android's page. iOS has no bubble over other apps.
- **Unfinished notification:** a local notification ("Push is still running" / "Finish or discard it.") is scheduled for six hours after the start, with `data.type = "unfinished"` and the workout id; tapping it opens the workout (also when it launches the app). Every start, finish and discard reloads the workout statuses (`reloadWorkoutStatus`), which also matches the reminder to the active workout: it schedules one for a newly active workout and cancels it once no workout, or another one, is active. Its id is kept in the kv-store (`workout.unfinishedReminder`), so it can be cancelled after a restart. When notifications weren't allowed at the start, the id is stored as null and scheduling is retried at app launch (after the permission prompt), whenever the app comes to the foreground, and after the Settings toggle grants permission. The digest and the rest timer only cancel their own notifications (by type or by stored id). Android gets its own "Unfinished workout" channel.

### Finishing

The hero's Finish button first opens an "End workout?" sheet (the app's own, not a system dialog) naming any planned exercises without a set ("Dips and Front lever aren't done and will be marked skipped."), with **End workout** and **Keep going**. End workout writes the skips and `status = finished`, `finishedAt = now` at once, so the clock, rest timer, notification and bubble stop; then a full page opens (it slides up over the workout). The page is a list of sections, and a section with nothing to show is left out:

1. **Header** in the preset colour with a confetti burst: "Workout done", the preset title, and the date · bodyweight.
2. **Tiles:** time, sets done / planned (skipped exercises don't count), and volume (reps × `totalKg` over work sets of rep exercises, so bodyweight counts for bodyweight exercises; shown as kg, or tonnes from 1000 kg).
3. **Achievements:** hidden until achievements exist.
4. **vs last time:** each exercise on the workout's timeline with its work sets (`8 · 8 · 7 @ +14 kg`, the load only when every set shares it) and a comparison of today's best work set with last time's (the history the ghosts use): heaviest load first, then the most reps (seconds for holds, minutes for durations; the weaker side for per-side sets; partials only when a set has no full block). It reads `▲ +2 kg`, `▲ +1 rep`, `▼ −1 rep`, `= same` or `first time`. Band assistance isn't compared. Skipped exercises are greyed out.
5. **Update template?** checklist. One line per difference from the template:
   - an added exercise → "Add X to template" (unchecked, like every line). When earlier finished workouts of the same preset also added it (with a work set), the line ends with "· added N times", N counting this workout too. The count comes from those workouts' `added` rows; nothing extra is stored, so adds from before the exercise was last removed from the template count too.
   - a skipped exercise, or one removed from the workout (a template item with no session row) → "Remove X from template" (unchecked), with a small grey reason under it: "Suggested because you skipped it today", "…you didn't do it today" (no sets, so finishing skips it) or "…you removed it from this workout"
   - more confirmed non-warm-up sets than planned → "X: 3 → 4 sets" (unchecked)

   Checked lines are applied to `template_item`. With no differences, the section is left out.
6. **Note:** the session note, when there is one.

One **Head back** button at the bottom (no second confirm: the workout already ended) applies the checked template changes to `template_item` and closes the page onto the finished workout. ⌄ and the back button do the same. The page's time is the finished duration. The event shows a ✓ mark on the calendar.

Finished sessions stay editable from **View workout**: sets, segments, notes and bodyweight. Edits to bodyweight recompute `totalKg` for that session's bodyweight-style segments.

## 5. Snapshot v2

### Mobile

- `BACKUP_VERSION = 2` (`mobile/src/backup/backup.ts`). Version 2 adds `equipment`, `exercises`, `templateItems`, `workouts`, `workoutExercises`, `workoutSets` and `workoutSetSegments` to the top-level object, plus `archived` on presets and `presetId` on events. Field names match the drizzle column names.
- `parseBackup` accepts v1 (new lists empty, new fields default) and v2, validating each new row's required fields the same way events and presets are checked today.
- Restore wipes and reinserts every table in one transaction, parents before children. After a **v1** restore (no workout data), the exercise seed runs again so the library isn't empty. Every restore (file or server) first cancels the rest timer: its notification is cancelled and its kv-store entry cleared. A restored `active` workout shows the normal workout bubble.
- `buildLocalSnapshot` (`mobile/src/sync/localSnapshot.ts`) reads all tables. File export writes v2.
- One drizzle migration (`npm run drizzle` generates `0010_*`) creates the new tables and adds `event.presetId` and `preset.archived`.

### API

- Flyway `V2__snapshot_body.sql`: table `snapshot` with `user_id bigint primary key references app_user on delete cascade`, `version int not null`, `body jsonb not null`, `received_at timestamptz not null`.
- **Reading the body.** Today the controller binds `@Valid @RequestBody SnapshotDto` (`api/src/main/java/com/impulse/api/controller/SnapshotController.java:23`). Spring ignores unknown properties by default, so the new arrays would be dropped before the service sees them. The endpoint therefore takes the body as a Jackson `JsonNode`:
  1. Check `app == "impulse"` and `version` ∈ {1, 2}. For v2, check the seven new top-level fields are arrays; their contents are not validated server-side yet.
  2. Convert the node to `SnapshotDto` with Spring's auto-configured `ObjectMapper` (it ignores unknown fields such as `archived` and `presetId`), and run the injected Bean Validation `Validator` on it. Violations are mapped to the same 400 body that `GlobalExceptionHandler.java:21-22` produces today for `MethodArgumentNotValidException`.
  3. Write events and presets to their tables exactly as today, and in the same transaction upsert the `JsonNode` into `snapshot`.

  `SnapshotDto`'s version constraint (`SnapshotDto.java:14`, `@Max(1)`) becomes 1–2, and `SnapshotService`'s `VERSION = 1` (`SnapshotService.java:31`) is replaced by that check.
- `GET /me/snapshot` changes its return type to `JsonNode`. It returns `snapshot.body` when a row exists; otherwise it returns today's v1 response built from the tables.
- Known limit: an old v1 app build uploading after a v2 phone replaces the stored body and drops the workouts on the server. The phone keeps them, so the next v2 upload restores them. That's acceptable for now.
- `SnapshotSizeFilter.MAX_BYTES` goes from 5 MB to 20 MB, and its error message changes to match (`api/src/main/java/com/impulse/api/config/SnapshotSizeFilter.java:21,36`). The estimated v2 size for 18 months of training is 1–2 MB (unverified).

## 6. Testing

### Jest (pure modules, no db or expo imports)

- `ghostValues`: same-preset preference, fallback to any preset, extra sets repeat the last set, no history.
- `totalKg`: bodyweight style with and without added load, unknown bodyweight, external style, recompute on bodyweight edit.
- `templateDiff`: added, skipped and extra-set cases, and no differences.
- `restTimer`: start rules for single exercises and for superset members (last vs not last), no rest set, skip/+30 s.
- `setBlocks`: block inheritance, drops, per-side copy and mirroring, default/ghost prefill, round trip to segments.
- `sessionFlow`: done detection, card state, superset row order and next row, progress, collapsed summary, and when a set can be a warm-up.
- `bubblePosition`: snap to the nearest side edge, clamped to the screen.
- `unfinished`: the six-hour check, and when to schedule or cancel the reminder.
- `overlayBubble`: what the bubble over other apps gets (clock, rest split into next exercise and set, ratio clamped), nothing without a workout or when off, and asking only once.
- Backup: v1 parses into v2 shape, v2 round-trip, invalid rows rejected.

### API (JUnit + Testcontainers)

- v2 upload then GET returns the same body.
- v1 upload is still accepted, and GET without a snapshot row returns v1.
- Over 20 MB → 413.

### Manual check on a phone

- The rest notification fires with the screen locked.
- With the bubble allowed, going to the home screen mid-workout shows the bubble; it counts the rest down, taps back into the workout and hides when the app is open.
- Killing the app mid-session → reopen → resume with sets and timer intact.
- Deleting an event with a session keeps the session.
- Deleting a preset with history archives it.

## Out of scope

History import, RPE/pain/readiness check-ins, charts/PRs/volume, guardrails, AI coach, achievements, weigh-ins, food/water, non-band equipment, lb display, server-side validation of v2 workout rows, and two-way sync.

## Appendix: seed exercises

`pattern` → names. Seed areas follow these defaults (editable):
- vertical/horizontal pull: `elbow`, `shoulder`
- handstand and HSPU work: `wrist`, `shoulder`, `trapezius_neck`
- dips and push-ups: `shoulder`, `elbow`, `wrist`
- straight-arm: `elbow`, `shoulder`, `wrist`
- wrist_forearm: `wrist`, `fingers`
- hyperextensions, Jefferson curl and bench leg raises: `lower_back`
- pistol squat: `knee`, `ankle`
- shin and calf raises: `ankle`

| Pattern | Exercises (kind / per side / load style when not `reps` / no / `bodyweight`) |
|---|---|
| vertical_pull | Pull-up, Chin-up, Explosive pull-up, Scapula pull-up, Pull-up negative |
| horizontal_pull | Australian pull-up, Elevated Australian pull-up (belly to bar), False-grip Australian pull-up, Dumbbell row (external), Face pull on rings, Band row |
| straight_arm | Tuck front lever (time), Advanced tuck front lever (time), Tuck front lever raise, Tuck-to-advanced pushout, Reverse deadlift on rings, Arm raise on stomach (external), Straight-arm band lat pulldown, Planche lean (time), Bent-arm hold (time), Straight-arm raise (external), Reverse plank (time) |
| vertical_push | Wall handstand (time), Back-to-wall handstand hold (time), Tuck handstand hold (time), Freestanding handstand (time), Pike push-up on low parallettes, Explosive pike push-up, Elevated deep pike push-up, Wall HSPU, Freestanding HSPU, Banded HSPU, Ring dip, Dip, Shoulder press (external, per side) |
| horizontal_push | Push-up, Push-up on parallettes, Diamond push-up, Pseudo planche push-up |
| arms | Bicep curl (external, per side), Reverse grip curl (external), Tricep extension (external, per side), Skull crusher, Bench dip |
| wrist_forearm | Wrist curl (external, per side), Wrist extension (external, per side), Sideways wrist curl (external, per side), Standing sideways wrist curl (external), Wrist pronation/supination (external, per side), Wrist roller (external), Palm raise, Finger lean (time), False-grip hang (time), Plate pinch (time, external), Index finger plate curl (external, per side), Rice bucket (duration) |
| core | Hollow body raise, Hollow body hold (time), L-sit (time), Leg raise, Hanging leg raise, Dragon flag (time), Compact leg lift, Seated straddle leg lift-off, Pike leg lift, Bridge hold (time), Hyperextension, Lower-back leg raise on bench |
| legs | Pistol squat (per side), Squat (external), Hip thrust (external), Jefferson curl (external), Kettlebell shin raise (external), Calf raise (external), Dragon hip adduction (per side) |
| mobility | Standing pancake hinge, 90/90 hip switch, Butcher's block (time), Overhead lift-over drill (per side), Forearm extensor & flexor stretch (time), Triceps nerve glides |
| cardio | Climbing (duration), Elliptical (duration), Running (duration) |
