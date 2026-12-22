# Tendon-Paced Load Plan Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers-extended-cc:subagent-driven-development (if subagents available) or superpowers-extended-cc:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A weighted exercise can get a tendon plan: its load rises by a small step (default +1 kg) only after 4 weeks and 6 clean sessions with no pain in the exercise's regions. The workout card offers, suggests and holds steps, and the progress page shows the plan.

**Architecture:** One pure module, `mobile/src/workout/loadPlan.ts`, holds the rules: regions, pain days, clean sessions, status, offers, stepping. Two new tables (`load_plan`, `load_plan_event`) with `mobile/src/db/loadPlans.ts` as their only door. The workout screen plans a plan's exercise at the plan's load and skips the bump, the step suggestion and the pain guardrail's ease-back-in cut for it. Three new components show the banner, the setup sheet and the progress block.

**Tech Stack:** Expo / React Native, drizzle ORM + expo-sqlite, NativeWind, Jest. Spring Boot API (one validation change).

**Spec:** `docs/superpowers/specs/2026-12-22-tendon-load-plan-design.md` (read it first; it is the source of truth for every rule and string).

**Ground rules for every task:**
- Work in `mobile/` unless a task says `api/`. Commands below run from `mobile/`.
- Check types with `npx tsc --noEmit -p .` and lint with `npx eslint <changed files>`. ESLint already reports problems in other files (ProgressChart.tsx, TrainingDaysCard.tsx, ExerciseThumb.tsx, useProgress.ts); don't chase those.
- A hook blocks the Edit/Write tools on `.tsx` files. Edit `.tsx` files with a short Python script through Bash (read the file, `str.replace` an exact unique snippet, assert it was found, write back).
- Icons: only the app's own `Icon` component (`src/components/ui/Icon.tsx` or wherever `IconName` is exported; grep `export type IconName`). No icon libraries, no emoji as icons.
- Commit with the `commit` skill. Subject `type(scope): Capitalised subject`, at least 3 words; last body line `Changelog: Feature|Fix|Refactor`; never a Co-authored-by trailer.
- **No per-task reviews**: one review after all tasks.

---

## File map

| File | What changes |
|---|---|
| `src/workout/loadPlan.ts` (new) | Types and pure rules |
| `src/workout/__tests__/loadPlan.test.ts` (new) | Its tests |
| `src/db/schema.ts` | `load_plan`, `load_plan_event` tables |
| `src/drizzle/0073_load_plan.sql` + `meta/` + `migrations.js` | Generated migration |
| `src/db/types.ts` | `SelectLoadPlan`, `SelectLoadPlanEvent` |
| `src/db/seed/exercises.json`, `src/db/seed/library.ts` | `tendonHeavy` flag, `isTendonHeavy(id)` |
| `src/workout/guardrails/types.ts`, `src/workout/guardrails/storeHelpers.ts` (`toPainRow`, line ~52) | `PainRow.goneOn` |
| `src/backup/backup.ts`, `upgradeBackup.ts`, tests | Version 12, two lists |
| `src/sync/localSnapshot.ts` | Reads the two tables |
| `api/.../dto/SnapshotDto.java`, `api/.../service/SnapshotService.java`, API test | Accept 10–12, check the new lists from 12 |
| `src/db/loadPlans.ts` (new) + `src/db/__tests__/loadPlansDb.test.ts` (new) | Plan CRUD, events, session read |
| `src/workout/startRows.ts` + test | `planLoadKg` option: plan's kg on work rows, no bump |
| `src/workout/guardrails/applyFix.ts` + test | easeSpot leaves plan exercises out |
| `src/hooks/useLoadPlans.ts` (new) | Active plans, statuses and offers for a set of exercises |
| `app/workout/[id].tsx`, `src/hooks/useNextTime.ts` | Wire plan load, skip suggestion, banner, sheet |
| `src/components/workout/TendonPlanBanner.tsx` (new) | Offer / due / held / reached banners |
| `src/components/workout/TendonPlanSheet.tsx` (new) | Setup and edit sheet |
| `src/components/workout/ExerciseCard.tsx` | Chip and banner slot |
| `src/components/progress/TendonPlanBlock.tsx` (new), `ExerciseProgress.tsx` | Progress page block |

---

### Task 1: The pure rules module

**Files:**
- Create: `mobile/src/workout/loadPlan.ts`
- Test: `mobile/src/workout/__tests__/loadPlan.test.ts`

Read first: `src/workout/guardrails/regions.ts` (`regionOf`), `src/workout/guardrails/types.ts` (`PainRow`), `src/workout/guardrails/pain.ts` (`OLD_PAIN_DAYS`, `spotLabel`, `cap`), `src/workout/guardrails/history.ts` (`ymd`, `fromYmd`).

- [ ] **Step 1: Write the failing tests**

