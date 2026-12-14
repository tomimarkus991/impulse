import { describe, expect, it, jest } from "@jest/globals";
import { eq } from "drizzle-orm";
import { db } from "../../../app/_layout";
import { saveWeighIn } from "../measurements";
import { presetsTable, workoutsTable } from "../schema";
import { startWorkout } from "../workoutSession";

// The app's database, swapped for an in-memory one with every migration run
jest.mock("../../../app/_layout", () => ({ db: require("../testing/memoryDb").memoryDb() }));
jest.mock("../../sync/upload", () => ({ markDataChanged: () => {} }));
jest.mock("expo-crypto", () => ({ randomUUID: () => require("crypto").randomUUID() }));

const kgOf = (id: string) =>
  db.select().from(workoutsTable).where(eq(workoutsTable.id, id)).get()?.bodyweightKg;

describe("a new workout's bodyweight", () => {
  it("starts at the latest weigh-in, else the last finished workout's", () => {
    db.insert(presetsTable).values({ id: 7, title: "Push", color: "#fff" }).run();
    db.insert(workoutsTable)
      .values({
        id: "w-old",
        status: "finished",
        startedAt: "2026-12-01T10:00:00Z",
        presetId: 7,
        bodyweightKg: 80,
      })
      .run();
    expect(kgOf(startWorkout({ eventId: null, presetId: 7 }))).toBe(80);

    saveWeighIn(78.2, new Date("2026-12-14T07:00:00.000Z"));
    expect(kgOf(startWorkout({ eventId: null, presetId: 7 }))).toBe(78.2);
  });
});
