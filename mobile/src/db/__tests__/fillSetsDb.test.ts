import { describe, expect, it, jest } from "@jest/globals";
import { db } from "../../../app/_layout";
import { restoreSessionPlannedRows, setSessionPlannedRows } from "../workoutSession";
import { workoutExercisesTable } from "../schema";
import { parsePlannedDrafts } from "../../workout/plannedDrafts";
import type { SetDraft } from "../../workout/types";

// The app's database, swapped for an in-memory one with every migration run
jest.mock("../../../app/_layout", () => ({ db: require("../testing/memoryDb").memoryDb() }));
jest.mock("../../sync/upload", () => ({ markDataChanged: () => {} }));
jest.mock("expo-crypto", () => ({ randomUUID: () => require("crypto").randomUUID() }));

const set = (reps: number): SetDraft => ({
  warmup: false,
  segments: [{ kind: "full", side: "both", reps, seconds: null, loadKg: null, bands: [] }],
});

describe("Same for sets 2–4", () => {
  it("writes the rows onto what is stored, and Undo puts the text back", () => {
    const was = JSON.stringify([set(20)]);
    db.insert(workoutExercisesTable)
      .values({
        id: "we",
        workoutId: "w",
        exerciseId: "glide",
        position: 0,
        plannedSets: 4,
        status: "planned",
        plannedDrafts: was,
      })
      .run();
    const back = setSessionPlannedRows("we", [
      { index: 1, draft: set(20) },
      { index: 3, draft: set(20) },
    ]);
    expect(back).toBe(was);
    const stored = db.select().from(workoutExercisesTable).get()!.plannedDrafts;
    expect(parsePlannedDrafts(stored)).toEqual([set(20), set(20), null, set(20)]);

    restoreSessionPlannedRows("we", back);
    expect(db.select().from(workoutExercisesTable).get()!.plannedDrafts).toBe(was);
  });
});
