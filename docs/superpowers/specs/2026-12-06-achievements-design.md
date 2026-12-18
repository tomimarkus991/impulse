# Achievements — Design

**Date:** 2026-12-06
**Updated:** 2026-12-18
**Status:** Built. Sections below describe the app as it is, including changes made after the first build.
**Roadmap:** spec 7 (`2026-12-02-roadmap.md:29`)
**Depends on:** spec 4, Progress (`2026-12-06-progress-design.md`), for its history query, set rules and PR/first events. Spec 3 (check-ins) supplies sick and injured days and RPE.

## Goal

Make progress feel like collecting. Skill unlocks, strength steps, consistency and smart training each earn a badge card. Rarer cards look better: frames, glow, a holo sheen that moves as the phone tilts, full-art scenes, gold and rainbow foil. Old history counts with its real dates. New unlocks are celebrated on the set that earned them and on the finish page. The user can add goals of their own.

## Decisions

| Topic | Decision | Why |
|---|---|---|
| Kinds | Skill unlocks, strength tracks, consistency, smart training | User chose all four |
| Catalogue | A built-in list plus the user's own goals | User's choice. A fixed list alone gives someone with other exercises fewer badges |
| Celebration | A pop on the set that earned it, and an "Unlocked" card on the finish page | Doesn't interrupt the rest timer |
| Old history | Unlocked with their real dates, no celebration | User's choice |
| Entry | A card on the Progress tab under the record cards: count, the next-closest badge and its progress | Approved mockup |
| Page layout | A badge grid by kind; locked cards are grey with progress under them | User picked A over a list with bars |
| Art | One AI-generated transparent cut-out of a character doing the move, per move. Full-art badges also get an AI scene | One image per move, not per step. User asked for custom character art |
| Rarity | 10 tiers on one ladder plus a Shiny variant, styled after trading-card rarities, with original names | User asked for "like Pokémon"; own names keep the app its own |
| Shiny | Re-hitting a badge's number after a 21+ day gap with no finished workout | Coming back safely is the app's goal. Rejected: big margin, random chance |
| Effects | Drawn in code with `@shopify/react-native-skia`; tilt from Reanimated's `useAnimatedSensor` (rotation) | Per-pixel foil and flames need shaders that plain views can't do. The tilt is read and smoothed on the UI thread: the first version read `expo-sensors` on the JS thread and lagged in prod |
| Storage | Computed from history like Progress. Only goals are stored | Edits, import and restore can't leave a wrong unlock |
| One card per step | Every track step, workout count and streak length is its own badge with its own tier. The grid shows a track's unlocked steps plus its next locked step | Each step has its own rarity, so it needs its own card |
| Build order | The plan does it in two phases. First the logic, screens and goals, with a plain frame per tier and the icon fallback. Then the Skia effects | The effects are a separate body of work, and the logic is useful without them |

## 1. Tiers

Each tier keeps the effects of the tiers below and adds its own.

| # | Tier | Look |
|---|---|---|
| 1 | Chalk | Plain grey frame, art on a dark gradient |
| 2 | Grip | Coloured frame (green), a soft light sweep when opened |
| 3 | Iron | Glowing blue edge, a slow pulsing backlight |
| 4 | Holo | Holo foil on the art window; the rainbow band follows the phone's tilt |
| 5 | Steel | Brushed metallic frame plus Holo |
| 6 | Foil | Etched foil pattern over the whole card, following the tilt |
| 7 | Mural | Full art: the scene fills the card, no frame, the name on a strip |
| 8 | Living Mural | Mural plus Foil, with the scene drifting slowly (parallax with the character) |
| 9 | Gold | Gold card and frame, gold foil, rising sparks, tilt shine |
| 10 | Prism | Rainbow border and foil, an aura behind the character, star field, the character moving separately from the background on tilt |
| ★ | Shiny | A variant of any skill or strength badge: alternate colourway (hue-shifted art and frame), a sparkle burst on open and a ★ on the card |

- **Where it animates:** full effects on the badge detail and the finish card. In the grid every card shows its frame and colours, and only Gold and Prism animate. The Progress tab card shows static thumbnails.
- **Locked:** the same card in greyscale at 40% opacity, with no effects.
- **Reduced motion:** with the system setting on, tilt and animation are off, and each card shows its effect frozen at a neutral angle.

## 2. Screens

### 2.1 Progress tab card

A card between the record cards and Latest (Progress spec 1.1):
- three thumbnails of the newest unlocks
- "Achievements · 14 / 42"
- "Next: <name> · <percent>" with a yellow bar
- a ›

Tapping it opens the Achievements page.

### 2.2 Achievements page (`app/achievements/index.tsx`)