```ts
import { describe, expect, it } from "@jest/globals";
import {
  cleanSession,
  offerFor,
  painDays,
  planRegions,
  planStatus,
  stepUp,
  type LoadPlan,
  type PlanSession,
} from "../loadPlan";
import type { PainRow } from "../guardrails/types";

const plan = (p: Partial<LoadPlan> = {}): LoadPlan => ({
  id: "p1",
  exerciseId: "sar",
  loadKg: 8,
  targetKg: 10,
  stepKg: 1,
  weeksPerStep: 4,
  loadSince: "2026-12-01",
  ...p,
});
const session = (date: string, p: Partial<PlanSession> = {}): PlanSession => ({
  workoutId: `w-${date}`,
  date,
  rpe: 6,
  targetMin: 10,
  sets: [
    { loadKg: 8, reached: 10, tags: [] },
    { loadKg: 8, reached: 10, tags: [] },
  ],
  ...p,
});
const pain = (date: string, p: Partial<PainRow> = {}): PainRow => ({
  date,
  kind: "joint",
  part: "elbow",
  side: "left",
  score: 4,
  reason: null,
  workoutId: null,
  exerciseId: null,
  ...p,
});
const regions = ["elbow", "shoulder"];
// 6 sessions, one every 5 days from Dec 2
const six = ["2026-12-02", "2026-12-07", "2026-12-12", "2026-12-17", "2026-12-22", "2026-12-27"].map(d => session(d));

describe("planRegions", () => {
  it("uses joints and primary muscles only", () => {
    expect(
      planRegions({ areas: ["elbow"], muscles: { primary: ["shoulders"], secondary: ["abs"] } }).sort()
    ).toEqual(["elbow", "shoulder"]);
  });
});

describe("cleanSession", () => {
  it("passes a clean session", () => expect(cleanSession(session("2026-12-02"), 8)).toBe(true));
  it("fails when a set at the load missed its reps", () =>
    expect(cleanSession(session("2026-12-02", { sets: [{ loadKg: 8, reached: 9, tags: [] }] }), 8)).toBe(false));
  it("fails on a pain, badForm or failed tag", () => {
    for (const t of ["pain:elbow", "badForm", "failed"])
      expect(cleanSession(session("2026-12-02", { sets: [{ loadKg: 8, reached: 10, tags: [t] }] }), 8)).toBe(false);
  });
  it("ignores easy and hard tags", () =>
    expect(cleanSession(session("2026-12-02", { sets: [{ loadKg: 8, reached: 10, tags: ["hard"] }] }), 8)).toBe(true));
  it("fails above RPE 7 and passes an unrated workout", () => {
    expect(cleanSession(session("2026-12-02", { rpe: 8 }), 8)).toBe(false);
    expect(cleanSession(session("2026-12-02", { rpe: null }), 8)).toBe(true);
  });
  it("needs a set at the load", () =>
    expect(cleanSession(session("2026-12-02", { sets: [{ loadKg: 7, reached: 10, tags: [] }] }), 8)).toBe(false));
  it("skips the reps check without a targetMin", () =>
    expect(cleanSession(session("2026-12-02", { targetMin: null, sets: [{ loadKg: 8, reached: 3, tags: [] }] }), 8)).toBe(true));
});

describe("painDays", () => {
  const today = "2027-01-20";
  it("keeps matching pain spots by region", () => {
    expect(painDays([pain("2027-01-05"), pain("2027-01-06", { part: "knee" })], regions, today)).toEqual(["2027-01-05"]);
  });
  it("drops protect / massage rows and zero scores", () => {
    expect(painDays([pain("2027-01-05", { reason: "massage", score: 0 }), pain("2027-01-06", { score: 0 })], regions, today)).toEqual([]);
  });
  it("uses goneOn for a gone log and today for an ongoing one", () => {
    expect(painDays([pain("2027-01-01", { gone: true, goneOn: "2027-01-12" })], regions, today)).toEqual(["2027-01-12"]);
    expect(painDays([pain("2027-01-01", { ongoing: true })], regions, today)).toEqual([today]);
  });
});

describe("planStatus", () => {
  it("is due after 4 weeks and 6 clean sessions", () => {
    const s = planStatus(plan(), six, [], regions, "2026-12-29");
    expect(s.kind).toBe("due");
    expect(s.cleanSessions).toBe(6);
  });
  it("waits with counts before 4 weeks", () => {
    const s = planStatus(plan(), six.slice(0, 3), [], regions, "2026-12-15");
    expect(s).toMatchObject({ kind: "waiting", weeksDone: 2, cleanSessions: 3 });
  });
  it("waits when 4 weeks passed but sessions are short", () => {
    expect(planStatus(plan(), six.slice(0, 5), [], regions, "2026-12-29").kind).toBe("waiting");
  });
  it("does not count unclean sessions and does not reset on them", () => {
    const mixed = [...six.slice(0, 3), session("2026-12-14", { rpe: 9 }), ...six.slice(3)];
    expect(planStatus(plan(), mixed, [], regions, "2026-12-29")).toMatchObject({ kind: "due", cleanSessions: 6 });
  });
  it("ignores sessions only below the load", () => {
    const light = six.map(s => ({ ...s, sets: [{ loadKg: 6, reached: 10, tags: [] }] }));
    expect(planStatus(plan(), light, [], regions, "2026-12-29").cleanSessions).toBe(0);
  });
  it("holds and restarts the count on matching pain", () => {
    const s = planStatus(plan(), six, [pain("2026-12-20")], regions, "2026-12-29");
    expect(s).toMatchObject({ kind: "held", countFrom: "2026-12-21", cleanSessions: 2 });
    expect(s.reason).toBe("Left elbow pain logged on Dec 20");
  });
  it("holds while a matching body log is ongoing", () => {
    const s = planStatus(plan(), six, [pain("2026-12-10", { ongoing: true })], regions, "2026-12-29");
    expect(s.kind).toBe("held");
    expect(s.reason).toBe("Left elbow pain is ongoing");
  });
  it("ignores pain elsewhere", () => {
    expect(planStatus(plan(), six, [pain("2026-12-20", { part: "knee" })], regions, "2026-12-29").kind).toBe("due");
  });
  it("is done at the target", () => {
    expect(planStatus(plan({ loadKg: 10 }), [], [], regions, "2026-12-29").kind).toBe("done");
  });
});

describe("stepUp", () => {
  it("adds a step and caps at the target", () => {
    expect(stepUp(plan(), "2027-01-01")).toEqual({ ...plan(), loadKg: 9, loadSince: "2027-01-01" });
    expect(stepUp(plan({ loadKg: 9.5 }), "2027-01-01").loadKg).toBe(10);
  });
});

describe("offerFor", () => {
  const base = {
    tendonHeavy: false,
    regions,
    pain: [] as PainRow[],
    hasPlan: false,
    dismissed: [] as { offer: "flag" | "pain"; date: string }[],
    today: "2027-01-20",
  };
  it("offers on the library flag", () => expect(offerFor({ ...base, tendonHeavy: true })?.kind).toBe("flag"));
  it("offers after pain has cleared for 7 days, within 120 days", () => {
    const o = offerFor({ ...base, pain: [pain("2027-01-10")] });
    expect(o).toEqual({ kind: "pain", spot: "left elbow" });
  });
  it("waits while pain is under 7 days old or ongoing", () => {
    expect(offerFor({ ...base, pain: [pain("2027-01-15")] })).toBeNull();
    expect(offerFor({ ...base, pain: [pain("2027-01-01", { ongoing: true })] })).toBeNull();
  });
  it("forgets pain older than 120 days", () =>
    expect(offerFor({ ...base, pain: [pain("2026-09-01")] })).toBeNull());
  it("prefers the pain offer over the flag", () =>
    expect(offerFor({ ...base, tendonHeavy: true, pain: [pain("2027-01-10")] })?.kind).toBe("pain"));
  it("falls back to the flag offer while pain is too recent", () =>
    expect(offerFor({ ...base, tendonHeavy: true, pain: [pain("2027-01-15")] })?.kind).toBe("flag"));
  it("never offers with a plan", () => expect(offerFor({ ...base, tendonHeavy: true, hasPlan: true })).toBeNull());
  it("keeps a flag dismissal for good", () =>
    expect(offerFor({ ...base, tendonHeavy: true, dismissed: [{ offer: "flag", date: "2026-01-01" }] })).toBeNull());
  it("brings the pain offer back after new pain", () => {
    const dismissed = [{ offer: "pain" as const, date: "2027-01-02" }];
    expect(offerFor({ ...base, pain: [pain("2027-01-01")], dismissed })).toBeNull();
    expect(offerFor({ ...base, pain: [pain("2027-01-01"), pain("2027-01-10")], dismissed })?.kind).toBe("pain");
  });
});
```

