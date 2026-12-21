# Snow Sports Warm-ups and Sport Activities Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers-extended-cc:subagent-driven-development (if subagents available) or superpowers-extended-cc:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Library batch 10 (22 sports logged in minutes, standing slope drills and holds, standing conditioning) plus Snowboard and Ski ready-made warm-ups that the auto-pick suggests when a routine holds a snow sport.

**Architecture:**
- **Content:** new entries in `mobile/src/db/seed/exercises.json` with `batch: 10`, built with the library fill workflow. Phones receive them through `seedExercises.ts` (new ids are inserted once).
- **Warm-ups:** two entries in `READY_WARMUPS` (`mobile/src/workout/readyWarmups.ts`) and two name rules in `groupOf`. Everything else in that file, the sheet, `templateDiff.ts` and `rewarm.ts` takes any key.

**Tech Stack:**
- Expo / React Native
- jest-expo (plain jest tests)
- Python 3 for one-off JSON edits

**Spec:** `docs/superpowers/specs/2026-12-21-snow-sports-and-sports-design.md`. Read it first; it is the source of truth.
**Workflow:** `docs/superpowers/specs/2026-12-09-library-fill-workflow.md` (steps 2–7) and the text rules in `docs/superpowers/specs/2026-12-08-exercise-text-guide.md`.

**Conventions:**
- Run commands from `mobile/` unless a step says otherwise.
- Tests: `npx jest <path>`. Types: `npx tsc --noEmit`. Format changed TS with `npx prettier --write <files>`.
- Write `exercises.json` with `json.dumps(seed, indent=2, ensure_ascii=False) + "\n"`.
- **Do not commit.** The controller commits once at the end, through the `commit` skill.
- Other uncommitted work (week suggestions) sits in the tree; don't touch or stage those files.
- No per-task reviews: one review after all tasks.

---

### Task 1: Batch 10 test (fails until the content lands)

**Files:**
- Test: `mobile/src/db/__tests__/library.test.ts` (append a `describe` at the end)

- [ ] **Step 1: Write the failing test.** Append:

```ts
describe("batch 10: sports and snow sports", () => {
  const batch = seed.filter(e => e.batch === 10);
  const SPORTS = [
    "Snowboarding",
    "Downhill skiing",
    "Cross-country skiing",
    "Ski touring",
    "Basketball",
    "Football",
    "Volleyball",
    "Floorball",
    "Ice hockey",
    "Tennis",
    "Padel",
    "Badminton",
    "Karate",
    "Judo",
    "Boxing",
    "Kickboxing",
    "Brazilian jiu-jitsu",
    "Wrestling",
    "Swimming",
    "Hiking",
    "Yoga class",
    "Dancing",
  ];

  it("gives every new entry its own uuid4 id", () => {
    const uuid4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
    expect(batch.filter(e => !uuid4.test(e.id)).map(e => e.name)).toEqual([]);
    expect(new Set(seed.map(e => e.id)).size).toBe(seed.length);
  });

  it("is reviewed", () => {
    expect(batch.filter(e => e.checked !== true).map(e => e.name)).toEqual([]);
  });

  it("logs every sport in minutes as bodyweight cardio", () => {
    for (const name of SPORTS) {
      const e = batch.find(x => x.name === name);
      expect([name, e?.kind, e?.pattern, e?.loadStyle]).toEqual([
        name,
        "duration",
        "cardio",
        "bodyweight",
      ]);
    }
  });
});
```

If Task 2 drops a sport as a duplicate, remove it from `SPORTS` then.

- [ ] **Step 2: Run it and see it fail**

Run: `npx jest src/db/__tests__/library.test.ts -t "batch 10"`
Expected: FAIL in "logs every sport" (`undefined` kind). The other two pass on an empty batch.

---

### Task 2: Final names and the duplicate check (workflow step 2)