- "‹ Progress", the title, and "14 of 42 unlocked".
- Groups: Skill unlocks, Strength, Consistency, Smart training. Each has its "n / m" count and a 3-column grid of cards.
- Unlocked cards show the name and date. Locked ones show the name and progress ("90%", "5 / 12 wk", or "tuck · 18 s" for a skill).
- Strength ends with the user's goals and a "+ Add a goal" tile.
- Within a group: unlocked first, newest first, then locked by progress, highest first.
- A track shows its unlocked steps plus only its next locked step. Later steps appear once the one before unlocks. Counts and streaks work the same way.
- "n of m unlocked" counts every step of every badge, locked or not.

### 2.3 Badge detail (`app/achievements/[id].tsx`)

- The card large, with full effects.
- Name, kind, and the rule in one line ("Hold a full front lever for 1 s").
- A progress bar with the best value so far, or "Unlocked 12 Nov 2026". Shiny adds "★ Shiny · 3 Mar 2027".
- Skill badges list their ladder steps from `exercise.progressions`, in step order, each ticked with the date of its first working set. A step never logged itself but below a logged harder step is ticked "via <harder step>". Otherwise "not yet".
- A track step's detail lists all steps of its track, each ticked with its date.
- "Open <exercise> progress ›" opens the Progress exercise page.
- A goal's detail has "Delete goal".

### 2.4 New goal sheet

- Exercise (`ExercisePicker`).
- Metric tiles: Added kg, Reps, Hold, No band. Only the ones that fit the exercise's kind are shown.
- A big stepper for the number. Added kg also has "Reps at that load" (1+ by default).
- "Best now: … · n%".
- "Add goal". A goal that the current best already meets can't be added; the sheet says "You've already done this".

### 2.5 In the workout and on the finish page

- **Set pop:** confirming a set that unlocks something shows a gold pill with a trophy icon above the set's ✓ ("Pull-up +30 kg"). It fades after 3 s, gives a light haptic, and never blocks anything. Several unlocks from one set show one pill: "2 achievements". The unlocked rows use the same icon, and a Shiny's corner uses a star icon; no emoji.
- **Finish page:** at the top, above "How hard was it?".
  - The highest-tier unlock of this workout gets a large "Unlocked" card with a context line ("3 reps · after 8 months at +20 kg").
  - The others get small rows.
  - Holo or higher flips in with a success haptic.
  - A Shiny says "★ Shiny comeback".

## 3. Catalogue (`src/achievements/catalogue.ts`)

### 3.1 Skill unlocks

- Built at runtime with `laddersFor` / `progressionsOf` (`mobile/src/workout/progressions.ts:7`), which include the library fallback. Every exercise that some exercise's `progressions` points to (`of`) is a skill badge. That gives 25 in the seed library, and custom exercises on a ladder count too.
- Unlock: the first working set of that exercise.
- Tier from its `level`, read with the library fallback (`mobile/src/db/exerciseInfo.ts:45`):

| level | Tier |
|---|---|
| none | Grip |
| beginner | Grip |
| intermediate | Iron |
| advanced | Steel |
| expert | Mural |
| elite | Gold |

  Mural is the full-art tier. An expert skill whose scene image is missing falls back to the Foil look.
- Progress: the highest ladder step with a working set, divided by the number of steps + 1.

### 3.2 Strength tracks

| Track | Exercise | Metric | Steps → tiers |
|---|---|---|---|
| Weighted pull-up | Pull-up | added kg, ≥ 1 rep | +5 Chalk, +10 Grip, +20 Iron, +30 Foil, +40 Gold, +50 Prism |
| Weighted dip | Dip | added kg, ≥ 1 rep | +5 Chalk, +10 Grip, +20 Iron, +30 Foil, +40 Gold, +50 Prism |
| Pull-up reps | Pull-up | reps, no band, no kg | 5 Chalk, 10 Grip, 15 Iron, 20 Steel, 25 Gold |
| Push-up reps | Push-up | reps, no band, no kg | 10 Chalk, 25 Grip, 40 Iron, 50 Steel |
| Dip reps | Dip | reps, no band, no kg | 10 Chalk, 20 Iron, 30 Steel |
| L-sit hold | L-sit | seconds, no band, no kg | 10 Grip, 20 Iron, 30 Steel, 60 Gold |
| Handstand hold | Freestanding handstand | seconds, no band, no kg | 10 Iron, 30 Steel, 60 Gold |
| Pistol squat | Pistol squat | reps per side, weaker side | 1 Iron, 5 Steel, 10 Gold |

The library has no separate weighted pull-up or weighted dip; duplicates were merged into Pull-up and Dip (`mobile/src/drizzle/0020_merge_duplicates.sql:4`). The weighted tracks are those exercises with added kg. Exercises are matched by library id. The plan resolves the ids from `mobile/src/db/seed/exercises.json`. A track whose exercise is missing from the library is left out. Progress toward a step is the best value divided by the step.