Note: `PainRow` has no `goneOn` yet; add `goneOn?: string | null;` to `PainRow` in `src/workout/guardrails/types.ts` in this task (just the type, with the comment `/** A gone body log's last day (its goneOn), when known */`). Task 2 fills it in.

- [ ] **Step 2: Run to see it fail**

Run: `npx jest src/workout/__tests__/loadPlan.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 3: Write the module**

```ts
import { addDays, differenceInCalendarDays, format } from "date-fns";
import { OLD_PAIN_DAYS, cap, spotLabel } from "./guardrails/pain";
import { regionOf } from "./guardrails/regions";
import { fromYmd, ymd } from "./guardrails/history";
import type { PainRow } from "./guardrails/types";
import type { PainSpot } from "./setTags";

/** Wrist exercises get the wrist wording in the offer */
export const isWristExercise = (name: string) => /wrist/i.test(name);

/** Clean sessions at a load before the next step (spec: Status) */
export const CLEAN_SESSIONS = 6;
/** Workout RPE above this makes a session unclean */
export const MAX_RPE = 7;
/** Days pain must be quiet before the after-pain offer */
export const PAIN_QUIET_DAYS = 7;
const BAD_TAGS = ["pain", "badForm", "failed"];

export type LoadPlan = {
  id: string;
  exerciseId: string;
  loadKg: number;
  targetKg: number;
  stepKg: number;
  weeksPerStep: number;
  /** Local day the current load began, yyyy-MM-dd */
  loadSince: string;
};

/** One finished workout's work sets of the plan's exercise, as cleanSession needs them */
export type PlanSession = {
  workoutId: string;
  /** Local day, yyyy-MM-dd */
  date: string;
  rpe: number | null;
  targetMin: number | null;
  /** Work sets (no warm-ups, no skipped): the heaviest kg, reps reached (seconds for a hold), tags */
  sets: { loadKg: number; reached: number; tags: string[] }[];
};

export type PlanStatus = {
  kind: "due" | "held" | "waiting" | "done";
  /** Whole weeks since countFrom, capped at weeksPerStep */
  weeksDone: number;
  /** Clean sessions on or after countFrom */
  cleanSessions: number;
  countFrom: string;
  /** Held only: "Left elbow pain logged on Dec 20" */
  reason?: string;
};

export type PlanOffer = { kind: "flag" } | { kind: "pain"; spot: string };

/** The regions a plan watches: joints and primary muscles (secondary muscles are too loose) */
export const planRegions = ({
  areas,
  muscles,
}: {
  areas: string[];
  muscles: { primary: string[] };
}) => [
  ...new Set([
    ...areas.map(part => regionOf({ kind: "joint", part })),
    ...muscles.primary.map(part => regionOf({ kind: "muscle", part })),
  ]),
];

const isPain = (r: PainRow) => (r.reason == null || r.reason === "pain") && r.score > 0;
const matches = (r: PainRow, regions: string[]) => isPain(r) && regions.includes(regionOf(r));
/** The day a pain row counts on: an ongoing log's is today, a gone log's its goneOn */
const painDay = (r: PainRow, today: string) =>
  r.ongoing ? today : r.gone && r.goneOn ? r.goneOn : r.date;

