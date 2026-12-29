# First-launch steps (roadmap 9, piece ①)

## Why

A clean install goes straight to the Calendar, and three things go wrong right away:

- The notification permission prompt appears at launch with no reason given. `setupNotifications()` in `src/notifications/dailyDigest.ts` asks, and `RootLayoutNav` in `app/_layout.tsx` calls it.
- The empty calendar shows "Nothing planned today · Pull is behind" (`NextNudgeBanner`). Nothing can be behind before anything has been logged.
- The app never asks how experienced the user is, so an expert gets the same beginner-first suggestions as everyone else.

## What the user sees

A full-screen flow at `app/onboarding.tsx`, shown once on a fresh install before the tabs:

- A progress strip at the top: 4 dots, one per question.
- Every question screen has **Skip** in the top right. It moves on and leaves that answer unset.
- Android back goes to the previous screen.

The screens:

1. **Welcome.**
   - Heading: "Plan, log and balance your training".
   - Line under it: "Bodyweight or gym. See what's behind and what to train next."
   - The copy names no single style of training: the app is for calisthenics and regular gym training alike.
   - The **Get started** button, with "4 quick questions · skip any" under it.
2. **Level.** "How much have you trained?"
   - New to this: "Under 6 months, or starting again"
   - Some experience: "Training steadily for 6 months or more"
   - Advanced: "Years in, working toward specific goals"
   - Footer: "Change it any time in Settings".
   - Tapping an option moves on.
3. **Where you train.** "Where do you train?" with Gym / Home / Both.
   - Gym moves on at once.
   - Home or Both opens "What do you have at home?" below it. Multi-select chips: Pull-up bar, Rings, Dip bars, Parallettes, Bands, Weights. Then **Next**.
   - The answer is saved only. Nothing is filtered by it yet.
4. **Goal.** "What are you working toward?"
   - The choices are the Progress tab goal sheet's (`GOALS` in `src/workout/progress/patternModes.ts`), without Custom: Balanced, Pull-up strength, Handstand push-up, Front lever, Legs / running.
   - Multi-select. Picking Balanced clears the others, and picking another goal clears Balanced.
   - **Next** saves through `setTrainingGoal({ goals })`. Balanced saves `{ goals: [] }`.
5. **Notifications.** "Want a nudge?", followed by the four things the app sends: the daily summary, a reminder when a planned workout hasn't started, the next workout on a free day, and a weigh-in reminder (on by default, Mondays only unless changed in Settings; see the weigh-in days fix on branch `fix/persona-bugs`).
   - **Allow notifications** calls `askNotifications()`. Android shows its prompt only at this point. Then it calls `rescheduleReminders()`.
   - **Not now** moves on without asking.
6. The flow closes onto the Calendar with `router.replace("/")`.

Leaving the last screen either way marks onboarding done. If the app is killed mid-flow, the next launch starts the flow from the beginning. Answers already given stay saved.

## Who sees the flow

`RootLayout` decides during its first-run work (presets, `seedExercises`), before `setInitialized(true)`:

- If `onboarding.done` is set, the user goes to the tabs.
- If it isn't set but the database has any workout row, this is an existing install that is updating. The flow is marked done without showing.
- Otherwise the flow shows.

The redirect itself can't run from that effect. `RootLayout` renders null until it is initialized (`_layout.tsx:130`), so no navigator exists yet. Instead, `app/(tabs)/_layout.tsx` renders `<Redirect href="/onboarding" />` while `isOnboardingDone()` is false. `onboarding` is added to the root `Stack` with `headerShown: false` and `gestureEnabled: false`.

## Empty week card

Until the first **finished** workout, the calendar shows a card in place of `NextNudgeBanner`, on the page that shows today. The trigger is a finished workout because `loadProgressSets` reads only finished workouts (`progressHistory.ts:58`).

The card:

- Says "YOUR WEEK IS EMPTY", then "Start with a ready workout".
- **▶ Start {Family}** starts the first-workout suggestion (below).
- **Build my own** opens the Workouts tab, where piece ④'s guide takes over.
- When the suggestion has no routine (`!w?.routine`), only **Build my own** shows. That happens only when every routine is archived (`pickRoutine`, `weekSuggestions.ts:127-135`).
- It is hidden while a workout is in progress, so it never offers a second start.
- It is hidden when a session is planned from today to the end of this week (`cachedPlannedSessions()`), e.g. one accepted from the goal draft, so "empty" is never wrong. The banner then stays hidden too, since nothing is finished yet.

**Where the data comes from:**

- "Nothing finished yet" means `cachedProgressSets()` is empty.
- In that case `loadNextNudge` returns null. That hides the banner and the Progress tab dot, and stops the next-workout notification (`nextWorkoutNudge.ts`).
- `NextWorkoutCard` builds its own suggestion (`NextWorkoutCard.tsx:55-69`), so it gets the same rule: render nothing while `sets` is empty.
- A new `loadFirstWorkout(now, modes, level)` in `src/db/nextWorkout.ts` returns `nextWorkout(...)` without the free-day check.
- `useNextNudge` gains a `first: NextWorkout | null` field, loaded by `loadFirstWorkout` only while nothing is finished. It reloads on the same triggers as `workout`.

**Starting it:**

- The start callback in `progress.tsx:139-154` handles the active-workout check, the reloads, navigation and the error toast. It moves into a shared hook, `useStartNextWorkout()` in `src/hooks/useStartNextWorkout.ts`.
- The Progress card and the empty week card both use it.

**What a fresh install gets:** with zero history, `nextWorkout` falls back to the families order (`nextWorkout.ts:156-160`), so the suggestion is always Pull, on the starter Pull preset. A first pick that follows the goal is out of scope.

## Level ranks suggestions

**Where the tags come from:**

- The library tags each exercise `beginner | intermediate | advanced | expert | elite`, or leaves it null.
- The database column `exercise.level` exists, but `seedExercises` never fills it (`seedExercises.ts:64-72`).
- So the tag is read from the JSON through `libraryInfo(id).level` (`src/db/seed/library.ts`), as the exercise filter does (`exerciseFilter.ts:174`).
- The user's own exercises get null there.

**The tags are rough:** Push-up and Pull-up are tagged intermediate. So the level only reorders suggestions. It never hides an exercise.

**The rule:**

- Number the tags: beginner 0, intermediate 1, advanced 2, expert 3, elite 4.
- Each level has a band: New to this 0–1, Some experience 1–2, Advanced 2–4.
- An exercise's distance is 0 inside the band. Outside it, the distance is how far the tag is from the band. A null tag counts as 0.
- A weighted exercise (`loadStyle === "external"`) always counts as 0. Its tag says how hard the movement is to learn, while the kg is what makes it harder. Of the 514 weighted library exercises none is tagged expert or elite, so without this rule Advanced would push bench, squat and deadlift (intermediate) below bodyweight skills.
- With no level set, every distance is 0 and nothing changes.

The pure function `levelDistance(level, tag)` lives in `src/workout/levelRank.ts`. Two places use it:

- **`suggestExercises`** (`src/workout/exerciseSuggestions.ts`), which builds the picker's "Suggested for X" list. Distance becomes the first sort key inside each pattern queue, before the current seed order and name. Warm-up suggestions are not reranked. `ExercisePicker` passes the level in.
- **`nextWorkout`** (`src/workout/progress/nextWorkout.ts`). It sorts most-recently-done first, then by seed order (`:216`, `:227-231`). Distance goes between the two, so exercises the user already trains keep their place. It takes `level` as an optional input.

**Who passes the level** (each reads it with `getLevel` or `useLevel`):

- `loadNextNudge(now, modes, level)`
- `loadFirstWorkout`
- `NextWorkoutCard`
- `useNextNudge`
- `nextWorkoutNudge.ts`