### 3.3 Consistency

- **Workouts:** finished workouts with source app or notion: 10 Chalk, 25 Grip, 50 Iron, 100 Steel, 250 Gold, 500 Prism.
- **No-gap weeks:** Monday–Sunday weeks in a row where every planned training day ended finished, or was marked sick or injured. 4 Grip, 8 Iron, 12 Steel, 26 Foil, 52 Gold.
  - A planned training day is a calendar event whose preset, resolved with `resolveEventPreset` (`mobile/src/workout/planWorkout.ts:31`), exists and is not Rest (`mobile/src/utils/presets.ts:7`). The resolver covers older events with no `presetId`.
  - Rest days are left out entirely, whatever their outcome.
  - Didn't train, or a training day with no outcome and no finished workout, breaks the run.
  - A planned training day that falls on a trip or busy day (roadmap spec 17) is excused like a sick day: missing it doesn't break the run.
  - **Dates:** week-based badges (no-gap streaks and Balanced month) unlock on the Sunday their last week ends. `earnedBy` is that week's last finished workout. Because the week has ended by then, they unlock quietly: no set pop and no finish card.
  - `resolveEventPreset` matches older events by title only among presets that aren't archived (`planWorkout.ts:36`). The plan checks how many imported events this drops.
  - A week with no planned workouts neither breaks nor extends the run.
  - The current week counts once it has ended.

### 3.4 Smart training

- **Balanced month (Holo):** 4 ended weeks in a row with push and pull within 20% of each other (the smaller ≥ 80% of the larger), and both at least 1. Weeks as in Progress spec 2.4. `earnedBy` is the last finished workout of the fourth week.
- **Honest effort (Iron):** RPE logged on 20 finished app workouts in a row.
- **Deload taken (Iron):** an ended week with working sets that is a lighter week as the guardrails define it (below 70% of the average of the 4 full weeks before it, `markedWeeks` in `mobile/src/workout/guardrails/deload.ts`), with no sick or injured day in it. It unlocks quietly on that week's Sunday; `earnedBy` is the week's last training workout. An empty week doesn't count.
- **Came back steady (Holo):** a comeback as the guardrails define it (`comebacks` in `mobile/src/workout/guardrails/rampUp.ts`: the first workout after 7+ days off or a sick or injured day) that was eased in, below 90% of the sets of the 3 workouts before the break, with no sick day, injured day or pain 6+ in the 14 days after. It unlocks quietly once those 14 days have passed, dated the 14th day; `earnedBy` is the comeback workout.

### 3.5 Goals

- A goal is one step on an exercise. The metrics:
  - added kg with at least N reps
  - reps (no band, no kg)
  - hold seconds (no band, no kg)
  - no band (a band-free working set with at least N reps)
- **Tier:** set when the goal is created, from how far it is above the current best.
  - ≤ 10%: Grip
  - ≤ 25%: Iron
  - ≤ 50%: Steel
  - more than 50%, or no best yet: Gold
  - a no-band goal is always Steel
- Goals use the exercise's art.
- **Unlocking:** a goal unlocks only from sets after its `createdAt`, since it can't be added once already met. It unlocks only once and has no Shiny.
- **Deleting:** sets `archivedAt` and hides the goal.

### 3.6 Shiny

A skill badge or a track step earns its Shiny when all of these hold:
- it was unlocked before
- there is a gap of 21+ days with no finished app or notion workout
- the first time its own number (that step's, not the track's highest) is reached again after that gap

The Shiny's date is that set's date. Only the first Shiny counts.

## 4. Evaluation

`src/achievements/evaluate.ts` is pure. Its inputs:
- Progress's working sets and PR/first events (Progress spec, section 4)
- finished workouts with their date, source and RPE
- planned events with their outcome
- the exercises (for ladders, levels and art)
- the goals

It returns, per badge:
- `unlockedAt`
- `earnedBy`: a set id or a workout id
- progress, 0–1 with a label
- `shinyAt` and `shinyBy`

Log-source results (Progress spec 3.1) count for skills, tracks and goals but not for workout counts or streaks.

**New:** the finish page asks `evaluate` for badges whose `earnedBy` or `shinyBy` belongs to the finished workout. The set pop compares `evaluate` for the exercise before and after the confirm. Nothing is stored about having seen a badge. Imported history is never "new", because no current workout earned it.

## 5. Data

### 5.1 `goal` table

| Column | Type |
|---|---|
| id | text, primary key |
| exerciseId | text, not null |
| metric | text, not null: `load` \| `reps` \| `hold` \| `no_band` |
| value | real, not null: kg, reps or seconds; 0 for no_band |
| minReps | int: for load and no_band |
| tier | text, not null |
| createdAt | text, not null |
| archivedAt | text |

