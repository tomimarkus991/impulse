import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { eq } from "drizzle-orm";
import { db } from "../../../app/_layout";
import { applyGuardrailFixes, loadGuardrailPain } from "../guardrails";
import { undoGuardrailOnExercise, undoGuardrailOnWorkout } from "../guardrailUndo";
import { deleteWorkout } from "../workouts";
import {
  bodyLogTable,
  exercisesTable,
  guardrailActionTable,
  painTable,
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
