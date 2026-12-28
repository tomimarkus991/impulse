import { describe, expect, it, jest } from "@jest/globals";
import { eq } from "drizzle-orm";
import { db } from "../../../app/_layout";
import { setSetReserve } from "../workoutSession";
import { workoutSetsTable } from "../schema";

// The app's database, swapped for an in-memory one with every migration run
jest.mock("../../../app/_layout", () => ({ db: require("../testing/memoryDb").memoryDb() }));
jest.mock("../../sync/upload", () => ({ markDataChanged: () => {} }));
jest.mock("expo-crypto", () => ({ randomUUID: () => require("crypto").randomUUID() }));

const reserveOf = (id: string) =>
  db.select().from(workoutSetsTable).where(eq(workoutSetsTable.id, id)).get()?.reserve;

describe("setSetReserve", () => {
  it("starts unanswered, stores an answer, and clears it with null", () => {
    db.insert(workoutSetsTable)
      .values({
        id: "s1",
        workoutExerciseId: "we1",
        position: 0,
        completedAt: "2026-12-28T10:00:00.000Z",
      })
      .run();
    expect(reserveOf("s1")).toBeNull();
    setSetReserve("s1", 2);
    expect(reserveOf("s1")).toBe(2);
    setSetReserve("s1", null);
    expect(reserveOf("s1")).toBeNull();
  });
});
