import { describe, expect, it, jest } from "@jest/globals";
import { addDays, addHours, startOfWeek } from "date-fns";
import { db } from "../../../app/_layout";
import { eventsTable, presetsTable, templateItemsTable, workoutsTable } from "../schema";
import { loadPlannedSessions } from "../plannedSessions";

// The app's database, swapped for an in-memory one with every migration run
jest.mock("../../../app/_layout", () => ({ db: require("../testing/memoryDb").memoryDb() }));

// Noon on a day of this week, Monday = 0
const day = (n: number) =>
  addHours(addDays(startOfWeek(new Date(), { weekStartsOn: 1 }), n), 12).toISOString();

const event = (presetId: number, title: string, start: string) =>
  db
    .insert(eventsTable)
    .values({ title, color: "#0f0", presetId, start, end: start, locked: false })
    .returning()
    .all()[0];

const workout = (id: string, eventId: number, presetId: number, status: string) =>
  db
    .insert(workoutsTable)
    .values({ id, eventId, presetId, status, startedAt: day(0) })
    .run();

describe("loadPlannedSessions", () => {
  it("marks a day set to Didn't train, Sick or Injured as skipped, and leaves out a trained one", async () => {
    db.insert(presetsTable).values({ id: 4, title: "Legs", color: "#0f0" }).run();
    db.insert(templateItemsTable)
      .values({ id: "t1", presetId: 4, exerciseId: "squat", position: 0, sets: 12 })
      .run();
    const trained = event(4, "Legs", day(0));
    const off = (["cancelled", "sick", "injured"] as const).map((status, i) => {
      const e = event(4, "Legs", day(i + 1));
      workout(`w-${status}`, e.id, 4, status);
      return e;
    });
    const open = event(4, "Legs", day(5));
    workout("w-done", trained.id, 4, "finished");

    const rows = [{ exerciseId: "squat", sets: 12 }];
    expect(await loadPlannedSessions()).toEqual([
      ...off.map(e => ({
        kind: "event",
        start: e.start,
        presetId: 4,
        title: "Legs",
        skipped: true,
        rows,
      })),
      { kind: "event", start: open.start, presetId: 4, title: "Legs", rows },
    ]);
  });

  it("leaves out a day made up later the same week", async () => {
    db.insert(presetsTable).values({ id: 5, title: "Pull", color: "#00f" }).run();
    const missed = event(5, "Pull", day(0));
    const madeUp = event(5, "Pull", day(1));
    workout("w-pull", madeUp.id, 5, "finished");

    const sessions = await loadPlannedSessions();
    expect(sessions.some(s => s.start === missed.start)).toBe(false);
  });

  it("counts a routine's accessory sets as half", async () => {
    db.insert(presetsTable).values({ id: 9, title: "Legs", color: "#0f0" }).run();
    db.insert(templateItemsTable)
      .values([
        { id: "acc-m", presetId: 9, exerciseId: "pistol", position: 0, sets: 2 },
        {
          id: "acc-a",
          presetId: 9,
          exerciseId: "shin",
          position: 1,
          sets: 3,
          section: "accessory",
        },
        { id: "acc-w", presetId: 9, exerciseId: "squat", position: 2, sets: 1, section: "warmup" },
      ])
      .run();
    event(9, "Legs", day(6));
    const legs = (await loadPlannedSessions()).find(s => s.presetId === 9)!;
    expect(legs.rows).toEqual([
      { exerciseId: "pistol", sets: 2 },
      { exerciseId: "shin", sets: 1.5 },
    ]);
  });
});
