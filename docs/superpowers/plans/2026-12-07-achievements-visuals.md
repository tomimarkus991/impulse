# Achievements Round 2 (Visuals) Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers-extended-cc:subagent-driven-development (if subagents available) or superpowers-extended-cc:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The round-2 half of the achievements spec: Skia tier effects with tilt and a reduced-motion fallback, the Shiny variant, the set pop in the workout, and the finish card's flip-in, haptic and context line, plus the "‹ Progress" back label.

**Architecture:** Everything that decides *what* to show stays pure in `src/achievements/` with Jest tests: Shiny detection (`shiny.ts`, wired into `evaluate`), which effect layers a tier gets and where it animates (`tiers.ts`), the set pop's unlocks (`setPop.ts`) and the finish card's context line (`context.ts`). The drawing lives in `src/components/badges/effects/`: one Skia `<Canvas>` per effect-bearing card, driven by reanimated shared values (a looping clock and a tilt vector), so the animation runs on the UI thread. Locked cards, thumbnails and Chalk/Grip/Iron cards in the grid keep the cheap v1 plain-view card.

**Tech Stack:** Expo 58 / RN 0.88 (new arch), `@shopify/react-native-skia` 2.14 (already a dependency), `react-native-reanimated` 4, `expo-sensors` (new, DeviceMotion), `expo-haptics`, date-fns, jest-expo.

**Spec:** `docs/superpowers/specs/2026-12-06-achievements-design.md` (sections 1, 2.3, 2.5, 3.6, 7). **Round 1:** `docs/superpowers/plans/2026-12-07-achievements-1.md` (its Scope lists what this round does).

---

## Scope

In this plan:
- Spec 1: per-tier Skia effects, tilt, "where it animates", reduced motion.
- Spec 3.6: Shiny (evaluate + card + detail line + finish "★ Shiny comeback").
- Spec 2.5: set pop; finish card flip-in + success haptic for Holo+; context line.
- Spec 2.2: "‹ Progress" back label.

Not in this plan: goals (need a migration; the Goals track owns them), backup code, art/scenes themselves.