/** The days matching pain counts on, sorted, without repeats */
export const painDays = (pain: PainRow[], regions: string[], today: string) =>
  [...new Set(pain.filter(r => matches(r, regions)).map(r => painDay(r, today)))].sort();

/** The latest matching pain row by its day, for naming it */
const latestPain = (pain: PainRow[], regions: string[], today: string) =>
  pain
    .filter(r => matches(r, regions))
    .sort((a, b) => painDay(a, today).localeCompare(painDay(b, today)))
    .at(-1);

const tagBase = (t: string) => t.split(":")[0];

/** A session at the plan's load with every rep, no bad tags and RPE ≤ 7 (unrated passes) */
export const cleanSession = (s: PlanSession, loadKg: number) => {
  const atLoad = s.sets.filter(x => x.loadKg >= loadKg);
  if (!atLoad.length) return false;
  if (s.targetMin != null && atLoad.some(x => x.reached < s.targetMin!)) return false;
  if (s.sets.some(x => x.tags.some(t => BAD_TAGS.includes(tagBase(t))))) return false;
  return s.rpe == null || s.rpe <= MAX_RPE;
};

export const planStatus = (
  plan: LoadPlan,
  sessions: PlanSession[],
  pain: PainRow[],
  regions: string[],
  today: string
): PlanStatus => {
  const days = painDays(pain, regions, today);
  const lastPain = days.at(-1);
  const afterPain = lastPain ? ymd(addDays(fromYmd(lastPain), 1)) : null;
  const countFrom = afterPain && afterPain > plan.loadSince ? afterPain : plan.loadSince;
  const since = differenceInCalendarDays(fromYmd(today), fromYmd(countFrom));
  const weeksDone = Math.max(0, Math.min(plan.weeksPerStep, Math.floor(since / 7)));
  const cleanSessions = sessions.filter(s => s.date >= countFrom && cleanSession(s, plan.loadKg)).length;
  const base = { weeksDone, cleanSessions, countFrom };
  if (plan.loadKg >= plan.targetKg) return { kind: "done", ...base };
  const latest = latestPain(pain, regions, today);
  const recent =
    lastPain != null && differenceInCalendarDays(fromYmd(today), fromYmd(lastPain)) < plan.weeksPerStep * 7;
  if (latest && recent) {
    const spot = cap(spotLabel(latest as PainSpot));
    const reason = latest.ongoing
      ? `${spot} pain is ongoing`
      : `${spot} pain logged on ${format(fromYmd(lastPain!), "MMM d")}`;
    return { kind: "held", ...base, reason };
  }
  const due = since >= plan.weeksPerStep * 7 && cleanSessions >= CLEAN_SESSIONS;
  return { kind: due ? "due" : "waiting", ...base };
};

/** The plan after "Use 9 kg": one step on, never past the target, the clock restarted */
export const stepUp = (plan: LoadPlan, today: string): LoadPlan => ({
  ...plan,
  loadKg: Math.min(Math.round((plan.loadKg + plan.stepKg) * 100) / 100, plan.targetKg),
  loadSince: today,
});

/** Roughly when the target is reached at full pace: "around April 2027" */
export const targetDate = (plan: LoadPlan, today: string) => {
  const steps = Math.max(0, Math.ceil((plan.targetKg - plan.loadKg) / plan.stepKg));
  return `around ${format(addDays(fromYmd(today), steps * plan.weeksPerStep * 7), "MMMM yyyy")}`;
};

/** Which offer an exercise without a plan gets after a weighted set; null for none (spec: Offers) */
export const offerFor = ({
  tendonHeavy,
  regions,
  pain,
  hasPlan,
  dismissed,
  today,
}: {
  tendonHeavy: boolean;
  regions: string[];
  pain: PainRow[];
  hasPlan: boolean;
  /** This exercise's offer_dismissed events */
  dismissed: { offer: "flag" | "pain"; date: string }[];
  today: string;
}): PlanOffer | null => {
  if (hasPlan) return null;
  const days = painDays(pain, regions, today);
  const last = days.at(-1);
  if (last) {
    const age = differenceInCalendarDays(fromYmd(today), fromYmd(last));
    const lastDismissal = dismissed.filter(d => d.offer === "pain").map(d => d.date).sort().at(-1);
    if (age >= PAIN_QUIET_DAYS && age <= OLD_PAIN_DAYS && !(lastDismissal && lastDismissal >= last))
      return { kind: "pain", spot: spotLabel(latestPain(pain, regions, today)! as PainSpot) };
  }
  if (tendonHeavy && !dismissed.some(d => d.offer === "flag")) return { kind: "flag" };
  return null;
};
```

Check `spotLabel`'s output for `{ kind: "joint", part: "elbow", side: "left" }` is `"left elbow"` and that `cap`, `ymd`, `fromYmd` are exported where imported (grep; `pain.ts` imports `fromYmd, ymd` from `./history`). Adjust imports, not behaviour, if a name lives elsewhere. If `spotLabel` wants a `PainSpot` type, pass `{ kind, part, side }`.

- [ ] **Step 4: Run the tests**

Run: `npx jest src/workout/__tests__/loadPlan.test.ts`
Expected: PASS. If a date expectation is off by one, re-check against the spec's rule (`count from` = later of `loadSince` and the day after the latest pain day; due needs `≥ weeksPerStep × 7` days since `count from`), and fix the code or the test so they match the spec.

- [ ] **Step 5: Commit** — e.g. "feat(load-plan): Add the tendon plan rules" (`Changelog: Feature`).

---

### Task 2: Tables, migration, library flag and pain gone day

**Files:**
- Modify: `mobile/src/db/schema.ts` (after `goalTable`), `mobile/src/db/types.ts`
- Generated: `mobile/src/drizzle/0073_load_plan.sql`, `meta/*`, `migrations.js`
- Modify: `mobile/src/db/seed/exercises.json`, `mobile/src/db/seed/library.ts`
- Modify: `mobile/src/workout/guardrails/storeHelpers.ts` (`toPainRow`, ~line 52; its `log` param type ~63-70)
- Test: `mobile/src/db/seed/__tests__/` (add to an existing library test file, or create `tendonHeavy.test.ts`), `mobile/src/db/__tests__/` guardrail pain test if one covers `toPainRow`

- [ ] **Step 1: Add the tables**

```ts
/** A tendon plan (spec 30): the exercise's load rises a small step at a time; archivedAt when stopped or reached */
export const loadPlanTable = sqliteTable("load_plan", {
  id: text().primaryKey(),
  exerciseId: text().notNull(),
  loadKg: real().notNull(),
  targetKg: real().notNull(),
  stepKg: real().notNull(),
  weeksPerStep: int().notNull(),
  /** Local day the current load began, yyyy-MM-dd */
  loadSince: text().notNull(),
  createdAt: text().notNull(),
  archivedAt: text(),
});

