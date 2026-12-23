import { describe, expect, it, jest } from "@jest/globals";
import { eq } from "drizzle-orm";
import { db } from "../../../app/_layout";
import {
  eventsTable,
  exercisesTable,
  presetsTable,
  templateItemsTable,
  workoutExercisesTable,
  workoutSetsTable,
  workoutsTable,
} from "../schema";
import { confirmSet, logPastWorkout, skipSet } from "../workoutSession";
import { deleteIfEmpty } from "../workouts";

// The app's database, swapped for an in-memory one with every migration run
jest.mock("../../../app/_layout", () => ({ db: require("../testing/memoryDb").memoryDb() }));
jest.mock("../../sync/upload", () => ({ markDataChanged: () => {} }));
jest.mock("expo-crypto", () => ({ randomUUID: () => require("crypto").randomUUID() }));

const setup = () => {
  for (const t of [workoutSetsTable, workoutExercisesTable, workoutsTable, templateItemsTable])
    db.delete(t).run();
  db.delete(eventsTable).run();
  db.delete(exercisesTable).run();
  db.delete(presetsTable).run();
  db.insert(presetsTable).values({ id: 3, title: "Snowboarding", color: "#0af" }).run();
  db.insert(exercisesTable)
    .values({ id: "ex1", name: "Snowboarding", kind: "duration", pattern: "activity" })
    .run();
  db.insert(templateItemsTable)
    .values({ id: "t1", presetId: 3, exerciseId: "ex1", position: 0, sets: 1 })
    .run();
  const [event] = db
    .insert(eventsTable)
    .values({
      title: "Snowboarding",
      color: "#0af",
      presetId: 3,
      start: "2026-12-19T22:00:00.000Z",
      end: "2026-12-20T22:00:00.000Z",
      locked: false,
    })
    .returning()
    .all();
  return event.id;
};

describe("logPastWorkout", () => {
  it("saves a finished workout at the picked times, with the routine's rows planned", () => {
    const eventId = setup();
    const id = logPastWorkout({
      eventId,
      presetId: 3,
      startedAt: new Date("2026-12-20T10:00:00.000Z"),
      finishedAt: new Date("2026-12-20T13:00:00.000Z"),
    });

    const w = db.select().from(workoutsTable).where(eq(workoutsTable.id, id)).get()!;
    expect(w).toMatchObject({
      eventId,
      presetId: 3,
      status: "finished",
      source: "app",
      startedAt: "2026-12-20T10:00:00.000Z",
      finishedAt: "2026-12-20T13:00:00.000Z",
    });
    const rows = db
      .select()
      .from(workoutExercisesTable)
      .where(eq(workoutExercisesTable.workoutId, id))
      .all();
    expect(rows.map(r => [r.exerciseId, r.plannedSets])).toEqual([["ex1", 1]]);

    // A set filled in later counts on the workout's day, not today
    const setId = confirmSet(
      rows[0].id,
      {
        warmup: false,
        segments: [
          { kind: "full", side: "both", reps: null, seconds: 7200, loadKg: null, bands: [] },
        ],
      },
      "bodyweight",
      null
    );
    const skipped = skipSet(rows[0].id);
    for (const s of [setId, skipped])
      expect(
        db.select().from(workoutSetsTable).where(eq(workoutSetsTable.id, s)).get()!.completedAt
      ).toBe("2026-12-20T13:00:00.000Z");
  });

  it("is deleted on leaving when nothing was filled in, and kept once a set is", () => {
    const eventId = setup();
    const times = {
      eventId,
      presetId: 3,
      startedAt: new Date("2026-12-20T10:00:00.000Z"),
      finishedAt: new Date("2026-12-20T11:00:00.000Z"),
    };
    const empty = logPastWorkout(times);
    expect(deleteIfEmpty(empty)).toBe(true);
    expect(db.select().from(workoutsTable).all()).toEqual([]);
    expect(db.select().from(workoutExercisesTable).all()).toEqual([]);

    const kept = logPastWorkout(times);
    const [row] = db.select().from(workoutExercisesTable).all();
    skipSet(row.id);
    expect(deleteIfEmpty(kept)).toBe(false);
    expect(db.select().from(workoutsTable).all()).toHaveLength(1);
  });
});
