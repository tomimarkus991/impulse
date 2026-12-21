# Focus, normal and maintain per pattern (roadmap row 28, step 2)

The week card (`mobile/src/components/progress/WeekVolumeCard.tsx`) judges every movement pattern
against one fixed range (`WEEK_TARGET` in `workout/progress/weeklyGuide.ts`). Someone training for a
handstand push-up is told to do 6–10 horizontal push sets a week. Nothing explains why, and the goal
is ignored.

This change gives each pattern a **mode**: focus, normal or maintain. A **goal** sets the modes, and
a small menu on each card changes one pattern. Each suggestion card also gets a short why line and a
"Why it matters" text.

It builds on step 1, the suggestion cards (`2026-12-21-week-suggestions-design.md`, commit
`ed2d08a4`). Design approved 2026-12-21: card layout B, a fixed goal list plus Custom.

## 1. Modes and ranges

Every pattern with a normal range has a mode. Arms and cardio have no range, so they have no mode,
no band and no advice. That is the same as today.

- **normal**: today's `WEEK_TARGET`.
- **maintain**: about a third of normal, at least 2 sets.
  - Young adults kept their strength and size for 32 weeks on a third of their training volume
    ([Bickel et al. 2011](https://pubmed.ncbi.nlm.nih.gov/21131862/)).
  - A review found one session and one set per exercise a week holds strength, as long as the sets
    stay hard ([Spiering et al. 2021](https://pubmed.ncbi.nlm.nih.gov/33629972/)).
  - Formula: `min = max(2, ceil(min / 3))`, `max = max(min + 1, ceil(max / 3))`. A pattern with no max
    keeps no max.
- **focus**: 1.5 × normal, rounded up. `min = ceil(min × 1.5)`, `max = ceil(max × 1.5)`. This is a
  first guess, not from research. Say so in a comment, as `WEEK_TARGET` does.

The resulting ranges. A unit test pins them.

| Pattern | Normal | Maintain | Focus |
| --- | --- | --- | --- |
| vertical_pull, horizontal_pull, vertical_push, horizontal_push | 6–10 | 2–4 | 9–15 |
| straight_arm | 3–6 | 2–3 | 5–9 |
| legs | 8–15 | 3–5 | 12–23 |
| core | 4–8 | 2–3 | 6–12 |
| wrist_forearm | 2–6 | 2–3 | 3–9 |
| mobility | 3+ | 2+ | 5+ |

## 2. Goals

| Goal id | Label | Focus | Maintain |
| --- | --- | --- | --- |
| `balanced` | Balanced | none | none |
| `hspu` | Handstand push-up | vertical_push | horizontal_push |
| `front_lever` | Front lever | straight_arm, horizontal_pull, core | none |
| `pull_up` | Pull-up strength | vertical_pull | legs |
| `legs` | Legs / running | legs | vertical_push, horizontal_push |
| `custom` | Custom | as set | as set |

Every pattern a goal doesn't name is normal.

- **Stored setting:** `{ goal: GoalId, modes: Partial<Record<Pattern, Mode>>, from?: GoalId }`. It is
  JSON in the kv store (`expo-sqlite/kv-store`) under the key `progress.trainingGoal`, written the way
  `settings/chartRange.ts` does it: sync get and set, each wrapped in try/catch. The file is the new
  `mobile/src/settings/trainingGoal.ts`.
  - `modes` is used only for `custom`. For the named goals, the modes come from the table above.
  - The default, when nothing is saved or the value can't be read, is `balanced`.
  - The setting is local and not synced, like the other settings.
- **Changing one pattern**, with ⋯ (§4) or a switch in the goal sheet (§3), on a named goal switches to `custom`. It copies that goal's
  modes, applies the change, and sets `from` to the old goal. The header then reads
  "Custom (from Handstand push-up)".
  - Picking a named goal in the sheet replaces everything and clears `from`.
  - Changing a pattern while on `custom` only edits `modes`.
- **Default after a change:** a change via ⋯ on `balanced` also switches to custom, with
  `from: "balanced"`.

## 3. The week card

- **Goal line:** the header row (arrows and week title) is unchanged, because its one line has no
  room. Under it sits a tappable line: "Goal: {goal label} ›" in 12px `#8E8E93`, with the label in
  `#64D2FF`. It opens the goal sheet. With `balanced`, it reads "Goal: Balanced ›".
- **Goal sheet:** title "What are you training for?". `Sheet` (`components/ui/Sheet.tsx`) with
  `fill`, with the content inside a `SheetScrollView` so it scrolls (`fill` drops the sheet's own
  ScrollView). Two parts:
  1. **The goal list.** Six rows, styled like `RoutinePickSheet.tsx`'s, each with a subtitle:
     "Focus: …" and "Maintain: …", using the labels from `PATTERN_LABEL`. Balanced reads "Every
     pattern at its normal range". Custom reads "Your own mix, set below". The current goal is
     marked with a `check` icon.
     - Tapping a named goal saves it, clears `from`, and keeps the sheet open, so the switches
       below show its modes.
     - Tapping Custom while on a named goal copies that goal's modes into `modes` and sets `from` to
       it. While already on Custom, it does nothing.
  2. **"Each pattern".** One row per pattern with a range, in `PATTERNS` order: the label on the left
     and a three-way switch on the right, Focus · Normal · Maintain (`SlidingTabs` from
     `components/ui/SlidingTabs.tsx` with a small `fontSize`, e.g. 12, or three small chips if it doesn't fit).
     The switches show the current modes. Changing one applies `withMode` (§2), which turns a named
     goal into Custom.
  - The sheet closes by drag, back, or a "Done" button at the bottom.
- **Chart rows:**
  - The band is the pattern's mode range.
  - A maintain band is grey: fill `#FFFFFF14`, dashed border `#FFFFFF55`. Focus and normal bands stay
    green.
  - After the pattern name comes a small tag: "focus" (blue, `#0A84FF33` fill and `#64D2FF` text) or
    "maintain" (grey, `#FFFFFF1A` fill and `#A1A1A6` text). Normal has no tag.
  - The range text on the right is the mode range.
  - The value's colour (under, in, over) is judged against the mode range. In **maintain**, going
    above the max is fine: more than the minimum dose is never a problem. So it is "in" (green), with
    no over line. Focus and normal keep today's over handling.
  - The chart row's `targetStatus` call in `WeekVolumeCard.tsx` passes the mode, so a maintain value
    above its max stays green.
  - The chart scale (`WeekVolumeCard.tsx`, the `scale` calculation) uses the mode ranges too, so a
    focus band fits.
  - **Legend:** when any shown pattern is in maintain, a grey swatch and "maintain" are added after
    "suggested".
- **Advice lines on This week and older weeks:** they use the mode ranges, through the same
  functions.
- **Suggestion cards on Last week:** they use the mode ranges. That changes the gap, `n` and the
  routine pick's input. The routine pick itself doesn't change.

## 4. A suggestion card (layout B)

```
Horizontal push · 0 sets [maintain]              −2  [⋯]
Under its 2–4 maintain range for Handstand push-up.
Why it matters ›
┌──────────────────────────────────────────────────┐
│ [thumb] Add 2 × Diamond push-up to Push   [ Add ] │
│         you did it 14 Sep · change               │
└──────────────────────────────────────────────────┘
```

- **Title row:** the pattern and its sets, the mode tag (none for normal), the orange `−gap`, then a
  ⋯ button.
- **Why line**, replacing step 1's two lines (usual + streak):
  - **maintain or focus:** "Under its {range} {mode} range for {goal}." `{goal}` is the named goal's
    label, or "your goal" on Custom. `goalForWhy(setting)` in `patternModes.ts` returns it.
  - **normal, avg > 0:** "{gap} short of its {range} range. Usually {usual} a week." `usual` is step
    1's rounding, so avg 0.25 reads "under 1".
  - **normal, avg 0:** "{gap} short of its {range} range. You had none the 4 weeks before either."
  - **Streak, in every mode:** when 3 or 4 of the 4 weeks before were also under the mode range, add
    " Under it {n} of the last 4 weeks." on the same line.
- **"Why it matters ›":** a link that opens the pattern's text (§5) under it, with a left accent
  border in `#64D2FF`. Tapping the link again closes it. "›" turns to "⌄" while it's open. The open
  or closed state lives in the card's state.
- **⋯ menu:** the `more` icon (`components/ui/Icon.tsx`) opens a small `Sheet`, not `PopoverMenu`.
  `PopoverMenu` fills its parent and is anchored in window coordinates, so inside the scrolling card
  it lands in the wrong place. The sheet's title is the pattern label. It has three rows: "Focus on
  this", "Normal" and "Maintain only", with the current one marked by `check`. Picking one changes
  that pattern's mode (§2) and closes the sheet. It is a shortcut to the goal sheet's switch.
  The card then recomputes from the new range, so the card can
  disappear when the pattern is now in range.
- **Action row, change link and Add:** unchanged from step 1. The cap of 4 sets stays.
- Chart rows have no ⋯; only the cards have it.

## 5. "Why it matters" texts

One fixed text per pattern. In maintain mode, the maintain line follows it.

| Pattern | Text |
| --- | --- |
| vertical_pull | Pull-ups and chin-ups build the back and biceps, and balance all the pressing you do overhead. |
| horizontal_pull | Rows pull the shoulder blades back. They balance pushing and help keep the shoulders healthy. |
| vertical_push | Overhead pressing builds the shoulders and triceps that handstands and handstand push-ups stand on. |
| horizontal_push | Push-ups and dips keep the chest and the front of the shoulder strong, and build the lockout that pressing uses. |
| straight_arm | Straight-arm work trains the lats and toughens the elbows for levers and planche. |
| legs | Legs are your biggest muscles. Training them keeps you strong for running, jumping and everyday life. |
| core | A strong trunk holds the hollow and arch lines that every skill depends on. |
| wrist_forearm | Strong wrists and forearms take the load of handstands and hanging, and hold up better. |
| mobility | Mobility work keeps the range your skills need and helps joints feel good. |

Maintain line: "A few sets a week hold your strength, as long as they stay hard: the same level and
effort as when you built it." Spiering 2021 names intensity as the key variable, not going to
failure.

## 6. Code

- **New** `mobile/src/workout/progress/patternModes.ts`, pure:
  - `Mode = "focus" | "normal" | "maintain"`, `GoalId`, `GOALS` (id, label, focus[], maintain[]).
  - `modeRange(t: WeekTarget, mode)` (§1).
  - `modesOf(setting)`: the full pattern → mode map for a goal setting.
  - `withMode(setting, pattern, mode)`: the new setting, using §2's switch-to-custom rule.
  - `goalLabel(setting)` ("Custom (from …)").
  - `goalForWhy(setting)`: the named goal's label, or "your goal" on Custom (§4).
  - `WHY_IT_MATTERS`, `MAINTAIN_LINE`.
  - Tests in `__tests__/patternModes.test.ts`: the §1 table, every goal's modes, the withMode rules,
    the labels, `goalForWhy`.
- **New** `mobile/src/settings/trainingGoal.ts`: `getTrainingGoal()` and `setTrainingGoal(setting)`.
  An unreadable value gives `balanced`. Validate the parsed JSON:
  - an unknown goal id falls back to `balanced`;
  - an unknown mode is dropped;
  - modes for patterns without a range (arms, cardio) are dropped;
  - a `from` that isn't a named goal is dropped.
- **`weeklyGuide.ts`:**
  - `targetOf(pattern, modes?)` returns the mode range. With no modes, it returns the normal range, so
    existing callers and tests stay unchanged.
  - `withTargets(rows)` is unchanged: a pattern has a target in every mode or in none.
  - `adviceItems` and `weekAdvice` get an optional last parameter `modes` and pass it to `targetOf`.
  - `targetStatus(sets, t, mode?)`: in maintain, above the max counts as "in" (§3). `adviceItems`
    passes the mode, so a maintain pattern never gets an over line.
- **`weekSuggestions.ts`:**
  - `weekSuggestions` takes `modes` and passes it on.
  - `Suggestion` gains `mode: Mode`.
  - `whyText(card, goal)` follows §4. `goal` comes from `goalForWhy`. `streakText` merges into it; remove it, and update its
    tests.
- **UI:**
  - `WeekVolumeCard` reads the setting on mount (`useState(getTrainingGoal)`) and writes it on
    change. It passes `modes` everywhere and renders the header goal, the tags, the grey bands and
    the goal sheet (a new `GoalSheet.tsx` in `components/progress/`) and the ⋯ mode sheet (a new
    `ModeSheet.tsx`).
  - `SuggestionCard` gets the B layout, the ⋯ menu, and the "Why it matters" expander. It gains the
    props `mode`, `goal` (the `goalForWhy` text) and `onMore()`. `WeekVolumeCard` owns the
    `ModeSheet` and opens it for that card's pattern.
  - Icons come only from `components/ui/Icon.tsx`: `more` for ⋯, `check` for the current choice.
- No schema change and no new table.

## 7. Out of scope

- Changing the routine pick or the Add / Undo behaviour.
- Syncing the goal across devices.
- Onboarding (row 9) and next-week drafts (row 29). They can read `getTrainingGoal` later.
- Goal progress tracking.

## 8. Testing

- Unit tests:
  - `patternModes` (§6);
  - `weeklyGuide` with modes: a maintain pattern at 3 sets is "in", and the same at 1 is "under";
  - `weekSuggestions` with modes: horizontal push at 0 in maintain gives gap 2 and n 2;
  - the `whyText` variants;
  - `trainingGoal` parsing, through a pure `parseTrainingGoal(raw: string | null)` that the get
    function uses.
- Phone check over adb (impulse.dev in front before every tap):
  - open the goal sheet, pick Handstand push-up;
  - Horizontal push shows "maintain" with a grey band of 2–4, and Vertical push shows "focus" with
    9–15;
  - the card's why line, "Why it matters" opening and closing;
  - ⋯ → Normal turns the goal into "Custom (from Handstand push-up)";
  - a switch in the goal sheet's "Each pattern" list changes an in-range pattern;
  - put it back to Balanced at the end.

## 9. Change after the phone check (2026-12-21): several goals and the why line

The user asked for two changes after seeing the built feature.

### 9.1 Several goals at once

Example: Handstand push-up + Front lever + Legs / running together.

- **Setting:** `{ goals: NamedGoal[]; custom?: boolean; modes?: …; from?: NamedGoal[] }`, where
  `NamedGoal` excludes `balanced` and `custom`. An empty `goals` list with no `custom` is Balanced.
  - `parseTrainingGoal` still reads the old shape `{ goal, modes?, from? }`:
    - `{ goal: "hspu" }` becomes `{ goals: ["hspu"] }`;
    - `{ goal: "balanced" }` becomes `{ goals: [] }`;
    - `{ goal: "custom", modes, from: "hspu" }` becomes `{ goals: [], custom: true, modes, from: ["hspu"] }`.
- **Merging:** each pattern takes the strongest mode any picked goal gives it, in the order
  focus > normal > maintain. For example, Handstand push-up + Legs / running gives vertical push
  focus (from Handstand push-up beating Legs' maintain) and horizontal push maintain (both).
- **Goal sheet:**
  - The goal rows become multi-select, each with a check when picked.
  - Tapping Balanced clears every pick. Tapping a named goal toggles it, and unpicking the last
    one gives Balanced.
  - Tapping Custom, or changing a switch (or ⋯) while not on Custom, turns the setting into Custom:
    it copies the merged modes and sets `from` to the picked goals.
  - From Custom, tapping a named goal or Balanced leaves Custom and starts the picks from that goal.
- **Labels:**
  - The goal line joins the labels with " + ", e.g. "Goal: Handstand push-up + Front lever ›".
  - Custom reads "Custom (from Handstand push-up + Front lever)", or "Custom" with no `from`.
- **Why text:** a focus or maintain card names the picked goals that gave its pattern that mode,
  joined with " and ", e.g. "for Handstand push-up and Legs / running". On Custom it reads
  "for your goal".
  - `goalForWhy(setting, pattern)` replaces `goalForWhy(setting)`.

### 9.2 The why line, style C

The user picked style C from three pictures.

- **Line 1**, 13px, `#e5e5e7`, with coloured parts:
  - normal: "**{gap} short** of its **{range}** range";
  - focus or maintain: "**{gap} short** of its **{range}** {mode} range for {goals}".
  - "{gap} short" is `#FF9F0A` semibold; the range is `#30D158` semibold.
- **Line 2**, a row:
  - On the left, a mini chart: 4 bars, one per week before the shown week (`PatternRow.weeks`, oldest
    first), 11px wide with 5px gaps and 26px tall at most.
    - Behind them, the range is a band in `#30D15826` with `#30D15899` top and bottom edges, on the
      same scale as the bars. The scale is `max(range max ?? min × 1.5, the highest week) × 1.15`.
    - A bar under the range is `#FF9F0A`; a bar in the range is `#30D158`. A zero week shows a 2px
      stub.
  - On the right, a caption at 11.5px, `#a1a1a6`: "Usually **{usual}**, under the range every week"
    when all 4 weeks were under it. Otherwise it reads "Usually **{usual}**, under it {n} of 4
    weeks". With avg 0 it reads "None the 4 weeks before". The `usual` rounding is as before, and
    the number is `#f2f2f7` semibold.
- `whyText` is replaced by pure functions `whyParts(card, goals)` and `weeksCaption(card)`. They
  return text pieces with a tone (`plain | short | range | strong`) for the card to colour, and are
  tested as plain values. `Suggestion` gains `weeks: number[]` (4 values) and keeps `underWeeks`.
- The spacing of layout B stays: 6px above line 1, 8px above line 2, then "Why it matters ›".
