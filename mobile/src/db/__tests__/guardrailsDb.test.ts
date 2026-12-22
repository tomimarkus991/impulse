import { afterAll, beforeAll, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { eq } from "drizzle-orm";
import { db } from "../../../app/_layout";
import {
  actionsSync,
  applyGuardrailFixes,
  loadGuardrailPain,
  rewarmSpotDrills,
} from "../guardrails";
import { undoGuardrailOnExercise, undoGuardrailOnWorkout } from "../guardrailUndo";
import { lockRowsTx, skipSpotWarmup } from "../spotLock";
import { spotLocks } from "../../workout/guardrails/spotLock";
import { spotWarmupFor } from "../../workout/spotWarmups";
import { deleteWorkout } from "../workouts";
import { startWorkout } from "../workoutSession";
import { guardrailRows } from "../../workout/guardrails/applyFix";
import {
  bodyLogTable,
  exercisesTable,
  guardrailActionTable,
  loadPlanTable,
  painTable,
  presetsTable,
  templateItemsTable,
  workoutExercisesTable,
  workoutSetsTable,
  workoutsTable,
} from "../schema";
import { parseAction, parseWeGuardrail, serializeFix } from "../../workout/guardrails/actionJson";
import type { Fix } from "../../workout/guardrails/types";

// The app's database, swapped for an in-memory one with every migration run
jest.mock("../../../app/_layout", () => ({ db: require("../testing/memoryDb").memoryDb() }));
jest.mock("../../sync/upload", () => ({ markDataChanged: () => {} }));
jest.mock("expo-crypto", () => ({ randomUUID: () => require("crypto").randomUUID() }));

// The fixtures are dated around the 8 Dec 2026 workout, and the code reads the clock to tell
// which fixes are still live, so the clock is pinned to that day (only Date, not the timers)
beforeAll(() => {
  jest.useFakeTimers({
    now: new Date("2026-12-08T12:00:00.000Z"),
    doNotFake: [
      "hrtime",
      "nextTick",
      "performance",
      "queueMicrotask",
      "requestAnimationFrame",
      "cancelAnimationFrame",
      "requestIdleCallback",
      "cancelIdleCallback",
      "setImmediate",
      "clearImmediate",
      "setInterval",
      "clearInterval",
      "setTimeout",
      "clearTimeout",
    ],
  });
});
afterAll(() => {
  jest.useRealTimers();
});

const W = "w-today";
const PRESET = 7;

const exercise = (id: string, pattern = "squat") =>
  db.insert(exercisesTable).values({ id, name: id, kind: "reps", pattern }).run();

const workout = (id: string, status: string, startedAt: string, presetId: number | null = PRESET) =>
  db
    .insert(workoutsTable)
    .values({
      id,
      status,
      startedAt,
      presetId,
      finishedAt: status === "finished" ? startedAt : null,
    })
    .run();

const we = (
  id: string,
  exerciseId: string,
  plannedSets: number,
  extra: Partial<typeof workoutExercisesTable.$inferInsert> = {}
) =>
  db
    .insert(workoutExercisesTable)
    .values({
      id,
      workoutId: W,
      exerciseId,
      position: Number(id.replace(/\D/g, "") || 0),
      plannedSets,
      status: "planned",
      ...extra,
    })
    .run();

const action = (
  id: string,
  fix: Fix,
  extra: Partial<typeof guardrailActionTable.$inferInsert> = {}
) =>
  db
    .insert(guardrailActionTable)
    .values({
      id,
      key: id,
      kind: "fix",
      fix: serializeFix(fix, undefined),
      level: 1,
      createdAt: "2026-12-01T00:00:00.000Z",
      ...extra,
    })
    .run();

const row = (id: string) =>
  db.select().from(workoutExercisesTable).where(eq(workoutExercisesTable.id, id)).all()[0];
const guard = (id: string) => parseWeGuardrail(row(id)?.guardrail ?? null);
const act = (id: string) =>
  parseAction(
    db.select().from(guardrailActionTable).where(eq(guardrailActionTable.id, id)).all()[0]
  );
const apply = () => db.transaction(tx => applyGuardrailFixes(tx, W));

beforeEach(() => {
  for (const t of [
    exercisesTable,
    workoutsTable,
    workoutExercisesTable,
    workoutSetsTable,
    guardrailActionTable,
    painTable,
    bodyLogTable,
    loadPlanTable,
    presetsTable,
    templateItemsTable,
  ])
    db.delete(t).run();
  for (const id of ["warm", "squat", "lunge", "dip", "pistol"]) exercise(id);
  workout(W, "active", "2026-12-08T10:00:00.000Z");
  we("we0", "warm", 2, { section: "warmup" });
  we("we1", "squat", 3);
  we("we2", "lunge", 4);
});

describe("applyGuardrailFixes", () => {
  it("writes a lighter day into the main sets, keeps the sets before, and marks it applied", () => {
    action("l", { kind: "lighter" });
    apply();
    expect([row("we0").plannedSets, row("we1").plannedSets, row("we2").plannedSets]).toEqual([
      2, 2, 3,
    ]);
    expect(guard("we1")).toMatchObject({ actionIds: ["l"], plannedSetsBefore: 3, noBump: true });
    expect(act("l").appliedWorkoutId).toBe(W);
  });

  it("writes each fix once, however often it runs", () => {
    action("l", { kind: "lighter" });
    apply();
    apply();
    expect(row("we1").plannedSets).toBe(2);
  });

  it("moves an ease-in to its next step", () => {
    action("e", { kind: "easeIn", step: 0 });
    apply();
    expect(guard("we2")).toMatchObject({ loadPct: 0.6, plannedSetsBefore: 4 });
    expect(act("e").fix).toEqual({ kind: "easeIn", step: 1 });
  });

  it("skips the exercises of a pain fix with a protect spot on each", () => {
    action("p", {
      kind: "skip",
      exerciseIds: ["squat"],
      spot: { kind: "joint", part: "knee", side: "left" },
    });
    apply();
    expect(row("we1").status).toBe("skipped");
    expect(guard("we1")).toMatchObject({ skipped: true, actionIds: ["p"] });
    expect(
      db.select().from(painTable).where(eq(painTable.workoutExerciseId, "we1")).all()
    ).toMatchObject([
      { reason: "protect", part: "knee", side: "left", score: 0, date: "2026-12-08" },
    ]);
  });

  it("adds back an exercise at the end of the main section with last time's sets", () => {
    workout("w-old", "finished", "2026-11-01T10:00:00.000Z");
    db.insert(workoutExercisesTable)
      .values({
        id: "old1",
        workoutId: "w-old",
        exerciseId: "dip",
        position: 0,
        plannedSets: 2,
        status: "planned",
      })
      .run();
    for (const p of [0, 1])
      db.insert(workoutSetsTable)
        .values({
          id: `s${p}`,
          workoutExerciseId: "old1",
          position: p,
          completedAt: "2026-11-01T10:05:00.000Z",
        })
        .run();
    action("a", { kind: "addBack", exerciseId: "dip" });
    apply();
    const added = db
      .select()
      .from(workoutExercisesTable)
      .where(eq(workoutExercisesTable.exerciseId, "dip"))
      .all()
      .find(r => r.workoutId === W)!;
    expect(added).toMatchObject({ status: "added", section: "main", plannedSets: 2 });
    expect(added.position).toBeGreaterThan(row("we2").position);
    expect(parseWeGuardrail(added.guardrail)).toMatchObject({ added: true, addedBy: "a" });
  });
});

describe("Undo", () => {
  it("on an exercise brings its sets back", () => {
    action("l", { kind: "lighter" });
    apply();
    undoGuardrailOnExercise("we1");
    expect(row("we1").plannedSets).toBe(3);
    expect(guard("we1")?.undone).toBe(true);
    expect(row("we2").plannedSets).toBe(3);
  });

  it("on a skipped exercise unskips it and drops its protect spot", () => {
    action("p", {
      kind: "skip",
      exerciseIds: ["squat"],
      spot: { kind: "joint", part: "knee", side: "left" },
    });
    apply();
    undoGuardrailOnExercise("we1");
    expect(row("we1").status).toBe("planned");
    expect(db.select().from(painTable).all()).toEqual([]);
  });

  it("on a skipped exercise added by hand gives it back as added", () => {
    we("we3", "dip", 3, { status: "added" });
    action("p", {
      kind: "skip",
      exerciseIds: ["dip"],
      spot: { kind: "joint", part: "elbow", side: null },
    });
    apply();
    expect(row("we3").status).toBe("skipped");
    undoGuardrailOnExercise("we3");
    expect(row("we3").status).toBe("added");
  });

  it("on an added-back exercise removes it", () => {
    workout("w-old", "finished", "2026-11-01T10:00:00.000Z");
    db.insert(workoutExercisesTable)
      .values({
        id: "old1",
        workoutId: "w-old",
        exerciseId: "dip",
        position: 0,
        plannedSets: 2,
        status: "planned",
      })
      .run();
    db.insert(workoutSetsTable)
      .values({
        id: "s0",
        workoutExerciseId: "old1",
        position: 0,
        completedAt: "2026-11-01T10:05:00.000Z",
      })
      .run();
    action("a", { kind: "addBack", exerciseId: "dip" });
    apply();
    const id = db
      .select()
      .from(workoutExercisesTable)
      .all()
      .find(r => r.workoutId === W && r.exerciseId === "dip")!.id;
    undoGuardrailOnExercise(id);
    expect(row(id)).toBeUndefined();
  });

  it("on the workout brings every exercise back and undoes the action", () => {
    action("l", { kind: "lighter" });
    apply();
    undoGuardrailOnWorkout(W, "l");
    expect([row("we1").plannedSets, row("we2").plannedSets]).toEqual([3, 4]);
    expect(act("l").undoneAt).not.toBeNull();
  });
});

describe("Undo on the workout with two fixes", () => {
  it("takes only that fix away and keeps the other", () => {
    action("e", { kind: "easeIn", step: 0 });
    action("l", { kind: "lighter" });
    apply();
    expect([row("we1").plannedSets, row("we2").plannedSets]).toEqual([1, 2]);
    undoGuardrailOnWorkout(W, "l");
    expect([row("we1").plannedSets, row("we2").plannedSets]).toEqual([2, 3]);
    expect(guard("we1")).toMatchObject({ loadPct: 0.6, noBump: true, undone: false });
    expect(act("e")).toMatchObject({ undoneAt: null, fix: { step: 1 } });
  });

  it("leaves an exercise the user already undid as it is", () => {
    action("e", { kind: "easeIn", step: 0 });
    action("l", { kind: "lighter" });
    apply();
    undoGuardrailOnExercise("we1");
    undoGuardrailOnWorkout(W, "l");
    expect(row("we1").plannedSets).toBe(3);
    expect(guard("we1")?.undone).toBe(true);
  });
});

describe("deleting a workout", () => {
  it("gives a one-time fix back to the next workout when the workout never finished", () => {
    action("l", { kind: "lighter" });
    apply();
    deleteWorkout(W);
    expect(act("l").appliedWorkoutId).toBeNull();
  });

  it("steps an ease-in back to the workout before", () => {
    workout("w-prev", "finished", "2026-12-06T10:00:00.000Z");
    db.insert(workoutExercisesTable)
      .values({
        id: "prev1",
        workoutId: "w-prev",
        exerciseId: "squat",
        position: 0,
        plannedSets: 2,
        status: "planned",
        guardrail: JSON.stringify({
          actionIds: ["e"],
          plannedSetsBefore: 3,
          loadPct: 0.6,
          noBump: true,
          added: false,
          skipped: false,
          undone: false,
        }),
      })
      .run();
    action("e", { kind: "easeIn", step: 1 }, { appliedWorkoutId: "w-prev" });
    apply();
    expect(act("e")).toMatchObject({ appliedWorkoutId: W, fix: { step: 2 } });
    deleteWorkout(W);
    expect(act("e")).toMatchObject({ appliedWorkoutId: "w-prev", fix: { step: 1 } });
  });

  it("leaves the fixes of a finished workout used", () => {
    action("l", { kind: "lighter" });
    apply();
    db.update(workoutsTable).set({ status: "finished" }).where(eq(workoutsTable.id, W)).run();
    deleteWorkout(W);
    expect(act("l").appliedWorkoutId).toBe(W);
  });
});

describe("easing a spot back in", () => {
  const knee = { kind: "joint" as const, part: "knee", side: null };
  const ease = (step: number): Fix => ({
    kind: "easeSpot",
    exerciseIds: ["squat", "lunge"],
    spot: knee,
    step,
  });
  const pain = (id: string, date: string, score: number, extra = {}) =>
    db
      .insert(painTable)
      .values({ id, date, kind: "joint", part: "knee", side: "left", score, ...extra })
      .run();
  /** A workout before today's that got step 1 */
  const eased = () => {
    workout("w-prev", "finished", "2026-12-05T10:00:00.000Z");
    db.insert(workoutExercisesTable)
      .values({
        id: "prev1",
        workoutId: "w-prev",
        exerciseId: "squat",
        position: 0,
        plannedSets: 3,
        status: "planned",
        guardrail: JSON.stringify({ actionIds: ["s"], plannedSetsBefore: 3, easeStep: 1 }),
      })
      .run();
    action("s", ease(2), { appliedWorkoutId: "w-prev" });
  };

  beforeEach(() => {
    // Split squat is the step below squat; lunge has no ladder
    db.insert(exercisesTable)
      .values({
        id: "split",
        name: "Split squat",
        kind: "reps",
        pattern: "squat",
        progressions: JSON.stringify([{ of: "squat", step: 1 }]),
      })
      .run();
  });

  it("swaps to the easier step on step 1, else 60%, and moves on a step", () => {
    action("s", ease(1));
    apply();
    expect(row("we1")).toMatchObject({ exerciseId: "split", plannedSets: 3 });
    expect(guard("we1")).toMatchObject({ swappedFrom: "squat", easeStep: 1, loadPct: null });
    expect(row("we2")).toMatchObject({ exerciseId: "lunge", plannedSets: 4 });
    expect(guard("we2")).toMatchObject({ easeStep: 1, loadPct: 0.6, noBump: true });
    expect(act("s")).toMatchObject({ appliedWorkoutId: W, fix: ease(2) });
  });

  it("leaves an exercise with a tendon plan at full load when a workout starts", () => {
    db.insert(presetsTable).values({ id: PRESET, title: "Legs", color: "#fff" }).run();
    db.insert(templateItemsTable)
      .values(
        ["squat", "lunge"].map((exerciseId, position) => ({
          id: `t-${exerciseId}`,
          presetId: PRESET,
          exerciseId,
          position,
          sets: 3,
          loadKg: 20,
        }))
      )
      .run();
    db.insert(loadPlanTable)
      .values({
        id: "plan",
        exerciseId: "lunge",
        loadKg: 20,
        targetKg: 24,
        stepKg: 1,
        weeksPerStep: 4,
        loadSince: "2026-12-01",
        createdAt: "2026-12-01T00:00:00.000Z",
      })
      .run();
    action("s", ease(2));
    const id = startWorkout({ eventId: null, presetId: PRESET });
    const started = db
      .select()
      .from(workoutExercisesTable)
      .where(eq(workoutExercisesTable.workoutId, id))
      .all();
    const of = (exerciseId: string) => started.find(r => r.exerciseId === exerciseId)!;
    expect(parseWeGuardrail(of("squat").guardrail)).toMatchObject({ easeStep: 2, loadPct: 0.8 });
    expect(of("lunge").guardrail).toBeNull();
    const rows = [
      {
        warmup: false,
        segments: [{ kind: "full", side: "both", reps: 8, seconds: null, loadKg: 20, bands: [] }],
      },
    ] as Parameters<typeof guardrailRows>[0];
    expect(guardrailRows(rows, parseWeGuardrail(of("lunge").guardrail), 2.5, new Map())).toBe(rows);
    expect(act("s")).toMatchObject({ appliedWorkoutId: id, fix: ease(3) });
  });

  it("stays queued when every exercise it names has a tendon plan", () => {
    for (const exerciseId of ["squat", "lunge"])
      db.insert(loadPlanTable)
        .values({
          id: `plan-${exerciseId}`,
          exerciseId,
          loadKg: 20,
          targetKg: 24,
          stepKg: 1,
          weeksPerStep: 4,
          loadSince: "2026-12-01",
          createdAt: "2026-12-01T00:00:00.000Z",
        })
        .run();
    action("s", ease(1));
    apply();
    expect(row("we1")).toMatchObject({ exerciseId: "squat", guardrail: null });
    expect(row("we2").guardrail).toBeNull();
    expect(act("s")).toMatchObject({ appliedWorkoutId: null, fix: ease(1) });
  });

  it("keeps the exercise at 80% on step 2", () => {
    eased();
    apply();
    expect(row("we1").exerciseId).toBe("squat");
    expect(guard("we1")).toMatchObject({ easeStep: 2, loadPct: 0.8 });
    expect(act("s").fix).toEqual(ease(3));
  });

  it("moves one step back after pain on the spot since the last eased workout", () => {
    eased();
    pain("p1", "2026-12-05", 2, { workoutId: "w-prev" });
    apply();
    expect(row("we1").exerciseId).toBe("split");
    expect(act("s").fix).toEqual(ease(2));
  });

  it("ends the climb on a 6 or more, leaving the workout as planned", () => {
    eased();
    pain("p1", "2026-12-06", 6);
    apply();
    expect(guard("we1")).toBeNull();
    expect(act("s")).toMatchObject({ appliedWorkoutId: "w-prev", fix: ease(3) });
  });

  it("swaps the original back on Undo of an exercise", () => {
    action("s", ease(1));
    apply();
    undoGuardrailOnExercise("we1");
    expect(row("we1")).toMatchObject({ exerciseId: "squat", plannedSets: 3 });
    expect(guard("we1")?.undone).toBe(true);
  });

  it("undoes only this workout's step on Undo of the workout", () => {
    eased();
    apply();
    undoGuardrailOnWorkout(W, "s");
    expect(guard("we1")?.undone).toBe(true);
    expect(guard("we2")?.undone).toBe(true);
    expect(act("s")).toMatchObject({ undoneAt: null, appliedWorkoutId: "w-prev", fix: ease(2) });
  });
});

describe("an ease back in's required spot warm-up", () => {
  const knee = { kind: "joint" as const, part: "knee", side: null };
  const [toWall, kicks, swings] = spotWarmupFor(knee)!.drills.map(d => d.exerciseId);
  const ease = (step: number): Fix => ({
    kind: "easeSpot",
    exerciseIds: ["squat", "lunge"],
    spot: knee,
    step,
  });
  const warmups = () =>
    db
      .select()
      .from(workoutExercisesTable)
      .where(eq(workoutExercisesTable.section, "warmup"))
      .all()
      .sort((a, b) => a.position - b.position);
  const drillRow = (exerciseId: string) => warmups().find(r => r.exerciseId === exerciseId)!;
  const set = (id: string, workoutExerciseId: string, skipped = false) =>
    db
      .insert(workoutSetsTable)
      .values({ id, workoutExerciseId, position: 0, skipped, completedAt: "2026-12-08T10:05" })
      .run();

  beforeEach(() => {
    for (const id of [toWall, kicks, swings]) exercise(id, "mobility");
  });

  it("puts the spot's drills first in Warm-up, added by the fix", () => {
    action("s", ease(1));
    apply();
    expect(warmups().map(r => r.exerciseId)).toEqual([toWall, kicks, swings, "warm"]);
    const g = parseWeGuardrail(drillRow(kicks).guardrail);
    expect(g).toMatchObject({ actionIds: ["s"], drill: true, added: true, addedBy: "s" });
    expect(drillRow(kicks)).toMatchObject({ status: "added", plannedSets: 1, timed: true });
  });

  it("makes a drill already in Warm-up a required one instead of adding it twice", () => {
    we("we9", toWall, 1, { section: "warmup", status: "added" });
    action("s", ease(1));
    apply();
    expect(warmups().filter(r => r.exerciseId === toWall)).toHaveLength(1);
    expect(guard("we9")).toMatchObject({ actionIds: ["s"], drill: true, added: false });
    expect(warmups().map(r => r.exerciseId)).toEqual([kicks, swings, "warm", toWall]);
  });

  it("adds only the drills the library has", () => {
    db.delete(exercisesTable).where(eq(exercisesTable.id, swings)).run();
    action("s", ease(1));
    apply();
    expect(warmups().map(r => r.exerciseId)).toEqual([toWall, kicks, "warm"]);
  });

  it("adds nothing once the climb is over", () => {
    action("s", ease(3));
    apply();
    expect(warmups().map(r => r.exerciseId)).toEqual(["warm"]);
  });

  it("takes out its added drills on Undo of the workout, keeping done ones and the user's", () => {
    we("we9", toWall, 1, { section: "warmup", status: "added" });
    action("s", ease(1));
    apply();
    set("x1", drillRow(kicks).id);
    undoGuardrailOnWorkout(W, "s");
    expect(warmups().map(r => r.exerciseId)).toEqual([kicks, "warm", toWall]);
    expect(guard(drillRow(kicks).id)?.undone).toBe(true);
    expect(guard("we9")?.undone).toBe(true);
    expect(guard("we1")?.undone).toBe(true);
  });

  describe("after a long pause", () => {
    const locked = () =>
      db.transaction(tx => [...spotLocks(lockRowsTx(tx, W), actionsSync(tx)).keys()].sort());
    const doDrills = () =>
      [toWall, kicks, swings].forEach((id, i) => set(`d${i}`, drillRow(id).id));

    it("adds the drills again as required re-warm rows, locking the eased exercises", () => {
      action("s", ease(1));
      apply();
      doDrills();
      set("q1", "we1");
      expect(locked()).toEqual([]);
      expect(rewarmSpotDrills(W)).toEqual(["knee"]);
      const again = warmups().filter(r => r.rewarm);
      expect(again.map(r => r.exerciseId)).toEqual([toWall, kicks, swings]);
      expect(parseWeGuardrail(again[0].guardrail)).toMatchObject({
        actionIds: ["s"],
        drill: true,
        added: true,
      });
      expect(locked()).toEqual(["we1", "we2"]);
      skipSpotWarmup(W, "s");
      expect(locked()).toEqual([]);
    });

    it("adds nothing when the eased exercises are all done", () => {
      action("s", ease(1));
      apply();
      doDrills();
      for (let i = 0; i < 3; i++) set(`q${i}`, "we1");
      for (let i = 0; i < 4; i++) set(`l${i}`, "we2");
      expect(rewarmSpotDrills(W)).toEqual([]);
      expect(warmups().filter(r => r.rewarm)).toHaveLength(0);
    });

    it("doesn't count ramp-up sets as done", () => {
      action("s", ease(1));
      apply();
      doDrills();
      for (let i = 0; i < 4; i++) set(`l${i}`, "we2");
      for (let i = 0; i < 3; i++)
        db.insert(workoutSetsTable)
          .values({
            id: `r${i}`,
            workoutExerciseId: "we1",
            position: i,
            warmup: true,
            completedAt: "2026-12-08T10:01",
          })
          .run();
      expect(rewarmSpotDrills(W)).toEqual(["knee"]);
    });
  });

  it("skips the drills left on Skip warm-up and opens the eased exercises", () => {
    action("s", ease(1));
    apply();
    set("x1", drillRow(toWall).id);
    const half = drillRow(kicks).id;
    db.update(workoutExercisesTable)
      .set({ plannedSets: 2 })
      .where(eq(workoutExercisesTable.id, half))
      .run();
    set("x2", half);
    skipSpotWarmup(W, "s");
    expect(drillRow(toWall).status).toBe("added");
    expect(drillRow(swings).status).toBe("skipped");
    expect(guard(drillRow(swings).id)).toMatchObject({ skipped: true, statusBefore: "added" });
    const halfSets = db
      .select()
      .from(workoutSetsTable)
      .where(eq(workoutSetsTable.workoutExerciseId, half))
      .all();
    expect(halfSets.map(s => s.skipped).sort()).toEqual([false, true]);
    expect(guard("we1")?.drillsSkipped).toBe(true);
    expect(guard("we2")?.drillsSkipped).toBe(true);
  });

  it("gives a skipped drill of the user's back on Undo of the workout", () => {
    we("we9", toWall, 1, { section: "warmup", status: "added" });
    action("s", ease(1));
    apply();
    skipSpotWarmup(W, "s");
    expect(row("we9").status).toBe("skipped");
    undoGuardrailOnWorkout(W, "s");
    expect(row("we9").status).toBe("added");
    expect(guard("we9")).toMatchObject({ undone: true, skipped: false });
  });
});

describe("loadGuardrailPain", () => {
  it("returns log spots with their cause, gone ones marked gone", () => {
    db.insert(bodyLogTable)
      .values([
        { id: "l1", date: "2025-12-01", kind: "pain", cause: "lifting", status: "ongoing" },
        { id: "l2", date: "2025-12-02", kind: "pain", cause: "chores", status: "gone" },
      ])
      .run();
    const spot = { kind: "joint", part: "elbow", side: "left", score: 6 };
    db.insert(painTable)
      .values([
        { id: "p1", date: "2025-12-01", logId: "l1", ...spot },
        { id: "p2", date: "2025-12-02", logId: "l2", ...spot },
        { id: "p3", date: "2025-12-03", workoutId: "w", ...spot },
      ])
      .run();
    return loadGuardrailPain().then(rows => {
      expect(rows.map(r => [r.date, r.ongoing, r.cause, r.gone]).sort()).toEqual([
        ["2025-12-01", true, "lifting", undefined],
        ["2025-12-02", false, "chores", true],
        ["2025-12-03", false, null, undefined],
      ]);
    });
  });
});
