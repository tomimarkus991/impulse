# Snow sports warm-ups and sport activities

**Date:** 2026-12-21
**Roadmap:** row 27, Standing-only warm-ups and timed exercises for snow sports
**Status:** Design approved

## Problem

The library (`mobile/src/db/seed/exercises.json`, 1,216 entries, batches 1–9) has no snow sport
content and almost no sports as activities. Climbing and Skating exist as `duration` cardio;
Snowboarding, skiing, ball sports and martial arts don't. On the mountain the user wants a
warm-up and short timed exercises that can all be done standing in boots on snow.

The ready-made warm-ups (`mobile/src/workout/readyWarmups.ts`) are general, legs, push, pull,
handstand and core. Several of their drills need the floor or a wall (Cat-cow, Bird dogs, Hip
bridge hold, Knee to wall, Serratus wall slide), so none of them works on a slope.

## Decision

Three parts, no schema change:

1. New library batch 10: sports logged in minutes, standing warm-up drills and timed holds for the
   slope, and standing conditioning for snow sports.
2. Two new ready-made warm-ups, Snowboard and Ski, all standing.
3. The warm-up auto-pick suggests them when a routine holds a snow sport, matched by name.

Left untouched: the schema (no "standing" field), the existing six warm-ups and the warm-up
sheet's layout. Existing library entries stay as they are, except the setup line of the few that
the snow warm-ups reuse and that tell the user to hold a wall or chair (see "What standing means").

## 1. Library batch 10

Built with the fill workflow (`2026-12-09-library-fill-workflow.md`): duplicate check, draft
agents, coach review, beginner review, every entry `checked: true` only after the reviews come
back clean. Text follows `2026-12-08-exercise-text-guide.md`. Every new entry gets `batch: 10`
and a new `uuid4` id, so phones that already have the app receive them through `seedExercises.ts`.

### Sports (activities)