/** A tendon plan's history line, or a dismissed plan offer (planId null) */
export const loadPlanEventTable = sqliteTable("load_plan_event", {
  id: text().primaryKey(),
  exerciseId: text().notNull(),
  planId: text(),
  /** Local day, yyyy-MM-dd */
  date: text().notNull(),
  kind: text().notNull(), // started | restarted | stepped | reached | stopped | offer_dismissed
  loadKg: real(),
  offer: text(), // flag | pain; only for offer_dismissed
});
```

Add `SelectLoadPlan` / `CreateLoadPlan` / `SelectLoadPlanEvent` to `src/db/types.ts` following the file's existing pattern (`typeof table.$inferSelect`).

- [ ] **Step 2: Generate the migration**

Run: `npx drizzle-kit generate --name load_plan`
Expected: `src/drizzle/0073_load_plan.sql` with two `CREATE TABLE` statements, plus updated `meta/_journal.json`, `meta/0073_snapshot.json`, `migrations.js`. Open the SQL; it must only create those two tables.

- [ ] **Step 3: Library flag (test first)**

Test: `isTendonHeavy` is true for `fd05f807-02b7-4d1b-aa6e-052b4e931800` (Straight-arm raise) and `63a935a3-7b54-430b-90e1-ba6b3f61b16f` (Wrist curl), false for a squat id from the file, and exactly 21 library entries have the flag.

Add `"tendonHeavy": true` to these 21 entries in `exercises.json` (match by name; ids from the file): Straight-arm raise, Planche lean, Tuck front lever raise, Front lever raise, 90-degree front lever raise, Straight-Arm Dumbbell Pullover, Straight-Arm Pulldown, Standing Dumbbell Straight-Arm Front Delt Raise Above Head, Wrist curl, Wrist extension, Sideways wrist curl, Standing sideways wrist curl, Wrist pronation/supination, Wrist roller, Cable Wrist Curl, Palms-Down Wrist Curl Over A Bench, Palms-Up Barbell Wrist Curl Over A Bench, Seated Palm-Up Barbell Wrist Curl, Seated Palms-Down Barbell Wrist Curl, Seated Two-Arm Palms-Up Low-Pulley Wrist Curl, Standing Palms-Up Barbell Behind The Back Wrist Curl. Use a Python script that loads and re-dumps the JSON **only if** the dump reproduces the file byte-for-byte without changes first (check `json.dumps(json.load(f), indent=?, ensure_ascii=False)` against the original); otherwise insert the key with targeted text edits. `git diff --stat` must show only 21-ish added lines.

In `library.ts`, following `WARMUP` / `isWarmup`:

```ts
const TENDON = new Set(seed.flatMap(e => ("tendonHeavy" in e && e.tendonHeavy ? [e.id] : [])));

/** Whether the library marks it as tendon-heavy: a tendon plan is offered on it (spec 30) */
export const isTendonHeavy = (exerciseId: string) => TENDON.has(exerciseId);
```

(`isWristExercise` for the offer copy is in `loadPlan.ts`, Task 1.)

- [ ] **Step 4: `PainRow.goneOn`**

In `src/workout/guardrails/storeHelpers.ts` `toPainRow`, add `goneOn` to its `log` parameter type and, where it sets `gone: true` from the log, also set `goneOn: log.goneOn ?? null`. Check `loadGuardrailPain` (`src/db/guardrails.ts:141`) passes the whole `bodyLogTable` row so `goneOn` arrives. Add or extend a test that a gone body-log spot's `PainRow` carries `goneOn` (find the existing `loadGuardrailPain` / `toPainRow` test with `grep -rn "toPainRow\|loadGuardrailPain" src --include=*.test.ts`).

- [ ] **Step 5: Fix type errors**

Run: `npx tsc --noEmit -p .` until clean. Run `npx jest src/db src/workout` — PASS.

- [ ] **Step 6: Commit** — e.g. "feat(load-plan): Add plan tables and the tendon flag".

---

### Task 3: Backup version 12, sync and the API cap

**Files:**
- Modify: `mobile/src/backup/backup.ts` (`BACKUP_VERSION`, data type, `emptyWorkoutData`, parse/version check), `mobile/src/backup/upgradeBackup.ts` if it lists tables, `mobile/src/sync/localSnapshot.ts`, the restore path that writes backup lists into tables (grep `guardrailActions` across `src/backup` and `src/sync` and mirror every place it appears)
- Modify: `api/src/main/java/com/impulse/api/dto/SnapshotDto.java:10-14`, `api/src/main/java/com/impulse/api/service/SnapshotService.java` (`validate`)
- Test: `mobile/src/backup/__tests__/backup.test.ts`, the API's snapshot test (grep `must be 1, 2, 3` in `api/src/test`)

- [ ] **Step 1: Failing mobile tests** (mirror Task 3 of `2026-12-22-exercise-settings.md`): a v12 round trip keeps one `loadPlans` row and one `loadPlanEvents` row; a v11 backup without the lists parses to `[]` for both, `sourceVersion` 11.

- [ ] **Step 2: Implement**: `BACKUP_VERSION = 12`; accept 12 in the version check; `loadPlans` and `loadPlanEvents` lists, parsed like `goals` (each field with the file's `str`/`num` helpers; `// Absent before version 12`); written and read wherever `guardrailActions` is (localSnapshot, restore/replace, wipe). Run `npx jest src/backup src/sync` — PASS. Update literal `version: 11` expectations to 12.