Added with a migration.

### 5.2 Backup and sync

- `BACKUP_VERSION` went to 4 (`1223e5c`) and carries `goal`. Versions 1–3 still import, with no goals. Later specs raised it further; it is 9 since body measurements (`mobile/src/backup/backup.ts:25`).
- Restore wipes and reinserts the tables in `TABLES` (`mobile/src/backup/fileBackup.ts:81`), so `goal` is added there.
- The API's version check was widened to accept 4 at the same time.

## 6. Art

- **Cut-outs:** `mobile/assets/badges/<artId>.png`, a transparent PNG, 1024 × 1024, of the character doing the move.
  - Skill badges use the skill's art.
  - Tracks and goals use their exercise's art; a track can name a different art id.
  - Consistency and smart badges use themed art (a calendar flame for streaks, scales for balance, …).
- **Scenes:** `mobile/assets/badges/scenes/<artId>.png`, 1024 × 1434 (the card ratio), only for badges shown as Mural or Living Mural.
- **Registry:** `src/achievements/art.ts` maps art ids to `require()` calls. A missing art id falls back to a white silhouette Ionicon per kind:
  - skill: `body-outline`
  - strength: `barbell-outline`
  - consistency: `flame-outline`
  - smart: `scale-outline`

  So the feature works before any art exists.
- **Prompts:** `docs/badge-art-prompts.md` holds:
  - one shared style prompt (same character, pose framing, lighting and line style, transparent background)
  - one line per art id
  - the scene prompts

  The user generates the images; Claude only writes the prompts.

## 7. Code units

| Unit | Does |
|---|---|
| `src/achievements/catalogue.ts` | Tracks, counts, streaks, smart badges; ladder skills built from exercises |
| `src/achievements/evaluate.ts` | Section 4 |
| `src/achievements/tiers.ts` | Tier order, names, colours, which tiers animate where |
| `src/achievements/art.ts` | Art registry and fallback |
| `src/db/goals.ts` | Goal CRUD |
| `src/db/schema.ts`, a new migration, `src/backup/backup.ts`, `src/backup/fileBackup.ts`, `src/sync/localSnapshot.ts`, `api/.../SnapshotDto.java` | The goal table and backup/sync v4 |
| `src/hooks/useAchievements.ts` | Loads the inputs on focus and runs `evaluate` |
| `src/components/badges/BadgeCard.tsx` | The card at the sizes thumb, grid and large; tier frames and Skia effects; greyscale when locked; reduced motion |
| `src/components/badges/effects/useTilt.ts` | The tilt: Reanimated's rotation sensor, mounted only while a large card is live, eased on the UI thread |
| `src/components/badges/effects/` | One shader or effect per tier (holo, foil, sparks, flames, prism, shiny) |
| `app/achievements/index.tsx`, `app/achievements/[id].tsx` | Screens 2.2, 2.3 |
| `src/components/achievements/` | ProgressTabCard, GoalSheet, UnlockedCard, SetPop |
| `src/components/workout/FinishPage.tsx`, `ExerciseCard.tsx` | Unlocked cards; set pop |
| `package.json` | `@shopify/react-native-skia` |

## 8. Testing

- **Jest (test-first) for `evaluate`:**
  - a skill unlocking on its first set, with its tier from `level`
  - each track step with its date from history
  - workout counts excluding log results
  - the no-gap streak not broken by sick or injured, Rest days ignored whatever their outcome, an older event with no `presetId` resolved by title, and a week with no planned workouts neither breaking nor counting
  - balanced month
  - the RPE streak
  - Deload taken: a lighter week with sets unlocks on its Sunday; not with a sick day, not an empty week, not before the week ends
  - Came back steady: an eased-in comeback unlocks 14 days later; not at full volume, not with pain 6+ in those days, not before they pass
  - goals only counting sets after `createdAt`
  - the goal tier bands
  - Shiny after a 21-day gap, not after a 20-day one, and not for consistency
  - "new" only for the just-finished workout
  - imported history never new
- **`catalogue`:** ladders built from `progressions`, including a custom exercise; a track left out when its exercise is missing.
- **`backup`:** v4 round-trips goals, including restore through `fileBackup`; v1–3 import with no goals.
- **API:** a version-4 snapshot is accepted.
- **On the phone over adb, by Claude:**
  - open the Progress tab card, the grid and a badge detail, and check that tilt moves the foil
  - turn reduced motion on and check the effects stop
  - add a goal and delete it
  - finish a workout that unlocks a badge, and check the set pop and the finish card
- `tsc`, the Jest suite and the API tests pass.

## Out of scope

- Sharing a badge as an image.
- Notifications for unlocks.
- Badges for bodyweight or measurements (spec 8).
- Generating the art inside the app.
- Editing the built-in catalogue in the app.
