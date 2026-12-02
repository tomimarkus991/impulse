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
- Band chips in the set editor show the picture tinted in the band colour, plus the name. Tapping a chip cycles wraps: off → ×1 → ×2 → off.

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

- Exercises are grouped by section (Warm-up → Main → Accessory). Superset members are joined into one card.
- An exercise card shows:
  - the name, and the carried note (`workout_exercise.note`, prefilled from this exercise's last workout_exercise in this preset, otherwise from `template_item.note`)
  - the target, e.g. `3 × 6–8 · rest 3 min`
  - one row per planned set
- **Ghost values:** set *n* shows set *n* of this exercise's most recent `workout_exercise` that belongs to a **finished** session and has at least one confirmed set (skipped rows are passed over). The same preset is preferred, falling back to any preset. When this session plans more sets than last time had, the extras repeat last time's final set. Ghost text looks like `8 · +14 kg` or `12 · Gornation heavy ×2` or `5L 5R`. With no history the row is empty.
- **✓** confirms the ghost as-is: it creates the set and copies its segments, recomputing `totalKg` with today's bodyweight. **Tapping the row** opens the editor:
  - reps/seconds stepper
  - load field
  - band chips
  - side
  - **+ segment** (partial / negative / extra)
  - warm-up toggle

  Saving the editor confirms the set.
- **Card actions:** + set, edit or delete a confirmed set, skip (asks for an optional reason, saved to `note`), edit note.
- **Screen actions:** + exercise (status `added`), finish, discard (deletes the session after a confirmation).

### Rest timer

- Confirming a set starts a countdown from `workout_exercise.restSec`. For a superset member that isn't the group's last exercise, there is no timer; the next member is highlighted instead. With no rest set, there is no timer.
- A bottom bar shows the time left, **+30 s** and **Skip**. Confirming the next set cancels the timer.
- When the timer starts, a local notification is scheduled for its end time with `expo-notifications` (already set up in `mobile/src/notifications/dailyDigest.ts`). It is cancelled on skip, cancel or finish. In the foreground the phone vibrates instead of showing a notification.
- The timer's `endsAt` and notification id are kept in the kv-store, so the bar is restored after the app restarts.
- Rest notifications use `data.type = "rest"`. The digest only cancels its own type (`mobile/src/notifications/dailyDigest.ts:41-44`), so the two don't interfere.

### Interruptions

- Every confirm or edit is written to SQLite immediately.
- On app start, an `active` session shows a banner on the calendar ("Push · started 14:10 · Resume / Finish"). After 6 hours the banner says "unfinished".

### Finishing

1. **Summary:** duration, sets done vs planned per exercise, skipped exercises, and the session note.
2. **Template update checklist.** One line per difference from the template:
   - an added exercise → "Add X to template" (checked by default)
   - a skipped exercise → "Remove X from template" (unchecked)
   - more confirmed non-warm-up sets than planned → "X: 3 → 4 sets" (unchecked)

   Checked lines are applied to `template_item`. With no differences, the step is skipped.
3. `status = finished`, `finishedAt = now`. The event shows a ✓ mark on the calendar.

Finished sessions stay editable from **View workout**: sets, segments, notes and bodyweight. Edits to bodyweight recompute `totalKg` for that session's bodyweight-style segments.

## 5. Snapshot v2

### Mobile

- `BACKUP_VERSION = 2` (`mobile/src/backup/backup.ts`). Version 2 adds `equipment`, `exercises`, `templateItems`, `workouts`, `workoutExercises`, `workoutSets` and `workoutSetSegments` to the top-level object, plus `archived` on presets and `presetId` on events. Field names match the drizzle column names.
- `parseBackup` accepts v1 (new lists empty, new fields default) and v2, validating each new row's required fields the same way events and presets are checked today.
- Restore wipes and reinserts every table in one transaction, parents before children. After a **v1** restore (no workout data), the exercise seed runs again so the library isn't empty. Every restore (file or server) first cancels the rest timer: its notification is cancelled and its kv-store entry cleared. A restored `active` workout shows the normal resume banner.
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
- `sessionResume`: active banner, the 6-hour "unfinished" threshold.
- Backup: v1 parses into v2 shape, v2 round-trip, invalid rows rejected.

### API (JUnit + Testcontainers)

- v2 upload then GET returns the same body.
- v1 upload is still accepted, and GET without a snapshot row returns v1.
- Over 20 MB → 413.

### Manual check on a phone

- The rest notification fires with the screen locked.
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