- [ ] **Step 3: API (test first)**: in the API test, a version 10, 11 and 12 snapshot is accepted; a version 12 body without a `loadPlans` array gets 400 "loadPlans must be an array". Then: `@Max(value = 12, …)` and both messages `"must be between 1 and 12"`; update the record's doc comment; in `validate`, `if (snapshot.version() >= 12)` check `loadPlans` and `loadPlanEvents` like the `>= 9` block. Update any test asserting the old message. Run from `api/`: `./mvnw -q test` (or `./gradlew test`, whichever the folder has). Expected: PASS.

- [ ] **Step 4: Commit** — e.g. "feat(backup): Keep tendon plans in backups and accept v12" (`Changelog: Feature`). Mention in the body that the API had capped uploads at version 9.

---

### Task 4: The plan store

**Files:**
- Create: `mobile/src/db/loadPlans.ts`
- Test: `mobile/src/db/__tests__/loadPlansDb.test.ts` (harness as in `logResultDb.test.ts`: memoryDb mock, `markDataChanged` mock, `expo-crypto` mock)

Functions (all call `markDataChanged()` after a write, like `goals.ts`; dates as local `yyyy-MM-dd` via `ymd(now)`):

```ts
export const loadActivePlans: () => Promise<LoadPlan[]>; // archivedAt null
export const loadPlanEvents: (exerciseId: string) => Promise<SelectLoadPlanEvent[]>; // newest first
export const loadDismissals: () => Promise<Map<string, { offer: "flag" | "pain"; date: string }[]>>; // by exerciseId
export const startPlan: (p: Omit<LoadPlan, "id" | "loadSince">, now?: Date) => Promise<LoadPlan>; // event started
export const editPlan: (id: string, p: Pick<LoadPlan, "loadKg" | "targetKg" | "stepKg" | "weeksPerStep">, now?: Date) => Promise<LoadPlan>;
//   load changed → loadSince = today + event restarted(loadKg); otherwise loadSince kept, no event
export const stepPlan: (id: string, now?: Date) => Promise<{ plan: LoadPlan; reached: boolean }>;
//   stepUp(); event stepped; when loadKg >= targetKg also archive + event reached
export const stopPlan: (id: string, now?: Date) => Promise<void>; // archive + event stopped
export const dismissOffer: (exerciseId: string, offer: "flag" | "pain", now?: Date) => Promise<void>;
export const loadPlanSessions: (exerciseId: string, since: string) => Promise<PlanSession[]>;
```

