import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { eq } from "drizzle-orm";
import { db } from "../../../app/_layout";
import { loadSession } from "../workoutSession";
import {
  exercisesTable,
  presetsTable,
  templateItemsTable,
  workoutExercisesTable,
  workoutSetSegmentsTable,
  workoutSetsTable,
  workoutsTable,
} from "../schema";

// The app's database, swapped for an in-memory one with every migration run
jest.mock("../../../app/_layout", () => ({ db: require("../testing/memoryDb").memoryDb() }));
jest.mock("../../sync/upload", () => ({ markDataChanged: () => {} }));
jest.mock("expo-crypto", () => ({ randomUUID: () => require("crypto").randomUUID() }));

const seed = () => {
  db.insert(exercisesTable)
    .values([
      { id: "fysio", name: "Füsio", kind: "reps", pattern: "legs" },
      { id: "plank", name: "Side plank", kind: "time", pattern: "core", perSide: true },
      { id: "bike", name: "Bike", kind: "duration", pattern: "cardio" },
      { id: "squat", name: "Squat", kind: "reps", pattern: "legs" },
    ])
    .run();
  db.insert(presetsTable).values({ id: 41, title: "Legs", color: "#30D158" }).run();
  db.insert(templateItemsTable)
    .values([
      { id: "t-fysio", presetId: 41, exerciseId: "fysio", position: 0, section: "warmup", sets: 3, targetMin: 20, targetMax: 20 },
      { id: "t-plank", presetId: 41, exerciseId: "plank", position: 1, section: "warmup", sets: 1, targetMin: 30, targetMax: 30 },
      { id: "t-bike", presetId: 41, exerciseId: "bike", position: 2, section: "warmup", sets: 1, targetMin: 5, targetMax: 5 },
      { id: "t-squat", presetId: 41, exerciseId: "squat", position: 0, section: "main", sets: 3, targetMin: 8, targetMax: 12 },
    ])
    .run();
  db.insert(workoutsTable)
    .values({ id: "w", status: "active", startedAt: "2026-12-09T08:00:00.000Z", presetId: 41 })
    .run();
  db.insert(workoutExercisesTable)
    .values([
      { id: "we-fysio", workoutId: "w", exerciseId: "fysio", position: 0, section: "warmup", plannedSets: 3, targetMin: 20, targetMax: 20, status: "planned" },
      { id: "we-plank", workoutId: "w", exerciseId: "plank", position: 1, section: "warmup", plannedSets: 1, targetMin: 30, targetMax: 30, status: "planned" },
      { id: "we-squat", workoutId: "w", exerciseId: "squat", position: 0, section: "main", plannedSets: 3, targetMin: 8, targetMax: 12, status: "planned" },
    ])
    .run();
};

beforeEach(() => {
  for (const t of [
    workoutSetSegmentsTable,
    workoutSetsTable,
    workoutExercisesTable,
    workoutsTable,
    templateItemsTable,
    presetsTable,
    exercisesTable,
  ])
    db.delete(t).run();
});

describe("a timed row in the session", () => {
  it("reads as a time exercise", async () => {
    seed();
    db.update(workoutExercisesTable).set({ timed: true }).where(eq(workoutExercisesTable.id, "we-fysio")).run();
    const detail = await loadSession("w");
    const kinds = Object.fromEntries(detail!.exercises.map(e => [e.id, e.exercise.kind]));
    expect(kinds).toEqual({ "we-fysio": "time", "we-plank": "time", "we-squat": "reps" });
  });
});