`kind: "duration"`, `pattern: "cardio"`, `loadStyle: "bodyweight"`. Instructions say briefly how
to log it (the session's minutes) and one or two safety lines; no step-by-step technique.

- **Snow:** Snowboarding, Downhill skiing, Cross-country skiing, Ski touring
- **Ball and team:** Basketball, Football, Volleyball, Floorball, Ice hockey, Tennis, Padel,
  Badminton
- **Martial arts:** Karate, Judo, Boxing, Kickboxing, Brazilian jiu-jitsu, Wrestling
- **Other:** Swimming, Hiking, Yoga class, Dancing

Climbing and Skating already exist and are not added again. Any other name that turns out to
duplicate a library entry is dropped, per the workflow.

The three skiing names must contain the word "skiing" or "Ski touring", and Snowboarding must
contain "snowboard", because the auto-pick matches on names (part 3).

### Standing drills and timed holds for the slope

About 15–20 entries, only those the library doesn't already have. Existing standing ones are
reused, not copied: Leg swings, Arm circles, Trunk twists, Single Leg Stand, Standing Hip Circles,
Gate Openers, Side Lunges, Sumo Squat Hold and Narrow Squat Hold. Candidates:

- a wrist and forearm drill for falls;
- an ankle-flex bounce in boots;
- standing torso rotations with arms out (only if it differs from Trunk Twists);
- a skier's tuck hold (timed);
- a single-leg balance with eyes closed (timed);
- a squat hold in riding stance (timed, only if it differs from Sumo Squat Hold);
- side shuffles.

`warmup: true` on the dynamic warm-up moves. Holds are `kind: "time"` without `warmup`, so they
stay library exercises and never go in a ready warm-up: `readyWarmups.test.ts` requires every drill
to have `warmup: true` and every warm-up to take 4–9 minutes.

### Standing conditioning

About 10–15 entries for before the season and on the slope: skater hops, lateral bounds with a
stick, tuck jumps with a soft landing. Again only names the library lacks; Lateral Bound, Knee
Tuck Jump, Single-Leg Lateral Hop, Split Jump and Single Leg Stand exist already.

### What "standing" means

No sitting, kneeling or lying down, and no wall, chair or bench. The snowboard or ski poles may be
held for balance, and the instructions say so where it helps. Every entry in the two drill groups
above meets this; the coach review checks it.

Some existing drills the snow warm-ups reuse open with "hold a wall or chair": Ankle Circles,
Standing Hip Circles, Leg swings (front to back and side to side), Gate Openers and Single Leg
Stand. For each one a snow warm-up uses, every instruction line that names the wall or chair is
edited to offer a pole or the board as well, for example "Hold a wall, a ski pole or your board
with one hand." The rest of the entry stays.

## 2. Snowboard and Ski warm-ups

`ReadyWarmupKey` gains `"snowboard"` and `"ski"`. Two entries are added to `READY_WARMUPS` after
Core, each 6–8 drills, all standing (by the rule above), mixing existing and new library ids:

- **Shared:** a pulse raiser (Run in place or Jumping jacks), ankles, hips, a squat pattern.
- **Snowboard warm-up**, focus "Hips, ankles and wrists": adds hip rotation and the wrist drill
  for falls.
- **Ski warm-up**, focus "Knees, hips and both legs": adds knee tracking (Side Lunges) and
  side-to-side work.

The exact drill lists and targets are chosen in the plan, after the batch 10 ids exist.

`GROUP_NOUN` gets `snowboard: "snowboarding"` and `ski: "skiing"`, so the sheet says "Suggested:
most of this routine is snowboarding (Snowboarding)". `shortTitle`, `warmupsIn`, `addedWarmup`,
`missingDrills`, `templateDiff.ts` and `rewarm.ts` take any key and need no change. The sheet's
chip row already scrolls sideways (`ReadyWarmupSheet.tsx:119`), so eight chips fit.

## 3. Auto-suggest by name

`groupOf` (`readyWarmups.ts`) checks names before the pattern, as it already does for handstands:

- `/snowboard/i` → `snowboard`
- `/\bskiing\b|\bski touring\b/i` → `ski`
- then the existing handstand rule, then `GROUP[pattern]`.

The word boundary keeps "Skipping" and "Fast Skipping" out. Matching names, not ids, means a
user's own "Snowboarding" exercise also gets the warm-up. `pickWarmup`'s scoring is unchanged: a
routine whose only Main item is Snowboarding scores 2 of 2 and gets the Snowboard warm-up.
`warmupFor` uses `groupOf`, so the "for Snowboarding" line follows.

Every other sport is `pattern: "cardio"`, which has no group, so a basketball routine still gets
General. The new slope drills (a skier's tuck hold, for example) don't match either rule, so a
routine made only of them gets the Legs warm-up. That is intended: only the sports name the day.

## Testing

Unit tests in `mobile/src/workout/__tests__/readyWarmups.test.ts`:

- `pickWarmup` returns `snowboard` for Snowboarding, `ski` for Downhill skiing, Cross-country
  skiing and Ski touring, and `general` for Basketball;
- "Skipping" and "Fast Skipping" don't match `ski`;
- every drill id in the two new warm-ups exists in `exercises.json`;
- no drill in the two new warm-ups has a seated, kneeling or lying setup, and none needs a wall:
  every instruction line of each drill either doesn't mention a wall or chair, or also names a
  pole or the board;
- the existing READY_WARMUPS tests (all drills `warmup: true`, 4–9 minutes) pass for both.

In `mobile/src/db/__tests__/library.test.ts`, a batch 10 block: ids are unique uuid4s, batch 10
holds only new ids, every entry is `checked: true`, and the sports on the final list (22 unless
the duplicate check drops one, matched by name) are
`kind: "duration"`, `pattern: "cardio"`, `loadStyle: "bodyweight"`.

Afterwards, check on the phone over adb: a routine with Snowboarding suggests the Snowboard
warm-up, Add puts its drills in the Warm-up section, and the new exercises show up in the library
after the batch seeds.