Readings chosen where the spec leaves room (report them):
- **Gap length (3.6):** "a gap of 21+ days with no finished workout" = at least 21 whole calendar days with no counted workout between two dates, i.e. `differenceInCalendarDays(next, prev) - 1 >= 21`. A 20-day gap is 20 empty days.
- **Gap endpoints:** the gap is measured between the unlock date, the counted (app/notion) workouts, and the candidate set's date, all after the unlock. Log-source sets count as hits (they count for skills/tracks) but their days don't close a gap.
- **Shiny pop/finish:** a Shiny earned by a set shows in the set pop and on the finish page, like an unlock (`shinyBy`).
- **Grid animation:** in the grid, Gold and Prism animate their clock-driven effects (sparks, shine sweep) but don't read tilt; only large cards tilt. Thumbs are always static.
- **Mural / Living Mural without a scene** render as Foil (the spec says so for expert skills; Living Mural gets the same fallback). No scene images exist yet, so the scene path is written but shows nothing until a scene is registered.
- **Context line:** `<set text> · after <time> at <previous step>` for a track step whose previous step in the same track was unlocked earlier; `<set text>` alone for a skill or a track's first step; none for workout-based badges.
- **Set pop history:** the pop evaluates only the exercise's skill/track badges against finished history plus this exercise card's logged sets (the active workout isn't "finished", so Progress's history query doesn't see it).

## File map

| File | Responsibility |
|---|---|
| `mobile/src/achievements/shiny.ts` | Pure: first Shiny of a badge from its hits and the workout dates |
| `mobile/src/achievements/types.ts` | `shinyAt`, `shinyBy` on `BadgeState` |
| `mobile/src/achievements/evaluate.ts` | Fills `shinyAt` / `shinyBy` for skills and tracks |
| `mobile/src/achievements/grid.ts` | `isNew` also for `shinyBy` |
| `mobile/src/achievements/tiers.ts` | `tierLayers`, `animates`, `visualTier`, `shinyColor`, `hueMatrix` |
| `mobile/src/achievements/setPop.ts` | Pure: session sets → `ProgressSet`s; unlocks earned by one set; pill text |
| `mobile/src/achievements/context.ts` | Pure: finish card context line |
| `mobile/src/achievements/art.ts` | `sceneFor` registry (empty for now) |
| `mobile/src/components/badges/effects/useTilt.ts` | expo-sensors DeviceMotion → tilt shared values |
| `mobile/src/components/badges/effects/useCardMotion.ts` | Looping clock + tilt, frozen under reduced motion |
| `mobile/src/components/badges/effects/shaders.ts` | SkSL sources: holo band, etched foil |
| `mobile/src/components/badges/effects/*.tsx` | `Sweep`, `Backlight`, `Holo`, `BrushedFrame`, `Foil`, `Sparks`, `PrismBack`, `ShinyBurst`, `EffectCard` |
| `mobile/src/components/badges/BadgeCard.tsx` | Picks plain vs `EffectCard`; adds ★ and shiny hue |
| `mobile/src/components/achievements/SetPop.tsx` | The gold pill above a set's ✓ |
| `mobile/src/components/achievements/UnlockedSection.tsx` | Flip-in, haptic, context line, Shiny comeback |
| `mobile/src/components/workout/ExerciseCard.tsx` | One import + one `<SetPop>` line in `SetRow` |
| `mobile/src/components/ui/ScreenHeader.tsx` | Optional `backLabel` |
| `mobile/app/achievements/index.tsx` | `backLabel="Progress"` |
| `mobile/app/achievements/[id].tsx` | "★ Shiny · date" line; `motion="full"` |

Tests: `mobile/src/achievements/__tests__/{shiny,tiers,setPop,context}.test.ts`, extended `evaluate.test.ts`, `grid.test.ts`.

Commands (from `mobile/`): `npx jest`, `npx tsc --noEmit`, `npx prettier --check <changed files>`. Run all three before every commit.

Commits: one per task, `type: Capitalised subject of 3+ words`, last body line `Changelog: Feature`. No Co-authored-by, never `--no-verify`.

---

### Task 0: Native dependency

- [x] `cd mobile && npx expo install expo-sensors` (adds `expo-sensors ~58.0.5`; already run).
- [ ] `npx tsc --noEmit && npx jest` green.
- [ ] Commit `build: Add expo-sensors for badge tilt` with `package.json`, `package-lock.json`. The user must rebuild with `npm run android`.

### Task 1: Shiny logic (TDD)

**Files:** create `src/achievements/shiny.ts`, `src/achievements/__tests__/shiny.test.ts`; modify `types.ts`, `evaluate.ts`, `grid.ts`, `__tests__/evaluate.test.ts`, `__tests__/grid.test.ts`.

- [ ] **Step 1: failing tests** for `firstShiny(hits, workoutDates)`:

```ts
type Hit = { startedAt: string; workoutId: string; setId: string };
/** hits: the sets that reach the badge's own number, oldest first; hits[0] is the unlock.
 *  workoutDates: counted (app/notion) finished workouts' startedAt, any order. */
export const firstShiny = (hits: Hit[], workoutDates: string[]): Hit | null
```
Cases: no hits / one hit → null; unlock 1 Mar, workouts 1 Mar, hit on 23 Mar with no workout between (21 empty days) → that hit; hit on 22 Mar (20 empty days) → null; unlock, workout every week, then a 30-day gap, then a lower-number workout, then the hit → the hit; two qualifying hits → only the first; a gap before the unlock doesn't count.

- [ ] **Step 2:** run `npx jest src/achievements/__tests__/shiny.test.ts` → fails (module missing).
- [ ] **Step 3: implement** in one pass: sort the counted workout days once; walk hits after the first together with the days, tracking the latest day seen (starting at the unlock day). A gap is found when a workout day or a hit day is 22+ calendar days after the latest day (`differenceInCalendarDays(b, a) - 1 >= 21`); the first hit at or after a found gap is the Shiny. Local calendar days.
- [ ] **Step 4:** add `shinyAt: string | null; shinyBy: EarnedBy | null` to `BadgeState`; `locked`/`unlocked` set them null. In `evaluate`, skill: hits = all `byExercise` sets; track: hits = all values meeting the step. `const shiny = firstShiny(hits, counted.map(w => w.startedAt))`; set `shinyAt = shiny.startedAt`, `shinyBy = { workoutId, setId }`. Consistency/smart never get one.
- [ ] **Step 5:** evaluate tests: a skill re-done after a 21-day gap is shiny, after 20 days not; a track step re-hit at its own number (not a higher step only) after the gap; a workouts badge never shiny. `grid.isNew`: true when `shinyBy.workoutId === workoutId` (badge unlocked long ago).
- [ ] **Step 6:** `npx jest && npx tsc --noEmit`, prettier, commit `feat: Add Shiny comeback badges` (`Changelog: Feature`).

### Task 2: Tier visuals logic (TDD)

**Files:** modify `src/achievements/tiers.ts`; create `__tests__/tiers.test.ts`.

```ts
export type Layers = { sweep: boolean; glow: boolean; holo: boolean; brushed: boolean;
  foil: boolean; sparks: boolean; prism: boolean; mural: boolean; drift: boolean; frameless: boolean; palette: "rainbow" | "gold" | "prism" };
/** Spec 1: each tier keeps the lower tiers' effects and adds its own. */
export const tierLayers = (tier: Tier): Layers
/** Mural/Living Mural with no scene image look like Foil. */
export const visualTier = (tier: Tier, hasScene: boolean): Tier
export type Place = "thumb" | "grid" | "large";
/** Where cards animate: large always; grid only Gold and Prism; thumbs never. */
export const animates = (tier: Tier, place: Place): boolean
/** Large cards tilt; the grid and thumbs don't. */
export const tilts = (place: Place): boolean
export const SHINY_HUE = 150;
/** A hex colour rotated around the hue wheel. */
export const hueShift = (hex: string, deg: number): string
/** A 4×5 Skia colour matrix rotating hue by `deg`. */
export const hueMatrix = (deg: number): number[]
```
Rules: sweep ≥ grip; glow ≥ iron; holo ≥ holo; brushed ≥ steel; foil ≥ foil; mural and frameless for mural/living_mural (the name sits on a strip); drift for living_mural; sparks ≥ gold; prism = prism; palette gold for gold, prism for prism, else rainbow.

- [ ] Tests first (chalk has nothing; holo has sweep+glow+holo; gold has sparks, gold palette; prism everything; visualTier mural→foil without scene, kept with; animates gold/grid true, iron/grid false, any/thumb false, chalk/large true; hueShift("#FF0000", 120) = "#00FF00"; hueMatrix(0) is identity).
- [ ] Implement, run, commit `feat: Describe badge effect layers per tier`.

### Task 3: Set pop logic (TDD)

**Files:** create `src/achievements/setPop.ts`, `__tests__/setPop.test.ts`.

```ts
/** A card's logged working sets as Progress sets, timestamped `at` (the active workout isn't finished). */
export const sessionSets = (we: { workoutId: string; exerciseId: string; section: string;
  sets: { id: string; warmup: boolean; skipped: boolean; segments: SegmentDraft[] }[] }, at: string): ProgressSet[]
/** The skill/track badges of `exerciseId` (catalogue filter). */
export const badgesOf = (badges: Badge[], exerciseId: string): Badge[]
/** States unlocked or made Shiny by exactly this set. */
export const unlockedBySet = (states: BadgeState[], setId: string): BadgeState[]
/** "🏆 Pull-up +30 kg", "★ Pull-up +30 kg" for a Shiny, "🏆 2 achievements" for several. */
export const popText = (unlocks: BadgeState[], setId: string): string | null
```
Warm-up section, warm-up sets and skipped sets are dropped. `sessionSets` takes already-parsed segments; the component maps `LoggedSet` with `toDraft`.
- [ ] Tests first, including: evaluate with history + session where the session set crosses +20 kg → `unlockedBySet` has the +20 step; a step already reached in history → empty.
- [ ] Implement, run, commit `feat: Find badges unlocked by a set`.

### Task 4: Finish context line (TDD)

**Files:** create `src/achievements/context.ts`, `__tests__/context.test.ts`.

```ts
/** Spec 2.5: "3 reps · after 8 months at Pull-up +20 kg". `setText` is the earning set formatted. */
export const contextLine = (state: BadgeState, all: BadgeState[], setText: string | null): string | null
```
Previous step = the badge before it in `all` with the same `group` and an `unlockedAt` earlier than this one; time = `formatDistanceStrict(prev, this)`. Workout-based badges (no `setId`) → null; no setText and no previous → null.
- [ ] Tests first, implement, commit `feat: Add the unlocked card context line`.

### Task 5: Skia effects and the card

**Files:** create `effects/useTilt.ts`, `effects/useCardMotion.ts`, `effects/shaders.ts`, `effects/EffectCard.tsx` and the layer components; modify `BadgeCard.tsx`, `art.ts`, `app/achievements/[id].tsx`.

- `useTilt(enabled)`: `DeviceMotion.setUpdateInterval(33)`, `addListener` while enabled; first reading is the neutral pose; `x = clamp((gamma - g0)/0.5)`, `y = clamp((beta - b0)/0.5)`; writes `withTiming(v, {duration: 60})` to two shared values; removes the listener on unmount/disable. `DeviceMotion.isAvailableAsync()` false → stays 0.
- `useCardMotion({animate, tilt})`: `useReducedMotion()` turns both off. Clock `t` = shared value looping 0→12 s linearly (`withRepeat(withTiming(12, {duration: 12000, easing: Easing.linear}), -1)`), `cancelAnimation` on unmount; `open` = 0→1 over 900 ms once on mount (for sweep and shiny burst; jumps to 1 under reduced motion, so one-shot effects aren't drawn). Returns `{ t, open, tx, ty, live }`.
- `EffectCard({state, width, place})`: one `<Canvas>` the card's size. Draw order: background gradient (gold: dark gold gradient), `PrismBack` (aura + star field), the art (`useImage(require)`; Prism translates it by tilt × 6 px; Shiny: `<ColorMatrix matrix={hueMatrix(SHINY_HUE)}/>`), `Holo` clipped to the art window (central square), `Foil` over the card, `Sparks`, `Backlight` glow, frame (`BrushedFrame` from Steel up, else a stroked rrect in the tier colour, hue-shifted when Shiny; Prism a sweep-gradient rainbow), `Sweep`, `ShinyBurst`. With no art image the RN fallback `Icon` sits over the canvas. Derived values with `useDerivedValue` only (UI thread).
- `BadgeCard` gains `place` (derived from `size`) and renders `EffectCard` when the card is unlocked and either `place === "large"` or (`place === "grid"` and `animates(tier, "grid")`, i.e. Gold/Prism). Everything else keeps the v1 plain card (tier-coloured frame), so the grid has only a handful of canvases. Art is decoded once per art id into a module-level `SkImage` cache (`effects/images.ts`), not per card. Shiny adds a ★ in the top-right corner on every size and hue-shifts the plain frame.
- Detail page: below the "Unlocked" line, `★ Shiny · 3 Mar 2027` in gold when `shinyAt`.
- `art.ts`: `const SCENES: Record<string, ImageSourcePropType> = {}` and `sceneFor(ids)`.
- [ ] tsc, jest, prettier; commit `feat: Draw badge tier effects with Skia`.

### Task 6: Finish page

**Files:** modify `UnlockedSection.tsx`, `FinishPage.tsx` (the hook's new return shape: `{ unlocks, context }`), `src/achievements/load.ts` (also return `bands`, for `formatSet`'s band names).
- Top card wrapped in an `Animated.View`: Holo+ (`tierRank >= tierRank("holo")`) flips from `rotateY: 90deg` to 0 over 600 ms with `perspective: 800`, and fires `Haptics.notificationAsync(Success)` once; reduced motion skips the flip but keeps the haptic. Lower tiers appear as now.
- Under the tier label: the context line (from `contextLine`, set text via `formatSet` of the earning `ProgressSet` from `loadAchievements().sets`; `useWorkoutUnlocks` returns `{ unlocks, all, sets, exercises }`).
- A state whose `shinyBy.workoutId` is this workout reads "★ Shiny comeback" instead of "Unlocked · Tier"; small rows say "★ Shiny".
- [ ] tsc, jest, prettier; commit `feat: Flip in the finish page unlock`.

### Task 7: Set pop

**Files:** create `src/components/achievements/SetPop.tsx`; modify `ExerciseCard.tsx` (one import, one line).
- `SetPop({ we, setId })`: remembers the first `setId` it saw (like SetRow's `loggedId`); history is prefetched when the card mounts (skipped for the warm-up section, which never unlocks anything); when the id changes from undefined to an id, it uses that history (cached per workout id: exercises, bands, finished `loadProgressSets()` minus this workout's sets, workout dates) and evaluates `badgesOf(catalogue, we.exerciseId)` with history + `sessionSets(we, now)`. If `popText` is non-null: show the pill (gold `#FFD60A`, dark text, 13 px, rounded-full), `Haptics.impactAsync(Light)`, hide after 3 s; `FadeIn`/`FadeOut` unless reduced motion. `pointerEvents="none"`, absolute `right: 0, top: -30`.
- ExerciseCard, inside `SetRow`'s returned outer `<View>`, after `{content}`: `<SetPop we={we} setId={set && !set.skipped ? set.id : undefined} />`.
- [ ] tsc, jest, prettier; commit `feat: Pop a pill when a set unlocks a badge`.

### Task 8: "‹ Progress" back label

- `ScreenHeader` gets `backLabel?: string`: when set, the back button is a text button `‹ {backLabel}` in `#0A84FF` instead of the round chevron. `app/achievements/index.tsx` passes `backLabel="Progress"`.
- [ ] tsc, jest, prettier; commit `feat: Label the achievements back button`.

### Task 9: Review

- [ ] Code-review subagent on `git diff 91e6a9a..HEAD`; fix findings; final jest/tsc/prettier.
