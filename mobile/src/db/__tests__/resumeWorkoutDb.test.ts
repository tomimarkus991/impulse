import { describe, expect, it, jest } from "@jest/globals";
import { eq } from "drizzle-orm";
import { db } from "../../../app/_layout";
import { resumeWorkout } from "../workoutSession";
import { workoutsTable } from "../schema";

// The app's database, swapped for an in-memory one with every migration run
jest.mock("../../../app/_layout", () => ({ db: require("../testing/memoryDb").memoryDb() }));
jest.mock("../../sync/upload", () => ({ markDataChanged: () => {} }));

describe("resumeWorkout", () => {
  it("closes a pause once, also when called twice with the same paused workout", async () => {
    const pausedAt = new Date(Date.now() - 3 * 3600_000).toISOString();
    db.insert(workoutsTable)
      .values({ id: "w", status: "active", startedAt: "2026-12-14T06:00:00.000Z", pausedAt })
      .run();
    const stale = db.select().from(workoutsTable).where(eq(workoutsTable.id, "w")).get()!;

    const first = await resumeWorkout(stale);
    const second = await resumeWorkout(stale);

    expect(first).toBeGreaterThanOrEqual(3 * 3600_000);
    expect(second).toBeNull();
    const row = db.select().from(workoutsTable).where(eq(workoutsTable.id, "w")).get()!;
    expect(row.pausedAt).toBeNull();
    expect(JSON.parse(row.pauses!)).toHaveLength(1);
  });
});
