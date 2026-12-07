# Beginner Start Design

**Date:** 2026-12-06
**Roadmap:** part of spec 9, Onboarding and hints (`2026-12-02-roadmap.md`)
**Status:** Idea, not designed with the user yet. The decisions below are defaults to grill.

## Goal

Someone new opens Impulse and has a plan they can start today, without knowing exercise names. They say what they want (a stronger body, bigger glutes, their first pull-up), where they train and what gear they have. Impulse builds a beginner routine from the exercise library and puts it on the calendar. A person training at home starts with bodyweight and sees which cheap gear opens up more exercises.

## What the library already gives us

Every number below is from `mobile/src/db/seed/exercises.json`.

- 964 exercises. 495 are `level: "beginner"`.
- `equipment` per exercise: body only (276), barbell (144), dumbbell (108), other (107), cable (79), none (74), machine (62), kettlebells (55), medicine ball (16), exercise ball (12), bands (11), foam roll (11), e-z curl bar (7), parallettes (2).
- `muscles` (primary, secondary) on every exercise and `gluteParts` on 254, so a glute goal can pick by glute part.
- `priority` ranks common exercises above obscure ones (`libraryPriority`, `mobile/src/db/seed/library.ts:57`).
- `progressions` are ladders toward harder exercises (`libraryProgressions`, `library.ts:93`), so a "first pull-up" goal can start on the right step.
- Rep goals already exist: Strength 3–6, Muscle 8–12, Endurance 15–30 (`mobile/src/workout/repGoal.ts`).

## Flow

Shown once, on first launch, before the calendar. Every step can be skipped. Skipping the whole flow leaves today's empty app.

1. **What do you want?** Pick one or two.
   - Get stronger
   - Build muscle
   - Build my glutes
   - My first pull-up / push-up (a calisthenics skill)
   - Get fit and lose fat
   - Move better (mobility, posture)
2. **Where do you train?**
   - At home
   - At a gym
   - I want to start going to a gym
   - Outside (a park with bars)
3. **What do you have?** Only for home and outside. A grid of tiles with pictures: nothing, resistance bands, dumbbells, a kettlebell, a pull-up bar, dip bars or parallettes, rings, a bench. "At a gym" ticks everything.
4. **How often?** 2, 3 or 4 days a week, and about how long: 20, 40 or 60 minutes.
5. **Your plan.** A preview of the routines, with a Start button that saves them and puts them on the calendar.

## How the plan is built

- **Pool:** library exercises at `beginner` level whose equipment the person has. "Nothing" means body only and none.
- **Shape by days:** 2 days gives two full-body routines (A and B). 3 days gives A / B / A, alternating weeks. 4 days gives upper / lower twice.
- **Goal decides the picks and the reps:**

  | Goal | Picks | Rep goal |
  |---|---|---|
  | Get stronger | Compound push, pull, squat, hinge | Strength, or Muscle where the gear is too light |
  | Build muscle | Compound plus one isolation per area | Muscle |
  | Build my glutes | At least half from `gluteParts`, all three parts covered across the week | Muscle |
  | First pull-up / push-up | The skill's progression ladder, at the person's first step, plus support work | Muscle |
  | Get fit | Full body, short rest | Endurance |
  | Move better | Mobility and core | Endurance or a timed hold |

- **Size by time:** 20 minutes gives 3 exercises, 40 gives 5, 60 gives 7. 3 sets each. Rest is 1–3 minutes by rep goal.
- **Warm-up:** each routine starts with 2 library warm-ups (`isWarmup`).
- **Ties go to `priority`,** so a beginner sees a squat before an obscure variation.

## Bodyweight first, gear later

A home plan starts on bodyweight even if the person ticked gear, unless they turn that off. Under the plan, a **"More with gear"** card lists gear they don't have, cheapest first. Each item shows how many more beginner exercises it opens for their goal, plus two examples:

> **Resistance bands** · opens 9 more exercises · Band pull-apart, Banded glute bridge
> **A pull-up bar** · opens 6 more · Hanging knee raise, Negative pull-up

Tapping an item adds it under Equipment (bands already live there; other gear is new, see the open questions). The plan offers to swap in the new exercises.

**Starting at a gym:** "I want to start going to a gym" builds a home bodyweight plan now and a gym plan for later, with machines first. Machines are the easiest to learn alone. The gym plan is saved and stays off the calendar until they tap "I've joined a gym".

## Data

- **Profile:** goals, place, gear, days and minutes. One row, in the snapshot so the API and the coach (spec 6) can read it later.
- **Gear:** extends `equipment` (`mobile/src/db/schema.ts:26`), which only has bands today, with a `type` per item (dumbbell, kettlebell, bar…). Its `type` column already defaults to `"band"`.
- **Routines:** ordinary presets and template items. Nothing new: the person edits them like any routine.
- **Calendar:** weekly events on the chosen days, the same as adding a preset to the calendar now.

## Out of scope

- An AI-written plan: that is spec 6. This is rule-based and works offline.
- Auto-progression after the first weeks: that is spec 4's double progression.
- Shopping links or prices: the gear card names items only.
- Nutrition: spec 10.

## Open questions

1. Is one or two goals right, or rank all of them?
2. Should an experienced person get an "I already train" button that skips straight to an empty app or imports a plan?
3. Gear beyond bands: a new `type` on the equipment table, or a simple "I have" list in the profile?
4. Does "Move better" belong here, or in warm-ups only?
5. Do we need a level question ("Can you do a push-up?") to start skill ladders on the right step, or start everyone on step one?
6. Can the flow be run again later, from Settings, to build a fresh plan?

From the folded Trello cards "What equipment you have?" and "Questions to ask":

7. Can the gear step reuse the existing Equipment screen (`mobile/app/equipment.tsx`)?
8. Which gear beyond bands is worth adding first: rings, parallettes, dumbbells, a weighted vest?
9. Should the exercise library filter by the gear you have, outside onboarding too?
10. Which answers actually change the plan? Drop the rest. How many questions before people quit: 3? 5?
11. Should the AI coach (spec 6) read these answers later? The profile is in the snapshot so it can.
