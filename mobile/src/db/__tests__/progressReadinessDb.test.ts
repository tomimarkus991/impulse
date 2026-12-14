import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { db } from "../../../app/_layout";
import { loadProgressSets } from "../progressHistory";
import {
  exercisesTable,
  workoutExercisesTable,
  workoutSetSegmentsTable,
  workoutSetsTable,
  workoutsTable,
} from "../schema";

// The app's database, swapped for an in-memory one with every migration run
jest.mock("../../../app/_layout", () => ({ db: require("../testing/memoryDb").memoryDb() }));
jest.mock("../../sync/upload", () => ({ markDataChanged: () => {} }));
jest.mock("expo-crypto", () => ({ randomUUID: () => require("crypto").randomUUID() }));

const finished = (readiness: number | null, resumeReadiness: number | null) => {
  db.insert(workoutsTable)
    .values({
      id: "w1",
      status: "finished",
      startedAt: "2026-12-14T08:00:00.000Z",
      finishedAt: "2026-12-14T18:00:00.000Z",
      readiness,
      resumeReadiness,
    })
    .run();
  db.insert(workoutExercisesTable)
    .values({ id: "we1", workoutId: "w1", exerciseId: "squat", position: 0, status: "planned" })
    .run();
  db.insert(workoutSetsTable)
    .values({
      id: "s1",
      workoutExerciseId: "we1",
      position: 0,
      completedAt: "2026-12-14T08:10:00.000Z",
    })
    .run();
  db.insert(workoutSetSegmentsTable)
    .values({ id: "g1", workoutSetId: "s1", position: 0, kind: "work", reps: 5 })
    .run();
};

const readiness = async () => (await loadProgressSets())[0].readiness;

describe("loadProgressSets readiness", () => {
  beforeEach(() => {
    for (const t of [
      workoutSetSegmentsTable,
      workoutSetsTable,
      workoutExercisesTable,
      workoutsTable,
    ])
      db.delete(t).run();
    db.delete(exercisesTable).run();
    db.insert(exercisesTable)
      .values({ id: "squat", name: "Squat", kind: "reps", pattern: "legs" })
      .run();
  });

  it("is the lower of the start and the welcome-back answers", async () => {
    finished(4, 2);
    expect(await readiness()).toBe(2);
  });

  it("is the start answer alone", async () => {
    finished(4, null);
    expect(await readiness()).toBe(4);
  });

  it("is the welcome-back answer alone", async () => {
    finished(null, 2);
    expect(await readiness()).toBe(2);
  });

  it("is null with neither", async () => {
    finished(null, null);
    expect(await readiness()).toBeNull();
  });
});
