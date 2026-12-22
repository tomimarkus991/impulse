import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { db } from "../../../app/_layout";
import { saveResult, type ResultInput } from "../logResult";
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

const result = (p: Partial<ResultInput> = {}): ResultInput => ({
  exerciseId: "ex1",
  perSide: false,
  kind: "reps",
  loadStyle: "bodyweight",
  date: new Date("2026-12-20T12:00:00.000Z"),
  value: 8,
  loadKg: null,
  bands: [],
  note: null,
  ...p,
});

beforeEach(() => {
  for (const t of [
    workoutSetSegmentsTable,
    workoutSetsTable,
    workoutExercisesTable,
    workoutsTable,
    exercisesTable,
  ])
    db.delete(t).run();
  db.insert(exercisesTable)
    .values({ id: "ex1", name: "Belt bridge", kind: "reps", pattern: "core" })
    .run();
});

describe("saveResult", () => {
  it("saves the result's settings on its set", () => {
    saveResult(result({ settings: { notch: 8 } }));
    expect(db.select().from(workoutSetsTable).get()!.settings).toBe('{"notch":8}');
  });
  it("stores none as null", () => {
    saveResult(result({ settings: {} }));
    saveResult(result());
    expect(db.select().from(workoutSetsTable).all().map(s => s.settings)).toEqual([null, null]);
  });
});
