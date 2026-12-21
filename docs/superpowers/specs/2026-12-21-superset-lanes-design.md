# Superset card as lanes: design

Date: 2026-12-21. Status: approved design (layout B, picked from three pictures). Not built yet.

## Why

On a running workout, a superset card (A1, A2, …) is hard to read:

- **The warm-up box has no owner.** It sits under the A2 header but never says it belongs to A2.
  For example, Push's "Warm-up · 1 of 1 · 4L 4R · 2.5 kg" belongs to Sideways wrist curl.
- **Each exercise appears in three places:** its name and plan in the header, its set row under
  "Round 1", and its − + box at the bottom. You have to match "A2" across rows to know which reps
  belong to which name.

## Layout B: one lane per exercise

The card is a stack of lanes, one per exercise in group order (A1, A2, …).

- **The lane's left edge** is a 3px line in the exercise's group colour: A1 blue `#0A84FF`, A2 purple
  `#BF5AF2`. A3 and later use the next colours from the app's categorical set; pick them in the plan.
  The letter badge uses the same hue as a fill at about 20 % (`#0A84FF33` / `#64D2FF` text for A1,
  `#BF5AF233` / `#DA8FFF` text for A2).
- **Lane header:**
  - the badge, the exercise name (it opens the exercise like today's "›"), and ⋯ (the exercise's
    menu, as now);
  - under them, the plan line ("1 × 15 · rest 0:15"), then the "Log:" line, the routine note and
    any guardrail lines that card shows today, all inside the lane.
- **The warm-up box** (`WarmupBox`) sits inside its own exercise's lane, under the header and above
  that exercise's sets. Its look and its skip, ⋯ and ✓ stay as today. Being inside the lane is what
  shows whose it is.
- **Sets:** the exercise's set rows follow its warm-up. Each row starts with a small round label
  ("R1", "R2", … in `#a1a1a6`, 12px) in place of the A1/A2 badge, then the value, the tag button and
  ✓, as rows look today.
  - The next set to do keeps today's highlight. The order stays as now: A1 R1, A2 R1, A1 R2 and so on.
    The highlight jumps between lanes, which the round labels make easy to follow.
- **Round − + (user's choice):** one line under the last lane reads "Round {n} of {total}", with a −
  and a + button. + adds one planned set to every exercise in the group, and − removes the last
  unlogged set from each. The per-exercise − + boxes at the bottom go away.
  - Uneven set counts stay possible through each exercise's ⋯ menu, if it offers that today.
    Otherwise they're out of scope here.
- **"ROUND 1" dividers** and their collapse chevrons are removed. The round labels on the rows
  replace them.

Everything else on a superset card behaves as today: logging, tags, notes, rest timers, guardrail
actions, collapse to a summary line once done, and the group frame from `groupRuns`.

## Code

- **Where:** `mobile/src/components/workout/ExerciseCard.tsx`, the group / superset branch, and the
  handlers it calls in `mobile/app/workout/[id].tsx`.
- **Wait for the other session:** another session is reworking this card and `groupRuns.ts`
  (spec 20 group frames) with uncommitted changes. Build this only after that work is committed,
  and start from its code.
- Find the current per-exercise − + handlers and reuse them for the round − +: call each member's
  add or remove-set handler once.
- Icons come only from `components/ui/Icon.tsx`.
- The `P` text component always adds `text-text`, which beats `text-[#hex]` classes. Set text
  colours with `style={{ color }}`.

## Out of scope

- Single-exercise cards.
- The routine editor (`app/presets/[id].tsx`) and its superset look.
- Changing the order sets are done in.

## Testing

- Unit-test any new pure helper, such as the round count, or the set to add or remove for each
  member on round − +.
- Emulator check on a copied dev db (the emulator isn't signed in, so nothing syncs):
  - Push has the A1 Igor shoulder system + A2 Sideways wrist curl superset; use it, or any workout
    with a superset.
  - The warm-up sits in A2's lane.
  - ✓ moves the highlight A1 R1 → A2 R1.
  - Round + adds a set to both lanes, and round − removes them.
