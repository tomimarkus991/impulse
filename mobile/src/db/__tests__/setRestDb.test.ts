import { describe, expect, it, jest } from "@jest/globals";
import { eq } from "drizzle-orm";
import { db } from "../../../app/_layout";
import { setSetRest } from "../workoutSession";
import { workoutSetsTable } from "../schema";

// The app's database, swapped for an in-memory one with every migration run
jest.mock("../../../app/_layout", () => ({ db: require("../testing/memoryDb").memoryDb() }));
jest.mock("../../sync/upload", () => ({ markDataChanged: () => {} }));
jest.mock("expo-crypto", () => ({ randomUUID: () => require("crypto").randomUUID() }));

const restOf = (id: string) =>
  db.select().from(workoutSetsTable).where(eq(workoutSetsTable.id, id)).get()?.restSec;

describe("setSetRest", () => {
  it("changes a logged set's rest, and removes it with null", () => {
    db.insert(workoutSetsTable)
      .values({
        id: "s1",
        workoutExerciseId: "we1",
        position: 0,
        completedAt: "2026-12-18T10:00:00.000Z",
        restSec: 60,
      })
      .run();
    setSetRest("s1", 270);
    expect(restOf("s1")).toBe(270);
    setSetRest("s1", null);
    expect(restOf("s1")).toBeNull();
  });
});
