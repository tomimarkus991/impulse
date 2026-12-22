import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { eq } from "drizzle-orm";
import { db } from "../../../app/_layout";
import { confirmSet, setSessionPlannedSettings, toDraft, updateSet } from "../workoutSession";
import {
  exercisesTable,
  workoutExercisesTable,
  workoutSetSegmentsTable,
  workoutSetsTable,
  workoutsTable,
} from "../schema";
import type { SetDraft } from "../../workout/types";

// The app's database, swapped for an in-memory one with every migration run
jest.mock("../../../app/_layout", () => ({ db: require("../testing/memoryDb").memoryDb() }));
jest.mock("../../sync/upload", () => ({ markDataChanged: () => {} }));
jest.mock("expo-crypto", () => ({ randomUUID: () => require("crypto").randomUUID() }));

const draft = (settings?: SetDraft["settings"]): SetDraft => ({
  warmup: false,
  segments: [{ kind: "full", side: "both", reps: 5, seconds: null, loadKg: null, bands: [] }],
  ...(settings ? { settings } : {}),
});
const setRow = (id: string) =>
  db.select().from(workoutSetsTable).where(eq(workoutSetsTable.id, id)).get()!;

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
    .values({
      id: "ex1",
      name: "Belt bridge",
      kind: "reps",
      pattern: "core",
      settings: JSON.stringify([
        { id: "notch", name: "Notch", type: "number", unit: "notch", step: 1, harder: "higher" },
      ]),
    })
    .run();
  db.insert(workoutsTable)
    .values({ id: "w1", status: "active", startedAt: "2026-12-09T08:00:00.000Z" })
    .run();
  db.insert(workoutExercisesTable)
    .values({
      id: "we1",
      workoutId: "w1",
      exerciseId: "ex1",
      position: 0,
      section: "main",
      plannedSets: 3,
      status: "planned",
    })
    .run();
});

describe("set settings", () => {
  it("drops a removed setting's value from a new set", () => {
    const id = confirmSet("we1", draft({ notch: 8, feet: "bench" }), "bodyweight", null);
    expect(setRow(id).settings).toBe('{"notch":8}');
  });

  it("saves a set's settings, changes them, and reads them back as a draft", () => {
    const id = confirmSet("we1", draft({ notch: 8 }), "bodyweight", null);
    expect(setRow(id).settings).toBe('{"notch":8}');
    updateSet(id, draft({ notch: 9 }), "bodyweight", null);
    expect(setRow(id).settings).toBe('{"notch":9}');
    expect(toDraft({ ...setRow(id), segments: [], pain: [], skipPain: null }).settings).toEqual({
      notch: 9,
    });
  });

  it("stores no settings as null, and an update without settings leaves them", () => {
    expect(setRow(confirmSet("we1", draft(), "bodyweight", null)).settings).toBeNull();
    const id = confirmSet("we1", draft({ notch: 8 }), "bodyweight", null);
    updateSet(id, draft(), "bodyweight", null);
    expect(setRow(id).settings).toBe('{"notch":8}');
  });

  it("writes the strip's values to the planned rows", () => {
    setSessionPlannedSettings("we1", 1, 3, { notch: 4 });
    const text = db
      .select()
      .from(workoutExercisesTable)
      .where(eq(workoutExercisesTable.id, "we1"))
      .get()!.plannedDrafts;
    expect(JSON.parse(text!)).toEqual([null, { settings: { notch: 4 } }, { settings: { notch: 4 } }]);
  });
});