`loadPlanSessions`: finished workouts (`status = "finished"`) with a `workout_exercise` of this exercise, whose local start day ≥ `since`, oldest first. Per workout: `date` = local day of `startedAt`, `rpe`, `targetMin` of that workout_exercise, and its work sets (`warmup = false`, `skipped = false`, and the set's own `exerciseId` null or equal to the exercise): `loadKg` = max `loadKg` of its segments (0 when none), `reached` = reps (seconds for a `time` exercise) of the best `full` segment, the weaker side for per-side sets (reuse the logic of `reached` in `src/workout/progression.ts:50` — export it from there rather than copying), `tags` parsed from the JSON column. `reached` takes a `SetDraft`: build drafts with the existing loader that turns set + segment rows into `SetDraft`s (the one feeding `lastByWe` / `historyByEx` in `[id].tsx`; grep `toDraft` / `historyFor` in `src/db`) rather than hand-assembling. Use the local-day helper the codebase already uses for workouts (grep `ymd(` in `src/db`).

- [ ] **Step 1:** Write tests: start writes a plan and a started event; edit with a new load restarts `loadSince` and logs restarted; edit of target only keeps `loadSince` and logs nothing; step 8→9 logs stepped; step 9→10 with target 10 archives and logs reached (and `loadActivePlans` no longer lists it); stop archives and logs stopped; dismissals group by exercise; `loadPlanSessions` returns a finished workout's work sets with tags and RPE, skips warm-ups, skipped sets, cancelled workouts and other exercises.
- [ ] **Step 2:** Run — FAIL. **Step 3:** Implement. **Step 4:** Run — PASS; `npx tsc --noEmit -p .` clean.
- [ ] **Step 5: Commit** — e.g. "feat(load-plan): Store tendon plans and their history".

---

### Task 5: Plan load on the rows, no bump, no ease-back-in cut

**Files:**
- Modify: `mobile/src/workout/startRows.ts` (`startRowsFor`), test `src/workout/__tests__/startRows.test.ts` (create if absent)
- Modify: `mobile/src/workout/guardrails/applyFix.ts` (`easeSpot` case ~line 185) and its test
- Modify: callers of `applyFix` / the function that applies guardrail fixes at workout start (grep `applyFix(` / the exported name) to pass the planned exercise ids
- Modify: `mobile/src/hooks/useNextTime.ts`, `mobile/app/workout/[id].tsx` (`startByWe` ~line 695, `suggestionByWe` ~line 750)
- Create: `mobile/src/hooks/useLoadPlans.ts`

- [ ] **Step 1: Failing test for `startRowsFor`**: given `ctx.planLoadKg = 8`, last time's sets at 10 kg × 10 that reached targetMax (so a bump would apply), the rows' kg are 8 and `bump` is null. Without `planLoadKg`, behaviour is unchanged (existing tests keep passing).

- [ ] **Step 2: Implement**: add optional `planLoadKg?: number | null` to `startRowsFor`'s `ctx`. When set, after `plannedStartRows`, map each non-null row through `replaceLoad(row, planLoadKg)` (`src/workout/ghostValues.ts:73`) — work rows only; this function only builds work rows — and return `bump: null, reason: null`.

- [ ] **Step 3: easeSpot (test first)**: the cut is worked out in `planFixWrites` (`src/workout/guardrails/applyFix.ts:78`, easeSpot case ~185). Test: an easeSpot fix whose `exerciseIds` include an exercise with an active plan neither cuts its load nor swaps it; another exercise in the same fix is still eased; a fix naming only plan exercises stays queued (the existing `if (!hit.length) break;` — leave that behaviour, it fires later on a non-plan exercise or after the plan ends). Implement with a required `planned: Set<string>` input filtered as `!planned.has(e.exerciseId)`. Its real callers must pass the real set — no empty default:
  - `applyGuardrailFixes` (`src/db/guardrails.ts:~680`, run in the workout-start transaction from `src/db/workoutSession.ts:~389`): read `load_plan` rows with `archivedAt` null inside the same `tx`.
  - `src/workout/guardrails/storeHelpers.ts:~243` and `:~294` (re-plan / re-apply after undo): pass the same set (read it in their db callers).
  Add a DB-level test that starting a workout with an applied easeSpot fix and an active plan on that exercise leaves its rows at full load.

- [ ] **Step 4: `useLoadPlans`**: a hook that loads `loadActivePlans()` and `loadDismissals()`, reloads on the app's data-changed signal the way other hooks do (grep how `useProgress` or goals reload, e.g. a `dataVersion` subscription in `src/db/dataVersion.ts`), and returns `{ plans: Map<exerciseId, LoadPlan>, dismissals, reload }`.

- [ ] **Step 5: Wire**:
  - `app/workout/[id].tsx` `startByWe`: pass `planLoadKg: plans.get(we.exerciseId)?.loadKg` in ctx.
  - `suggestionByWe`: return no suggestion for an exercise with a plan.
  - `useNextTime.ts`: same `planLoadKg` and no step suggestion for a plan exercise, so the finish page's "Next time" shows the plan's kg with no bump line.
  - Only for workouts that are active; a finished workout keeps showing what it logged (it already shows logged sets).

- [ ] **Step 6:** `npx jest` (whole suite) and `npx tsc --noEmit -p .` — PASS / clean.
- [ ] **Step 7: Commit** — e.g. "feat(load-plan): Plan a tendon plan's load and skip the bump".

---

### Task 6: Workout card: chip, banners and the setup sheet

**Files:**
- Create: `mobile/src/components/workout/TendonPlanBanner.tsx`, `mobile/src/components/workout/TendonPlanSheet.tsx`
- Modify: `mobile/src/components/workout/ExerciseCard.tsx`, `mobile/app/workout/[id].tsx`, `mobile/src/hooks/useLoadPlans.ts`

Look at the existing step-suggestion strip on the card (grep `stepByWe` in `app/workout/[id].tsx` and its prop in `ExerciseCard.tsx`) and the finish page's tinted rows (`FinishPage.tsx:72-92`, `GREEN`, tints like `rgba(48,209,88,0.15)`) and copy their look: rounded tinted banner, icon tile, title, grey line, primary pressable button + grey button. Colours: offer `#64d2ff` tint, due `#30D158`, held `#FF9F0A`. Pick existing `IconName`s (an up arrow / trending icon for due and offer, a pause or info icon for held); if none fits, draw one in the icon file following its rules.

**Statuses per card** (compute in `useLoadPlans` or a `useMemo` in the screen):
- For each workout exercise with a plan: `planStatus(plan, sessions, pain, regions, today)` where `sessions = await loadPlanSessions(exerciseId, plan.loadSince)`, `pain = await loadGuardrailPain()`, `regions = planRegions({ areas, muscles: exerciseInfo(exercise).muscles })` (export `parseAreas` from `regions.ts` and add `exercisePlanRegions(exercise)` in a non-pure spot such as `src/db/loadPlans.ts`, so `regions.ts` never imports `loadPlan.ts` — no import cycle).
- For each workout exercise without a plan: `offerFor({ tendonHeavy: isTendonHeavy(id), regions, pain, hasPlan: false, dismissed, today })`, shown only once the card has a confirmed work set with kg > 0 and only while the workout is active.

**Banner states** (strings exactly as the spec):
- Offer flag: title "Plan slow steps for this?", line "Straight arm work loads tendons. They adapt slower than muscle, so add load about once a month." (or "Wrist work loads tendons. …" when the name matches /wrist/i); buttons "Set up plan" / "Not now" (→ `dismissOffer(id, "flag")`).
- Offer pain: title "Your {spot} pain has cleared. Climb back slowly on this?" (`spot` from `offerFor`), same buttons (→ `dismissOffer(id, "pain")`).
- Due: "Step up to {next} kg?" / "{load} kg has been clean for {weeksDone} weeks, {cleanSessions} sessions." Buttons "Use {next} kg" / "Not yet". Use → `stepPlan(id)`; do **not** call `applyAddedWeight` (it also rewrites the routine row, `src/db/stepSuggestions.ts:61-79`). `stepPlan` marks data changed, `useLoadPlans` reloads, and `startByWe` recomputes the ghost rows at the new load. Rows the user edited by hand (planned drafts) keep their values; verify on the emulator that untouched rows move to 9 kg; if `reached`, show "Target reached: {target} kg" in place of the banner for the rest of the workout. Not yet → hide for this workout (component state keyed by workout id).
- Held: "Staying at {load} kg" / "{reason}. Next step once {load} kg is clean again: {min(cleanSessions, 6)} of 6 sessions so far."
- Waiting: no banner.
- Chip "Tendon plan" next to the exercise name while a plan is active.

Show the banner where the step suggestion strip sits; a plan card never has a step suggestion (Task 5), so they don't collide.

**Setup sheet** (`TendonPlanSheet`): props `{ exercise, plan?: LoadPlan, startLoadKg, defaultStepKg, onClose, onSaved }`. Four −/+ rows: Current load (step = stepKg, min 0), Target (min load + step), Step (0.5 kg steps, min 0.5), Weeks per step (1–12). Prefill per spec: load = heaviest work-set kg of the last workout (pass from the screen; the current card's confirmed set when opened from the offer), target = load + 2 × step, step = `loadStepFor(exercise.loadStepKg, libraryLoadStep(id))` or 1, weeks 4. Rule line: "A step needs {weeks} weeks and 6 clean sessions: all reps done, no pain / bad form / failed tags, workout RPE ≤ 7, no pain in {regions joined}. Target reached {targetDate}." Button "Start plan" (`startPlan`) or, when editing, "Save" (`editPlan`) plus a red "Stop plan" (`stopPlan`). Use the app's existing bottom-sheet component (grep the sheet `LogResultSheet.tsx` uses) and its stepper look.

- [ ] Steps: build the banner and sheet; wire into `ExerciseCard` (new optional props `planChip?: boolean`, `planBanner?: ReactNode` or a typed banner prop — follow how the card takes the step suggestion); wire state and handlers in `[id].tsx`; `npx tsc --noEmit -p .` clean; `npx jest` PASS; eslint on changed files clean.
- [ ] Commit — e.g. "feat(load-plan): Offer, suggest and hold tendon steps on the card".

---

### Task 7: Progress page block

**Files:**
- Create: `mobile/src/components/progress/TendonPlanBlock.tsx`
- Modify: `mobile/src/components/progress/ExerciseProgress.tsx`

Block (design picture 4 in the spec): title "Tendon plan" with an "Edit" link (opens `TendonPlanSheet` with the plan); "{load} kg → {target} kg" and "step every {weeks} wk"; a bar filled to `min(weeksDone / weeksPerStep, cleanSessions / 6)`; the line "Next step {next} kg: week {weeksDone} of {weeksPerStep} · {min(cleanSessions, 6)} of 6 clean sessions" (held: the held reason instead); the history from `loadPlanEvents(exerciseId)` as date + text: started "Started at {kg} kg", restarted "Restarted at {kg} kg", stepped "Stepped to {kg} kg", reached "Reached {kg} kg", stopped "Stopped"; dismissals not shown. With no active plan: a "Tendon plan" row with a "Set up" button that opens the sheet, shown only for weighted exercises (`loadStyle` external or any history set with kg > 0). History of past (archived) plans still lists under it.

- [ ] Steps: build, place it under the exercise's existing records/best section, type-check, jest, eslint.
- [ ] Commit — e.g. "feat(load-plan): Show the tendon plan on the progress page".

---

### Task 8: Full check and the emulator test

- [ ] `npx jest` — all suites PASS. `npx tsc --noEmit -p .` — clean. From `api/`, the API tests PASS.
- [ ] Emulator (Pixel_9, `emulator-5554`, package `com.tomimarkus991.impulse.dev`; Metro may already be running — check `adb devices` and the app before starting another). Never tap the floating workout/gear bubble near (970,1590). Finished workouts ask "This workout is finished / Change it" before editing.
  1. Start a workout with Straight-arm raise, log 8 kg × 10 → offer banner shows; "Set up plan" → sheet prefilled 8 / 10 / 1 / 4 → Start plan → chip shows.
  2. Seed history for a due step (6 finished workouts over 4+ weeks at 8 kg, clean) with a small script against a copy of the dev db, or by backdating `load_since` and inserting workouts via `adb shell run-as … sqlite3` if available; otherwise test due via the progress page numbers. Start a workout → "Step up to 9 kg?" → Use 9 kg → unlogged rows show 9 kg; progress history shows "Stepped to 9 kg".
  3. Log left elbow pain in the body log → next workout shows "Staying at 9 kg" with the reason.
  4. Progress page block shows load → target, bar, counts and history; Edit → lower load → "Restarted at …".
  5. Clean up test data (stop the plan, delete test workouts and the pain log).
- [ ] Mark all tasks done in `docs/superpowers/plans/2026-12-22-tendon-load-plan.md.tasks.json`; commit — e.g. "docs(plans): Mark the tendon plan tasks done".
