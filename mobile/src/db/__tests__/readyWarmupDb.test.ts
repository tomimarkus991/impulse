import { describe, expect, it, jest } from "@jest/globals";
import { asc, eq } from "drizzle-orm";
import { db } from "../../../app/_layout";
import {
  addRoutineWarmup,
  addSessionWarmup,
  applyTemplateChanges,
  loadSession,
} from "../workoutSession";
import {
  exercisesTable,
  presetsTable,
  templateItemsTable,
  workoutExercisesTable,
  workoutsTable,
} from "../schema";
import { addedWarmup, readyWarmup } from "../../workout/readyWarmups";
import { drillSeconds } from "../../workout/timedRows";

// The app's database, swapped for an in-memory one with every migration run
jest.mock("../../../app/_layout", () => ({ db: require("../testing/memoryDb").memoryDb() }));
jest.mock("../../sync/upload", () => ({ markDataChanged: () => {} }));
jest.mock("expo-crypto", () => ({ randomUUID: () => require("crypto").randomUUID() }));

const PRESET = 41;
const W = "w-legs";
const legs = readyWarmup("legs");

describe("a ready warm-up added to today's workout", () => {
  it("goes to the start of Warm-up, then into the routine from the finish page's line", async () => {
    for (const id of ["fysio", "pistol", ...legs.drills.map(d => d.exerciseId)])
      db.insert(exercisesTable).values({ id, name: id, kind: "reps", pattern: "legs" }).run();
    db.insert(presetsTable).values({ id: PRESET, title: "Legs", color: "#30D158" }).run();
    db.insert(templateItemsTable)
      .values([
        {
          id: "t-warm",
          presetId: PRESET,
          exerciseId: "fysio",
          position: 0,
          section: "warmup",
          sets: 1,
        },
        {
          id: "t-main",
          presetId: PRESET,
          exerciseId: "pistol",
          position: 0,
          section: "main",
          sets: 3,
        },
      ])
      .run();
    db.insert(workoutsTable)
      .values({ id: W, status: "active", startedAt: "2026-12-09T08:00:00.000Z", presetId: PRESET })
      .run();
    db.insert(workoutExercisesTable)
      .values([
        {
          id: "we-warm",
          workoutId: W,
          exerciseId: "fysio",
          position: 0,
          section: "warmup",
          plannedSets: 1,
          status: "planned",
        },
        {
          id: "we-main",
          workoutId: W,
          exerciseId: "pistol",
          position: 0,
          section: "main",
          plannedSets: 3,
          status: "planned",
        },
      ])
      .run();

    const drills = legs.drills.map(d => ({
      exerciseId: d.exerciseId,
      target: drillSeconds(d.target, "reps"),
    }));
    const ids = addSessionWarmup(W, drills);
    const added = db
      .select()
      .from(workoutExercisesTable)
      .where(eq(workoutExercisesTable.workoutId, W))
      .orderBy(asc(workoutExercisesTable.position))
      .all()
      .filter(r => r.section === "warmup");
    expect(
      added.map(r => [
        r.exerciseId,
        r.section,
        r.position,
        r.plannedSets,
        r.targetMin,
        r.restSec,
        r.status,
        r.timed,
      ])
    ).toEqual([
      ...drills.map((d, i) => [d.exerciseId, "warmup", i, 1, d.target, null, "added", true]),
      ["fysio", "warmup", legs.drills.length, 1, null, null, "planned", false],
    ]);
    expect(ids).toHaveLength(legs.drills.length);

    const detail = (await loadSession(W))!;
    const warm = addedWarmup(
      detail.exercises
        .filter(e => e.status === "added")
        .map(e => ({ workoutExerciseId: e.id, exerciseId: e.exerciseId, section: e.section })),
      ["fysio", "pistol"]
    );
    expect(warm?.key).toBe("legs");

    applyTemplateChanges(detail, [{ type: "warmup", ...warm!, checked: true }]);
    const template = db
      .select()
      .from(templateItemsTable)
      .where(eq(templateItemsTable.presetId, PRESET))
      .all()
      .filter(t => t.section === "warmup")
      .sort((a, b) => a.position - b.position);
    expect(
      template.map(t => [
        t.exerciseId,
        t.position,
        t.sets,
        t.targetMin,
        t.targetMax,
        t.restSec,
        t.timed,
      ])
    ).toEqual([
      ...drills.map((d, i) => [d.exerciseId, i, 1, d.target, d.target, null, true]),
      ["fysio", legs.drills.length, 1, null, null, null, false],
    ]);
  });

  it("a timed Warm-up row added to the routine from the finish page stays timed, in Warm-up", async () => {
    db.update(workoutExercisesTable)
      .set({ timed: true, targetMin: 60, targetMax: 60 })
      .where(eq(workoutExercisesTable.id, "we-warm"))
      .run();
    const detail = (await loadSession(W))!;
    const before = db
      .select()
      .from(templateItemsTable)
      .where(eq(templateItemsTable.presetId, PRESET))
      .all();
    const warmBefore = before.filter(t => t.section === "warmup");
    applyTemplateChanges(detail, [
      { type: "add", workoutExerciseId: "we-warm", exerciseId: "fysio", sets: 1, checked: true },
    ]);
    const after = db
      .select()
      .from(templateItemsTable)
      .where(eq(templateItemsTable.presetId, PRESET))
      .all();
    expect(after).toHaveLength(before.length + 1);
    const added = after.find(t => !before.some(b => b.id === t.id))!;
    expect([added.section, added.timed, added.targetMin, added.targetMax]).toEqual([
      "warmup",
      true,
      60,
      60,
    ]);
    // Last in Warm-up, after the rows already there
    expect(added.position).toBe(Math.max(...warmBefore.map(w => w.position)) + 1);
  });
});