**Example:** in Legs (same pattern), Advanced puts Pistol squat (advanced) before Bodyweight Squat (beginner). New to this does the reverse.

## Data

The kv-store keys follow the style of `src/settings/trainingGoal.ts`: sync `Storage`, try/catch, and a listener set with `useSyncExternalStore`, so Settings and suggestions redraw when a value changes.

- **`src/settings/profile.ts`**
  - `profile.level`: `"new" | "some" | "advanced"`. Missing means unset.
  - `profile.place`: `{ place: "gym" | "home" | "both"; gear: Gear[] }`. Missing means unset.
    - `Gear` is `"bar" | "rings" | "dips" | "parallettes" | "bands" | "weights"`.
    - Gym saves `gear: []`.
  - Functions: `getLevel`, `setLevel`, `useLevel`, `getPlace`, `setPlace`, `usePlace`. A broken value parses to unset.
- **`src/settings/onboarding.ts`**
  - `onboarding.done`: set to `"1"` once the flow ends.
  - Functions: `isOnboardingDone()`, `markOnboardingDone()`.

## Notification permission

- **Launch:** `setupNotifications()` keeps creating the Android channels and categories, but no longer asks. It returns whether permission is granted.
- **New `askNotifications()`** in `dailyDigest.ts` holds the `getPermissionsAsync` / `requestPermissionsAsync` part.
- **Who calls `askNotifications()`:**
  - the onboarding Allow button;
  - `askPermission` in `app/settings.tsx:113-116`, which today calls `setupNotifications()`;
  - the two other Settings call sites at `:132` and `:141`. Without this change, Settings could never bring up the prompt again.
- **Unchanged:** the measure reminder's own ask in `measureReminder.ts`.
- **New `rescheduleReminders()`** in `src/notifications/rescheduleReminders.ts` takes over the launch reschedule list from `RootLayoutNav`. Launch, app-foreground and the onboarding Allow button call it.
- **Effect on existing installs:** someone who never answered the prompt is no longer asked at every launch. Turning on a Settings toggle still asks.

## Settings

Two rows go in the Training section of `app/settings.tsx`, above Equipment:

- **Your level.** The subtitle is the picked label, or "Not set". It opens a sheet with the three level options.
- **Where you train.** The subtitle is "Gym", "Home · Pull-up bar, Rings" or "Not set". It opens a sheet with the same Gym / Home / Both choice and gear chips.

## Untouched

- The goal sheet on the Progress tab.
- The starter presets (Push, Pull, Legs, Rest).
- The Equipment screen (bands).
- How the next-workout suggestion picks a family.
- The "Where you train" answer, which filters nothing.

## Testing

- `src/workout/__tests__/levelRank.test.ts`: the bands, null tags, weighted exercises at 0, and no level leaving the order unchanged.
- `src/workout/__tests__/exerciseSuggestions.test.ts`: added cases where New and Advanced reorder the same pattern, and nothing is removed.
- `src/workout/progress/__tests__/nextWorkout.test.ts`: level reorders exercises never done, and an exercise done recently keeps its place.
- `src/settings/__tests__/profile.test.ts`: parsing missing and broken values, and a round trip.
- `src/db/__tests__/nextWorkoutDb.test.ts`:
  - `loadNextNudge` returns null with nothing finished;
  - `loadFirstWorkout` returns the Pull suggestion on a fresh install.
- Component tests for the onboarding screens:
  - on the Goal screen, Balanced and the other goals clear each other;
  - Skip leaves the answer unset.
- Emulator, starting from cleared app data:
  - the flow shows, with no permission prompt at launch;
  - Allow brings up the prompt;
  - the Calendar shows the empty week card instead of "Pull is behind";
  - after finishing one workout the card is gone;
  - a relaunch doesn't show the flow again;
  - a Settings toggle still brings up the prompt after Not now;
  - an install that already has workouts goes straight to the Calendar.
