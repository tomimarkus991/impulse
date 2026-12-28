import { describe, expect, it, jest } from "@jest/globals";
import { db } from "../../../app/_layout";
import { eventsTable, exercisesTable, presetsTable, templateItemsTable } from "../schema";
import { loadGoalDraftData } from "../goalDraftData";

// The app's database, swapped for an in-memory one with every migration run
jest.mock("../../../app/_layout", () => ({ db: require("../testing/memoryDb").memoryDb() }));

const weekStart = new Date("2027-01-04T00:00:00Z");

const event = (presetId: number | null, start: string, end: string, over = {}) =>
  db
    .insert(eventsTable)
    .values({ title: "x", color: "#0f0", presetId, start, end, locked: false, ...over })
    .run();

describe("loadGoalDraftData", () => {
  it("sums each routine's working sets per pattern and finds its latest earlier event", async () => {
    db.insert(exercisesTable)
      .values([
        { id: "gd-pull", name: "GD pull-up", kind: "reps", pattern: "vertical_pull" },
        { id: "gd-chin", name: "GD chin-up", kind: "reps", pattern: "vertical_pull" },
        { id: "gd-hang", name: "GD hang", kind: "time", pattern: "straight_arm" },
      ])
      .run();
    db.insert(presetsTable).values({ id: 40, title: "Pull", color: "#00f" }).run();
    db.insert(templateItemsTable)
      .values([
        { id: "gd1", presetId: 40, exerciseId: "gd-pull", position: 0, sets: 4 },
        { id: "gd2", presetId: 40, exerciseId: "gd-chin", position: 1, sets: 3, section: "accessory" },
        { id: "gd3", presetId: 40, exerciseId: "gd-hang", position: 2, sets: 2, section: "warmup" },
      ])
      .run();
    // Newest inserted first, so only the sort picks it
    event(40, "2026-12-30T05:30:00.000Z", "2026-12-30T07:00:00.000Z");
    event(40, "2026-12-20T16:00:00.000Z", "2026-12-20T17:00:00.000Z");
    // A trip, a busy day and an event from the week itself don't count
    event(40, "2027-01-01T10:00:00.000Z", "2027-01-01T11:00:00.000Z", { trip: true });
    event(40, "2027-01-02T10:00:00.000Z", "2027-01-02T11:00:00.000Z", { busy: true });
    event(40, "2027-01-05T16:00:00.000Z", "2027-01-05T17:00:00.000Z");

    const { presetSets, lastEvents } = await loadGoalDraftData(weekStart);
    expect(presetSets.get(40)).toEqual(new Map([["vertical_pull", 7]]));
    expect(lastEvents.get(40)).toEqual({
      start: "2026-12-30T05:30:00.000Z",
      end: "2026-12-30T07:00:00.000Z",
    });
  });
});
