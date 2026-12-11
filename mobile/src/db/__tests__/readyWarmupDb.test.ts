import { describe, expect, it, jest } from "@jest/globals";
import { asc, eq } from "drizzle-orm";
import { db } from "../../../app/_layout";
import { addSessionWarmup, applyTemplateChanges, loadSession } from "../workoutSession";
import {
  exercisesTable,
  presetsTable,
  templateItemsTable,
  workoutExercisesTable,
  workoutsTable,
} from "../schema";
import { addedWarmup, readyWarmup } from "../../workout/readyWarmups";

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

    const ids = addSessionWarmup(W, legs.drills);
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
      ])
    ).toEqual([
      ...legs.drills.map((d, i) => [d.exerciseId, "warmup", i, 1, d.target, null, "added"]),
      ["fysio", "warmup", legs.drills.length, 1, null, null, "planned"],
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
      template.map(t => [t.exerciseId, t.position, t.sets, t.targetMin, t.targetMax, t.restSec])
    ).toEqual([
      ...legs.drills.map((d, i) => [d.exerciseId, i, 1, d.target, d.target, null]),
      ["fysio", legs.drills.length, 1, null, null, null],
    ]);
  });
});