**Files:**
- Create: `<scratchpad>/snow/candidates.json` and `<scratchpad>/snow/skipped.md` (the session's scratchpad directory, not the repo)

- [ ] **Step 1: Write the candidate list.** Three groups:
  - **Sports:** the 22 names in Task 1.
  - **Slope drills and holds:** Ankle Bounces (time, warm-up: small quick bounces from the ankles with soft knees, as in boots) and Side Shuffles (time, warm-up) are required, because the warm-ups in Task 6 use them. Then add, only if the library lacks them: Skier's Tuck Hold (time), Eyes-Closed Single-Leg Balance (time), Riding Stance Squat Hold (time, only if it differs from Sumo Squat Hold), Standing Torso Rotations (only if they differ from Trunk Twists), and further standing moves to reach 15–20 in the group.
  - **Standing conditioning:** Skater Hops, Lateral Bounds over a stick, Soft-Landing Tuck Jumps, and others to reach 10–15. Skip Lateral Bound, Knee Tuck Jump, Single-Leg Lateral Hop, Split Jump and Single Leg Stand, which exist.
  - The wrist drill for falls reuses the existing **Wrist Circles** (standing, arms out). Don't add a new one unless it trains something Wrist Circles doesn't.
- [ ] **Step 2: Run the duplicate check** from workflow step 2 against `src/db/seed/exercises.json`: normalised names, `difflib` with cutoff 0.8, then a keyword search by meaning (swim, hike, walk, dance, yoga, box, ski, skate, shuffle, bounce, tuck, balance, squat hold). Drop the new name on any match. "Trail Running/Walking" is not Hiking; keep Hiking.
- [ ] **Step 3: Check the standing rule** for every slope drill and conditioning move: no sitting, kneeling or lying, and no wall, chair or bench. Poles or the board may be held.
- [ ] **Step 4: Write `skipped.md`** with each dropped name and what it duplicates.

---

### Task 3: Add the entries and draft the info (workflow steps 3–4)

**Files:**
- Modify: `mobile/src/db/seed/exercises.json` (append)
- Modify: `mobile/src/db/seed/glossary.json` (new terms only)

- [ ] **Step 1: Append the entries.** Each gets `id: str(uuid.uuid4())`, `batch: 10`, `source: null`, `priority: null`, `checked: false`, `calisthenics` left out.
- [ ] **Step 2: Draft the info with agents in parallel,** about 16 entries each, per workflow step 4. Give each agent its group, the allowed values taken from the library, the text guide, `exercises.json` and `glossary.json`. Extra rules for this batch:
  - **Sports:** `kind: "duration"`, `pattern: "cardio"`, `loadStyle: "bodyweight"`, `perSide: false`, `level: "beginner"`, `equipment` `"other"` (or `"none"` for Dancing and Hiking). `areas` and `muscles` for the sport's main load. Instructions: 2–3 lines: what it is, "Log the minutes of the session", one safety line (protective gear, warm-up, falls). No technique steps. `mistakes` and `benefits` as usual.
  - **Slope drills and holds:** every setup line states the standing position, and names a pole or the board as an optional hold where balance needs it. `warmup: true` only on dynamic moves (Ankle Bounces and Side Shuffles must have it). Holds: `kind: "time"`, no `warmup`.
  - **Conditioning:** standing, `kind: "reps"` unless it is a hold; landing cues (soft knees, knees over toes).
- [ ] **Step 3: Run the step-4 checks:** every id once, every value allowed, every "Learn the X first." names a real exercise, glossary terms are not everyday words.
- [ ] **Step 4: Run the seed tests**

Run: `npx jest src/db/__tests__/library.test.ts src/db/seed/__tests__`
Expected: only "batch 10 … is reviewed" fails (entries are `checked: false`).

---

### Task 4: Coach and beginner reviews, then mark checked (workflow steps 5–7)

**Files:**
- Modify: `mobile/src/db/seed/exercises.json`, `mobile/src/db/seed/glossary.json`

- [ ] **Step 1: Coach review** (one agent for the whole batch, about 50 entries) per workflow step 5. Also check the standing rule on every slope drill and conditioning move, and that sports have no technique steps.
- [ ] **Step 2: Beginner review** (one agent) per workflow step 6.
- [ ] **Step 3: Apply the fixes** by id and index. Read every duplicate claim yourself before acting on it.
- [ ] **Step 4: Second pass** of both reviews on the changed entries until they come back clean.
- [ ] **Step 5: Set `checked: true`** on every batch 10 entry.
- [ ] **Step 6: Run the tests**

Run: `npx jest src/db/__tests__/library.test.ts src/db/seed/__tests__`
Expected: PASS, including all three "batch 10" tests.

---

### Task 5: A pole or the board in the reused drills' wall lines

Run after Task 4: it edits the same file, and `library.test.ts` passes only once batch 10 is checked.

**Files:**
- Modify: `mobile/src/db/seed/exercises.json` (three existing entries)

The warm-ups in Task 6 reuse three drills that tell the user to hold a wall or chair. Edit only their lines that name the wall or chair; the rest of each entry stays.

- [ ] **Step 1: Apply these exact replacements** by id and line index:

| Entry (id) | Line | New text |
|---|---|---|
| Ankle Circles (`5d5ad3a1-d985-547f-ae92-5458f7bb69eb`) | 0 | `Stand tall and hold a wall, a ski pole or your board with one hand.` |
| Standing Hip Circles (`07992995-01bf-5139-ba84-483b93b4e842`) | 0 | `Stand tall on your left leg and hold a chair, a wall, a ski pole or your board with one hand, or hold your arms out to the sides once your balance is steady.` |
| Leg swings (front to back) (`d2553d20-2456-4a96-8503-b5e82518fad3`) | 0 | `Stand side-on to a wall or post, or next to a planted ski pole, and hold it with your near hand for balance.` |
| Leg swings (front to back) (`d2553d20-2456-4a96-8503-b5e82518fad3`) | 1 | `Stand tall on the leg nearer your support, with that knee slightly bent.` |

Before replacing, check that each line's current text still mentions the wall or chair (`Stand tall next to a wall…`, `Stand tall on your left leg next to a chair or wall…`, `Stand side-on to a wall or post…`, `Stand tall on the leg nearer the wall…`). If one doesn't, stop and report it.

- [ ] **Step 2: Run the library tests**

Run: `npx jest src/db`
Expected: PASS.

---

### Task 6: Snowboard and Ski warm-ups and the name rules

**Files:**
- Modify: `mobile/src/workout/readyWarmups.ts` (`ReadyWarmupKey` line 9, `ID` lines 26–56, `READY_WARMUPS` after Core, `groupOf` lines 180–182 with its doc comment, `GROUP_NOUN` lines 287–293)
- Test: `mobile/src/workout/__tests__/readyWarmups.test.ts`

- [ ] **Step 1: Write the failing tests.** In `readyWarmups.test.ts`, inside `describe("pickWarmup", …)` add:

```ts
  it("suggests the snow warm-ups for snow sports, by name", () => {
    expect(pickWarmup([item("Snowboarding", "cardio")])).toBe("snowboard");
    expect(pickWarmup([item("Downhill skiing", "cardio")])).toBe("ski");
    expect(pickWarmup([item("Cross-country skiing", "cardio")])).toBe("ski");
    expect(pickWarmup([item("Ski touring", "cardio")])).toBe("ski");
    expect(pickWarmup([item("Basketball", "cardio")])).toBe("general");
  });

  it("doesn't take skipping for skiing", () => {
    expect(pickWarmup([item("Skipping", "cardio")])).toBe("general");
    expect(pickWarmup([item("Fast Skipping", "legs")])).toBe("legs");
  });
```

Inside `describe("READY_WARMUPS", …)` add:

```ts
  it("keeps the snow warm-ups standing, with no wall needed", () => {
    const needsSupport = /\b(wall|chair|bench|post)\b/i;
    const offersSlope = /\b(pole|board)\b/i;
    const offFeet = /\b(kneel|kneeling|lie down|lying|sit on|seated|on all fours)\b/i;
    for (const key of ["snowboard", "ski"] as const)
      for (const { exerciseId } of readyWarmup(key).drills) {
        const e = seed.find(x => x.id === exerciseId)!;
        for (const line of e.instructions) {
          expect([e.name, line, offFeet.test(line)]).toEqual([e.name, line, false]);
          if (needsSupport.test(line))
            expect([e.name, line, offersSlope.test(line)]).toEqual([e.name, line, true]);
        }
      }
  });
```

Add a `suggestReason` case inside `describe("suggestReason", …)`:

```ts
  it("names snowboarding", () => {
    expect(suggestReason([item("Snowboarding", "cardio")], "snowboard")).toBe(
      "Suggested: most of this routine is snowboarding (Snowboarding)"
    );
  });
```

- [ ] **Step 2: Run them and see them fail**

Run: `npx jest src/workout/__tests__/readyWarmups.test.ts`
Expected: FAIL. The pickWarmup cases return `general`; the standing test throws on `readyWarmup("snowboard")` (`warmup` undefined). jest-expo runs through Babel, so the unknown keys only show up as type errors at `tsc`.

- [ ] **Step 3: Implement.** In `readyWarmups.ts`:

Key type:

```ts
export type ReadyWarmupKey =
  | "general"
  | "legs"
  | "push"
  | "pull"
  | "handstand"
  | "core"
  | "snowboard"
  | "ski";
```

In `ID`, add (the two new ids from Task 3, looked up by name in `exercises.json`):

```ts
  sideLunges: "53ddced0-3e15-4810-8bab-b767c302e095",
  ankleBounces: "<Ankle Bounces id>",
  sideShuffles: "<Side Shuffles id>",
```

After the Core entry in `READY_WARMUPS`:

```ts
  {
    key: "snowboard",
    title: "Snowboard warm-up",
    focus: "Hips, ankles and wrists, all standing",
    drills: [
      d(ID.runInPlace, 60),
      // One foot, then the other
      d(ID.ankleCircles, 40),
      d(ID.ankleBounces, 30),
      // One leg, then the other
      d(ID.hipCircles, 40),
      d(ID.trunkTwists, 10),
      // Falls land on the hands
      d(ID.wristCircles, 30),
      d(ID.bodyweightSquat, 10),
    ],
  },
  {
    key: "ski",
    title: "Ski warm-up",
    focus: "Knees, hips and both legs, all standing",
    drills: [
      d(ID.jumpingJacks, 45),
      d(ID.ankleCircles, 40),
      d(ID.legSwingsFront, 10),
      // Alternating, so 4 a side
      d(ID.sideLunges, 8),
      d(ID.trunkTwists, 10),
      d(ID.sideShuffles, 30),
      d(ID.bodyweightSquat, 10),
    ],
  },
```

Replace `groupOf` and its doc comment (lines 180–182):

```ts
/**
 * Snow sports name their warm-up ("Skipping" is not skiing); a handstand hold or drill counts for
 * Handstand, not Push; "Wall HSPU" stays a push
 */
const groupOf = (item: WarmupMatchItem): ReadyWarmupKey | undefined => {
  if (/snowboard/i.test(item.name)) return "snowboard";
  if (/\bskiing\b|\bski touring\b/i.test(item.name)) return "ski";
  return /handstand/i.test(item.name) ? "handstand" : GROUP[item.pattern];
};
```

In `GROUP_NOUN` add `snowboard: "snowboarding",` and `ski: "skiing",`.

- [ ] **Step 4: Run the tests**

Run: `npx jest src/workout/__tests__/readyWarmups.test.ts`
Expected: PASS, including the existing "only uses library exercises tagged for warm-up" and "takes about five to eight minutes each" for both new warm-ups. If the minutes test fails, adjust the targets of Ankle Bounces or Side Shuffles (15–45 s) until both land in 4–9.

- [ ] **Step 5: Types and format**

Run: `npx tsc --noEmit && npx prettier --write src/workout/readyWarmups.ts src/workout/__tests__/readyWarmups.test.ts src/db/__tests__/library.test.ts`
Expected: no type errors.

---

### Task 7: Full check, then on the phone

- [ ] **Step 1: Whole suite**

Run: `npx jest && npx tsc --noEmit`
Expected: PASS, no type errors.

- [ ] **Step 2: Phone over adb** (dev build in front; see memory notes: check `impulse.dev` is the app in front, never tap the floating workout bubble). Reload the app so the batch seeds, then:
  - the library search finds Snowboarding, Karate and Ankle Bounces;
  - a routine with Snowboarding in Main opens the warm-up sheet on **Snowboard**, with "Suggested: most of this routine is snowboarding (Snowboarding)";
  - **Add** puts its seven drills in the Warm-up section, and the card then says the Snowboard warm-up is in;
  - the Ski chip shows its seven drills.
  Take a screenshot of each for the final reply.

- [ ] **Step 3: Roadmap.** In `docs/superpowers/specs/2026-12-02-roadmap.md`, row 27: set the status cell to "Done" and end the description cell with ` ([design](2026-12-21-snow-sports-and-sports-design.md))`, as row 25 does. That file also has other uncommitted edits; change only row 27 and leave the rest for the controller to stage with care (`git add -p`).
