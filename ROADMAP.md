# Impulse roadmap

**Updated:** 2026-12-22

Impulse helps a calisthenics athlete avoid injury while keeping training volume and progress up, through workout
logging, check-ins, progress views, rule-based guardrails and later an AI coach. Personal first, usable by others later.

## How to use this file

- Every item keeps its number forever (specs, plans and commits refer to it). The number says nothing about order.
- A new item gets the next free number (**35**) and goes into **Ideas**, with its notes at the bottom.
- Moving an item means moving its row: Ideas → Next → Now → Done. Done rows link to the spec.
- Scope lives in the spec (`docs/superpowers/specs/`). An item without a spec keeps its notes in
  [Notes for items without a spec](#notes-for-items-without-a-spec).

## Now

| # | Item | What | Status |
|---|---|---|---|
| 26 | Bridge training | Exercise settings (a number or a list, up to 2), with Belt bridge (notch) and Wall bridge (feet, touch) | Specced: [spec](docs/superpowers/specs/2026-12-22-exercise-settings-design.md) |
| 28 | Week card and training suggestions | The Progress tab's week card explains its advice and suggests plan changes; grows into a suggestion engine | Built: Last week suggestion cards ([design](docs/superpowers/specs/2026-12-21-week-suggestions-design.md)), this week's planned sets on the card, the Next workout card (the group furthest behind over 7 days, only the missing sets, capped at 10 per group and 6 per pattern, skipped for 2 days after training, Start), nudged on free days by a calendar banner, the Progress tab dot and a notification |
| 29 | Suggested next week and goal progress | The calendar drafts next week from last week and your goals; goal progress lines | Built: from Friday, next week shows last week's sessions as drafts (Accept, Accept all, Move, Swap to mobility, Drop, Dismiss). Next, after 9: drafts from goals, goal progress lines, re-weighting a skipped day |

## Next

| # | Item | What | Status |
|---|---|---|---|
| 11 | Send workouts | Send a routine as a link; the receiver adds it as their own without an account | Specced, ready to build: [spec](docs/superpowers/specs/2026-12-05-send-workouts-design.md) (was GitHub issue #4) |
| 18 | Period tracking | Log the cycle and use the phase in readiness and guardrails. Before onboarding, so a new user sets it up from the start | Needs a spec |
| 9 | Onboarding and hints | First-launch tutorial, hints when a feature first matters, swipe-to-skip hint. Also picks the goals that 29 needs | Needs a spec. After 18 |

## Ideas

| # | Item | What | Depends on |
|---|---|---|---|
| 33 | Reps in reserve per set | After each set, a quick "how many more could you have done? 0 / 1 / 2 / 3+" instead of judging the whole workout 1–10 at the end | 30 |
| 30 | Tendon-paced load plan | Slow monthly load steps for tendon-heavy helpers, with a safety check before each step | 3, 4, 16, 22 |
| 10 | Food and water | Calorie, protein and water logging with targets from the 7-day weight average | 8 |
| 6 | AI coach | Questions over your data, plan changes, return-from-break plans, explaining guardrails. Server-side | 1–5 |
| 12 | Trainer view of client workouts | A client grants a trainer read access to their logged workouts | 11, 4 |

## Done

| # | Item | Spec |
|---|---|---|
| 1 | Workout logging | [spec](docs/superpowers/specs/2026-12-02-workout-logging-design.md) |
| 2 | History import from `Workouts.md` | no spec |
| 3 | Check-ins (RPE, pain by area and side, illness) | [spec](docs/superpowers/specs/2026-12-05-check-ins-design.md) |
| 4 | Progress (trends, PRs, weekly volume, push / pull) | [spec](docs/superpowers/specs/2026-12-06-progress-design.md), [tab redesign](docs/superpowers/specs/2026-12-16-progress-tab-redesign-design.md) |
| 5 | Guardrails | [spec](docs/superpowers/specs/2026-12-08-guardrails-design.md) |
| 7 | Achievements, with levels, drawn cards and celebrating | [spec](docs/superpowers/specs/2026-12-06-achievements-design.md), [redesign](docs/superpowers/specs/2026-12-18-achievements-redesign-design.md) |
| 8 | Bodyweight and measurements | [spec](docs/superpowers/specs/2026-12-02-body-measurements-design.md) |
| 13 | Ready-made warm-ups | no spec |
| 15 | Guided timed sessions (plays any workout section). Standalone mobility routines moved to 31 | [spec](docs/superpowers/specs/2026-12-09-warmup-timer-design.md) |
| 16 | Body log | [spec](docs/superpowers/specs/2026-12-09-body-log-design.md) |
| 17 | Days off: trips and busy days | no spec |
| 19 | Left and right side check | [spec](docs/superpowers/specs/2026-12-18-left-right-check-design.md) |
| 20 | Exercise groups | [spec](docs/superpowers/specs/2026-12-18-exercise-groups-design.md) |
| 21 | 1RM estimates | [spec](docs/superpowers/specs/2026-12-18-1rm-estimates-design.md) |
| 22 | Progression suggestions | [spec](docs/superpowers/specs/2026-12-18-progression-suggestions-design.md) |
| 23 | Coming back after a long pause | [spec](docs/superpowers/specs/2026-12-14-pause-resume-design.md) |
| 24 | Training tab (Presets, Exercises, Groups) | [spec](docs/superpowers/specs/2026-12-21-training-tab-design.md) |
| 25 | Create exercise in steps | [spec](docs/superpowers/specs/2026-12-21-create-exercise-steps-design.md) |
| 27 | Snow sports: standing warm-ups and sports | [spec](docs/superpowers/specs/2026-12-21-snow-sports-and-sports-design.md) |
| 14 | Fill in exercise text (all 1254 library exercises checked) | [guide](docs/superpowers/specs/2026-12-08-exercise-text-guide.md), [workflow](docs/superpowers/specs/2026-12-09-library-fill-workflow.md), [open notes](docs/superpowers/specs/2026-12-24-library-fill-notes.md) |
| 34 | Library updates reach existing phones (renames and field fixes overwrite the phone's copy on each app start) | no spec |
| 31 | Mobility routines: six ready-made routines on Training → Mobility; Play makes a routine once and opens the guided timer | no spec |
| 32 | Notification settings: the weigh-in has its own switch and time (08:00), the light version offer is Auto (usual start + 2 h, else 19:00) or a fixed time | no spec |

## Cross-cutting decisions

- **Phone is the source of truth.** The app works offline; a one-way snapshot upload sends data to the API
  (`2026-10-10-api-auth-and-snapshot-upload-design.md`). Each spec that adds data extends the snapshot format.
- **Multi-user ready, single user first.** Data is per account. The exercise library is global and read-only for users (they make their own exercises instead); app updates bring library changes to every phone.
  Equipment is per user. Load is stored in kg.
- **Guardrails before the coach.** Rules are cheap, testable and work offline. The coach explains them.
- **Structured data and injury signals first, motivation and nutrition last.** The 18-month log (`docs/## Workouts.md`)
  shows progress lost to injuries after volume jumps, restarts at full volume after illness, exercises that quietly
  drop out, and copied sessions hiding real numbers.

## Notes for items without a spec

**32 Notification settings.** Let the user choose when each kind of notification comes. Only the digest time
(10:00) can be changed today (`settings/notificationSettings.ts`). Start with the "try it lighter?" offer on a planned
day not started: today it comes 2 h after the user's usual start on that weekday, or at 14:00 without enough history
(`FALLBACK_OFFER` in `notifications/lightOffer.ts`). Change that 14:00 default to 19:00, and let the user set their own
time. The morning weigh-in reminder comes at 08:00 by default; let the user change its time or turn it off.

**6 AI coach.** Questions over your data, plan adjustments, return-from-break plans, explaining guardrail warnings.
Server-side, reads the snapshot.

**9 Onboarding and hints.** A short tutorial on first launch, and hints at the moment a feature is first useful. Include
swipe-to-skip: the first time a workout opens, show once that a set can be dragged left to skip it (an earlier
peek-and-hint-line version, shown every workout, was removed). Goals chosen here (weighted pull-ups, handstand, front
lever, general balance) drive 29.

**10 Food and water.** Calorie/protein and water logging. Daily targets from spec 8's 7-day weight average and the
user's goal, which the user can override: calories = maintenance (Mifflin-St Jeor × activity factor), −300 to −500 kcal
for fat loss, +200 to +300 kcal for muscle gain; protein 1.6–2.2 g/kg (top of the range in a deficit); fat ≥ 0.8 g/kg,
about 25–35% of calories; carbs fill the rest.

**12 Trainer view.** A client grants a trainer read access (invite, accept, revoke), and the trainer sees the client's
logged workouts read-only, from the client's uploaded snapshot. The send-workouts spec's Further Notes sizes it.

**14 Exercise text.** On 2026-12-08, out of 964 exercises: 64 had no instructions, 833 no mistakes, 834 no benefits and
67 no level. Calisthenics first: of its 161 exercises, 32 had no instructions, 46 no mistakes and 47 no benefits.

**18 Period tracking.** Log period days, flow and symptoms, and use the phase in readiness and the guardrails, so
training load fits the cycle.

**26 Bridge training.** Belt bridge: stand, tilt the pelvis, push the chest to the ceiling with the arms up holding a
numbered belt, and lean back until the belt touches the ground; progress is the belt notch (1 is the longest, and the
belt gets shorter as the bridge gets deeper). Wall bridge progressions: feet raised on a height, touch the wall with the
nose, then chin, then chest, then lower on chairs; logged as a stage from an ordered list, since none of today's
tracking types (reps, time, load, band) can hold it.

**28 Suggestion engine (later steps).** A rolling 7–14 day balance of weekly sets per movement bucket against target
ratios from the user's goal, aware of how recently each was trained, then a "suggested next workout" card that fills
3–5 exercises for the most neglected bucket. Build order: tag every exercise cleanly, a read-only balance card, the
single-workout nudge, then onboarding goals (9) and a suggested next week (29).

**29 Suggested next week and goal progress.** The calendar drafts next week from last week and the user's goals: draft
sessions to accept with one tap, move to another day, swap ("Swap to mobility") or fill with exercises. A skipped day
re-weights the rest of the week instead of failing it. Goals, the days and time available, equipment and an optional
baseline drive it. Goal progress shows as "now +10 kg × 5, goal +20 kg × 5" with a consistency line, and small records
surface in the calendar. Could later build whole workouts.

**30 Tendon-paced load plan.** For tendon-heavy helper exercises such as straight arm raises (a planche helper), where
load should rise slowly, about +1 kg a month. An exercise gets a plan: the current load, a target (10 kg) and a monthly
step. The app says when the next step is due and checks it is safe first: every set at the current load done cleanly
for a few sessions, low RPE, and no pain in that area in the check-ins or body log. Otherwise it holds the load and says
why. After an injury it starts below the old best and climbs back at the same pace. Example: the July best was higher,
an August blood draw injured the tendon, and on 2026-12-21 8 kg × 10 felt good, so the next step is 9 kg once 8 kg has
been solid for a month.

**31 Mobility routines.** The guided timer (15) plays sections inside a workout. This adds ready-made mobility sessions
("10 min hips") that play on their own, without being part of a routine.

**33 Reps in reserve per set.** Rating a whole workout 1–10 at the end is hard, especially after sets taken to failure. Ask
per set instead: "how many more could you have done? 0 / 1 / 2 / 3+" (reps in reserve), one tap, skippable. The tendon
plan (30) then counts a session as clean only if its sets left 2 or more in reserve, and the progress suggestions can
tell a hard week from a light one. Touches set logging, so it needs a spec.

**34 Library updates reach existing phones.** `seedExercises.ts` copies a library exercise's name, kind, per side, load
style, pattern and areas into the phone database once, so later fixes (like the 2026-12-24 renames) only reach new
installs. Text, muscles, equipment and level already come from `exercises.json` by id on every update. Library
exercises are read-only for users (`ExerciseLibrary.tsx` allows editing only personal ones, plus everything in dev
builds), so on each app start the copied columns can be overwritten from the library. The changed rows then go out with
the next snapshot upload. Dev-build edits to library exercises would be overwritten too.
