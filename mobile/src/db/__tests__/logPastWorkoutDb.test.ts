import { describe, expect, it, jest } from "@jest/globals";
import { eq } from "drizzle-orm";
import { db } from "../../../app/_layout";
import {
  eventsTable,
  exercisesTable,
  presetsTable,
  templateItemsTable,
  workoutExercisesTable,
  workoutSetSegmentsTable,
  workoutSetsTable,
  workoutsTable,
} from "../schema";
import { confirmSet, logPastWorkout, skipSet } from "../workoutSession";
import { deleteIfEmpty } from "../workouts";

// The app's database, swapped for an in-memory one with every migration run
jest.mock("../../../app/_layout", () => ({ db: require("../testing/memoryDb").memoryDb() }));
jest.mock("../../sync/upload", () => ({ markDataChanged: () => {} }));
jest.mock("expo-crypto", () => ({ randomUUID: () => require("crypto").randomUUID() }));

const setup = (items = [{ exerciseId: "ex1", section: "main" }]) => {
  for (const t of [
    workoutSetSegmentsTable,
    workoutSetsTable,
    workoutExercisesTable,
    workoutsTable,
    templateItemsTable,
  ])
    db.delete(t).run();
  db.delete(eventsTable).run();
  db.delete(exercisesTable).run();
  db.delete(presetsTable).run();
  db.insert(presetsTable).values({ id: 3, title: "Snowboarding", color: "#0af" }).run();
  db.insert(exercisesTable)
    .values([
      { id: "ex1", name: "Snowboarding", kind: "duration", pattern: "activity" },
      { id: "ex2", name: "Squat", kind: "reps", pattern: "squat" },
      { id: "ex3", name: "Running", kind: "distance", pattern: "activity" },
    ])
    .run();
  db.insert(templateItemsTable)
    .values(items.map((it, i) => ({ id: `t${i}`, presetId: 3, position: i, sets: 1, ...it })))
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
    const eventId = setup([{ exerciseId: "ex2", section: "main" }]);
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
    expect(rows.map(r => [r.exerciseId, r.plannedSets])).toEqual([["ex2", 1]]);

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
    const eventId = setup([{ exerciseId: "ex2", section: "main" }]);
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

  const setsOf = (id: string) =>
    db
      .select({
        exerciseId: workoutExercisesTable.exerciseId,
        seconds: workoutSetSegmentsTable.seconds,
        completedAt: workoutSetsTable.completedAt,
      })
      .from(workoutSetsTable)
      .innerJoin(
        workoutExercisesTable,
        eq(workoutExercisesTable.id, workoutSetsTable.workoutExerciseId)
      )
      .innerJoin(
        workoutSetSegmentsTable,
        eq(workoutSetSegmentsTable.workoutSetId, workoutSetsTable.id)
      )
      .where(eq(workoutExercisesTable.workoutId, id))
      .all();

  it("logs the picked length as the activity's time, so the day counts right away", () => {
    const eventId = setup();
    const id = logPastWorkout({
      eventId,
      presetId: 3,
      startedAt: new Date("2026-12-21T10:00:00.000Z"),
      finishedAt: new Date("2026-12-21T12:30:00.000Z"),
    });
    expect(setsOf(id)).toEqual([
      { exerciseId: "ex1", seconds: 9000, completedAt: "2026-12-21T12:30:00.000Z" },
    ]);
    expect(deleteIfEmpty(id)).toBe(false);
  });

  it("gives the time only to the first main activity; other rows are ticked by hand", () => {
    const eventId = setup([
      { exerciseId: "ex3", section: "warmup" },
      { exerciseId: "ex2", section: "main" },
      { exerciseId: "ex1", section: "main" },
      { exerciseId: "ex3", section: "main" },
    ]);
    const id = logPastWorkout({
      eventId,
      presetId: 3,
      startedAt: new Date("2026-12-21T10:00:00.000Z"),
      finishedAt: new Date("2026-12-21T11:00:00.000Z"),
    });
    expect(setsOf(id).map(s => [s.exerciseId, s.seconds])).toEqual([["ex1", 3600]]);
  });
});
