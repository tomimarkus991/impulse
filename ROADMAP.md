# Impulse roadmap

**Updated:** 2027-01-02

Impulse helps calisthenics athletes and gym goers balance their plan and avoid injury while keeping training volume and progress up, through workout
logging, check-ins, progress views, rule-based guardrails and later an AI coach. Personal first, usable by others later.

## How to use this file

- Every item keeps its number forever (specs, plans and commits refer to it). The number says nothing about order.
- A new item gets the next free number (**42**) and goes into **Ideas**, with its notes at the bottom.
- Moving an item means moving its row: Ideas → Next → Now → Done. Done rows link to the spec.
- Scope lives in the spec (`docs/superpowers/specs/`). An item without a spec keeps its notes in
  [Notes for items without a spec](#notes-for-items-without-a-spec).

## Now

| # | Item | What | Status |
|---|---|---|---|

## Next

| # | Item | What | Status |
|---|---|---|---|
| 18 | Period tracking | Log the cycle and use the phase in readiness and guardrails. Onboarding gets a step for it once built | Needs a spec |

## Ideas

| # | Item | What | Depends on |
|---|---|---|---|
| 39 | Public roadmap | A public page of planned items that users can vote on | — |
| 38 | Sleep | Log sleep with a nightly goal (e.g. 8 h); sleep apps feed it later | — |
| 37 | Paid tier | Monetize the app: many features go behind a paywall | — |
| 36 | Gym goers | Gym names and aliases in search, weighted lifts ranked first for gym training, ranges that fit a gym split, 2.5 kg barbell steps, bands only where they fit, lateral raises out of Pull, kg badges and gym goals, missing machines | ① (where you train) |
| 6 | AI coach | Questions over your data, plan changes, return-from-break plans, explaining guardrails. Server-side | 1–5 |
| 12 | Trainer view of client workouts | A client grants a trainer read access to their logged workouts | 11, 4 |

## Bug fixes

| Bug | What we know | Status |
|---|---|---|
| Warm-up side text flips | In the second half of a both-ways warm-up (seen on Ankle Circles), the side text switches to the other side mid-timer | Not reproduced on the emulator. Unknown whether −5 s/+5 s, pause or leaving the app came first |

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
| 11 | Send workouts: a preset as a link the receiver adds as their own | [spec](docs/superpowers/specs/2026-12-05-send-workouts-design.md) |
| 26 | Bridge training: exercise settings (a number or a list, up to 2); Belt bridge, Wall bridge and Bridge hold come with them | [spec](docs/superpowers/specs/2026-12-22-exercise-settings-design.md) |
| 28 | Week card and training suggestions: Last week suggestion cards, this week's planned sets, the Next workout card and its nudges | [spec](docs/superpowers/specs/2026-12-21-week-suggestions-design.md) |
| 30 | Plan: slow load steps for an exercise, with a safety check before each step (was Tendon-paced load plan) | [spec](docs/superpowers/specs/2026-12-22-tendon-load-plan-design.md) |
| 33 | Reps in reserve per set: after each work set, how many more reps (or seconds of hold) were left; prefills the finish page's effort; a done card stays open until another card's set is ticked | [spec](docs/superpowers/specs/2026-12-28-reps-in-reserve-design.md) |
| 29 | Suggested next week and goal progress: next week drafted from last week, goal progress lines, the missed-session note, one extra draft for the goal | [goal progress](docs/superpowers/specs/2026-12-28-goal-progress-design.md), [missed day](docs/superpowers/specs/2026-12-28-missed-day-note-design.md), [goal draft](docs/superpowers/specs/2026-12-28-goal-draft-design.md) |
| 9 | Onboarding and hints: first-launch steps, feature hints, the first workout guide, the swipe-to-skip hint, plain words and findable features | [first launch](docs/superpowers/specs/2026-12-28-first-launch-design.md), [feature hints](docs/superpowers/specs/2026-12-28-feature-hints-design.md), [first workout guide](docs/superpowers/specs/2026-12-28-first-workout-guide-design.md), [skip hint](docs/superpowers/specs/2026-12-28-skip-hint-design.md), [plain words](docs/superpowers/specs/2026-12-29-plain-words-design.md) |
| 41 | Workout generator: Make a workout in the calendar add sheet picks a length and body parts, leaves out what your pain rules out (struck through, with why), Add anyway, Save as preset | no spec, notes below |
| 40 | Preset emoji: from the system keyboard, stored apart from the name, shown left of it | no spec, notes below |
| 10 v1 | Food logging: a chat app (ChatGPT, Gemini, Claude) reads the photo and the answer is pasted back; coloured macros, meal icons, logged from the Food today card on the Body tab or the calendar add sheet; meals can be edited and deleted | no spec, notes below |
| 10 water | Water: a row in the Food today card, + 250 ml, long-press for undo, 330 or 500 ml; the goal is 35 ml per kg of the latest weigh-in, 2.5 L with none | no spec |
| 10 targets | Food targets: kcal and protein against daily targets in the Food today card, from the 7-day weight average (else the latest weigh-in); Lose fat, Keep or Build muscle chips in the opened card | no spec |
| 35 | Next-time suggestions from reps in reserve: 3+ in reserve on every work set suggests the next step now, any 0 holds the load; a set inside the goal range is no longer "missed" | [spec](docs/superpowers/specs/2026-12-30-reserve-suggestions-design.md) |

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

v1 (done 2027-01-02) logs food with no AI of our own: ChatGPT, Gemini and Claude buttons copy a prompt and open that app. The user adds
a photo of their food there, and the chat answers with a short description and its macros in a fixed format the user
copies. Pasting it into Impulse logs the meal (like `app/paste-workout.tsx` does for workouts).

Targets (done 2027-01-02) come from bodyweight only: maintenance is 32 kcal per kg, −400 kcal to lose fat and +250 kcal
to build muscle; protein is 2.0 g/kg to lose fat, else 1.8 g/kg. Mifflin-St Jeor was not used because the app has no
age, sex or height. The aim is a phone-only setting (Keep by default), not synced or backed up.

**40 Preset emoji (done 2027-01-02).** The user types an emoji with the phone's own emoji keyboard, no custom picker.
It is stored apart from the title, so anything that reads the name (matching, sharing, search, Warm-up and Rest checks)
keeps working. It sits left of the name; placement is automatic, with no setting and no preview.

**41 Workout generator.** The user picks a length (e.g. 30, 45, 60 min) and the body parts to train. The generator
builds a workout from the library and the user's history, leaving out exercises that load an injured or painful part
(a thumb leaves out grip-heavy pulls and hangs). The screen says what it left out and why, and the user can add any of
them back. Done 2027-01-02: any hand or wrist pain rules out grip work; a user who disagrees turns the pain box off.

**12 Trainer view.** A client grants a trainer read access (invite, accept, revoke), and the trainer sees the client's
logged workouts read-only, from the client's uploaded snapshot. The send-workouts spec's Further Notes sizes it.

**14 Exercise text.** On 2026-12-08, out of 964 exercises: 64 had no instructions, 833 no mistakes, 834 no benefits and
67 no level. Calisthenics first: of its 161 exercises, 32 had no instructions, 46 no mistakes and 47 no benefits.

**18 Period tracking.** Log period days, flow and symptoms, and use the phase in readiness and the guardrails, so
training load fits the cycle.

**29 Suggested next week and goal progress.** The calendar drafts next week from last week and the user's goals: draft
sessions to accept with one tap, move to another day, swap ("Swap to mobility") or fill with exercises. Goals, the days
and time available, equipment and an optional baseline drive it. Goal progress shows as "now +10 kg × 5, goal +20 kg × 5"
with a consistency line, and small records surface in the calendar. Could later build whole workouts.

A skipped day stays skipped: nothing moves into the rest of the week, since cramming its sets into fewer days is a
load spike, the pattern behind the injuries in the 18-month log. When a planned day is missed, a note says so: one
missed session costs next to nothing, and strength and muscle hold for about 2–3 weeks without training (Bosquet et
al. 2013, detraining meta-analysis; check the source before quoting it in the app). The Next workout card's
"furthest behind" pick already shifts the order without adding volume.

**31 Mobility routines.** The guided timer (15) plays sections inside a workout. This adds ready-made mobility sessions
("10 min hips") that play on their own, without being part of a routine.

**34 Library updates reach existing phones.** `seedExercises.ts` copies a library exercise's name, kind, per side, load
style, pattern and areas into the phone database once, so later fixes (like the 2026-12-24 renames) only reach new
installs. Text, muscles, equipment and level already come from `exercises.json` by id on every update. Library
exercises are read-only for users (`ExerciseLibrary.tsx` allows editing only personal ones, plus everything in dev
builds), so on each app start the copied columns can be overwritten from the library. The changed rows then go out with
the next snapshot upload. Dev-build edits to library exercises would be overwritten too.

**35 Next-time suggestions from reps in reserve.** Left out of spec 33 on 2026-12-28: progression (22) has many
rules (ladders, bands, the goal's top), and a few weeks of per-set answers are needed before tuning it.

**36 Gym goers.** From the persona review on 2026-12-29: the app is for regular gym goers too, but its library and
balance logic are tuned for calisthenics. Search misses gym names ("ohp" finds nothing, "bench press" doesn't show the
barbell lift in the top 4, "RDL" shows Hurdle Hops), so the library needs an `aliases` field and plain names for about 15
staples. Suggestions put calisthenics first (bench is 14th for Push); with "Where you train" set to Gym, weighted
exercises could rank first. The weekly ranges are labelled for a calisthenics routine (`patternModes.ts:7`): one leg day
passes Legs 8–15, and Straight arm and wrist ranges keep saying "Pull is behind" to people who row. The kg step is 1 kg
on barbells (`loadCard.ts`), so 100 kg becomes 101 kg; barbells want 2.5 kg and a 2.5 chip. Band chips show on bench
and cable moves. Lateral raises are tagged `straight_arm`, so they count as Pull (32 weighted exercises carry that
tag). No badge is about weighted lifts, and the goals have no "Strength" or "Build muscle". Pec deck, chest-supported
row and assisted pull-up machines are missing, and the kg picker stops at 200 kg. Dumbbell and cable weights are drawn
as plates, and an E-Z bar assumes 20 kg.

**38 Sleep.** Raised on 2026-12-30: sleep matters for recovery when training. First manual logging (hours, maybe
quality) with a goal like 8 h and a line on how the week went against it; later sleep apps feed it (Health Connect on
Android, Apple Health). Open: whether short sleep feeds readiness and the guardrails, like pain and illness do.

**39 Public roadmap.** Raised on 2026-12-30: a public list of planned items where users vote on what comes next.
Open: where it lives (in the app or a web page), who can vote (signed-in users only), and how ideas from users come in.

**37 Paid tier.** Raised on 2026-12-29: monetize the app by putting many features behind a paywall. Open: which
features are paid, price and model (subscription or one-time), and what happens to data from a paid feature when a
subscription ends. Build it before the public launch; invite-only testing doesn't need it.

*Piracy.* A check on the phone can be patched out of the APK, and the phone is the source of truth, so anything that
runs locally (guardrails, progress, drafts) can be unlocked by a cracked copy. Only what the API answers is safe: the
API checks the subscription before it answers, and trusts no "pro" flag sent by the phone. Today the API has sign-in,
snapshot upload and download (`SnapshotController`) and share links (`ShareController`), so cloud backup and restore
is the one paid candidate a cracked APK can't reach. Later the AI coach (6) and trainer view (12) are server-side too.
Local features can still sit behind the paywall; a cracked copy of them mostly reaches people who wouldn't pay.
Extra hurdles: the Play Integrity API (the API refuses modified or sideloaded APKs), Play Console's automatic
protection, R8 shrinking.

*Billing.* Two options, both on Google Play Billing:
- RevenueCat (`react-native-purchases`): ready-made paywall and purchase flow, a webhook tells the API when a
  subscription starts, renews or ends, and iOS works with the same code. Free up to a revenue limit, then a share of
  revenue (check current pricing; from memory about 1% above $2.5k a month).
- Play Billing directly (`react-native-iap`): no fee, but the API must check each purchase with the Google Play
  Developer API and follow renewals and cancellations through real-time notifications (Pub/Sub). iOS is separate work.
Leaning RevenueCat: less server code, and the API still decides from its own record of the subscription.

Server-side split, sketched: a `subscription` table per user, kept current by the webhook; a check on the paid
endpoints (snapshot download first) returns 402 without an active subscription; the app reads the user's plan from
the API to show or hide paid features, and keeps the last answer for offline use.