describe("addSessionWarmup", () => {
  it("never adds an exercise the workout has already, in any section, nor one twice", async () => {
    const before = db
      .select()
      .from(workoutExercisesTable)
      .where(eq(workoutExercisesTable.workoutId, W))
      .all();
    const ids = addSessionWarmup(W, [
      { exerciseId: "pistol", target: 30 },
      { exerciseId: "fysio", target: 30 },
      { exerciseId: "lunge", target: 30 },
      { exerciseId: "lunge", target: 30 },
    ]);
    const added = db
      .select()
      .from(workoutExercisesTable)
      .where(eq(workoutExercisesTable.workoutId, W))
      .all()
      .filter(r => !before.some(b => b.id === r.id));
    expect(ids).toHaveLength(1);
    expect(added.map(r => [r.exerciseId, r.section, r.position])).toEqual([["lunge", "warmup", 0]]);
  });
});

describe("addRoutineWarmup", () => {
  it("puts drills first in the routine's Warm-up, never one the routine has already", () => {
    const before = db
      .select()
      .from(templateItemsTable)
      .where(eq(templateItemsTable.presetId, PRESET))
      .all();
    const ids = addRoutineWarmup(PRESET, [
      { exerciseId: "fysio", target: 30 },
      { exerciseId: "hips", target: 40 },
      { exerciseId: "hips", target: 40 },
    ]);
    expect(ids).toHaveLength(1);
    const warm = db
      .select()
      .from(templateItemsTable)
      .where(eq(templateItemsTable.presetId, PRESET))
      .all()
      .filter(t => t.section === "warmup")
      .sort((a, b) => a.position - b.position);
    expect(warm[0]).toMatchObject({ exerciseId: "hips", sets: 1, targetMin: 40, timed: true });
    // The routine's own warm-up rows come after it, in their order
    const own = before.filter(t => t.section === "warmup").sort((a, b) => a.position - b.position);
    expect(warm.slice(1).map(t => t.id)).toEqual(own.map(t => t.id));
  });
});
