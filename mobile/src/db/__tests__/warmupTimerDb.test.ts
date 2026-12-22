import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { eq } from "drizzle-orm";
import { db } from "../../../app/_layout";
import { loadSession, skipSet } from "../workoutSession";
import { logTimedSet, makeSectionTimed, setTimedSeconds } from "../warmupTimer";
import { saveTemplateLayout } from "../templates";
import {
  exercisesTable,
  presetsTable,
  templateItemsTable,
  workoutExercisesTable,
  workoutSetSegmentsTable,
  workoutSetsTable,
  workoutsTable,
} from "../schema";

// The app's database, swapped for an in-memory one with every migration run
jest.mock("../../../app/_layout", () => ({ db: require("../testing/memoryDb").memoryDb() }));
jest.mock("../../sync/upload", () => ({ markDataChanged: () => {} }));
jest.mock("expo-crypto", () => ({ randomUUID: () => require("crypto").randomUUID() }));

const seed = () => {
  db.insert(exercisesTable)
    .values([
      { id: "fysio", name: "Füsio", kind: "reps", pattern: "legs" },
      { id: "plank", name: "Side plank", kind: "time", pattern: "core", perSide: true },
      { id: "bike", name: "Bike", kind: "duration", pattern: "cardio" },
      { id: "squat", name: "Squat", kind: "reps", pattern: "legs" },
    ])
    .run();
  db.insert(presetsTable).values({ id: 41, title: "Legs", color: "#30D158" }).run();
  db.insert(templateItemsTable)
    .values([
      {
        id: "t-fysio",
        presetId: 41,
        exerciseId: "fysio",
        position: 0,
        section: "warmup",
        sets: 3,
        targetMin: 20,
        targetMax: 20,
      },
      {
        id: "t-plank",
        presetId: 41,
        exerciseId: "plank",
        position: 1,
        section: "warmup",
        sets: 1,
        targetMin: 30,
        targetMax: 30,
      },
      {
        id: "t-bike",
        presetId: 41,
        exerciseId: "bike",
        position: 2,
        section: "warmup",
        sets: 1,
        targetMin: 5,
        targetMax: 5,
      },
      {
        id: "t-squat",
        presetId: 41,
        exerciseId: "squat",
        position: 0,
        section: "main",
        sets: 3,
        targetMin: 8,
        targetMax: 12,
      },
    ])
    .run();
  db.insert(workoutsTable)
    .values({ id: "w", status: "active", startedAt: "2026-12-09T08:00:00.000Z", presetId: 41 })
    .run();
  db.insert(workoutExercisesTable)
    .values([
      {
        id: "we-fysio",
        workoutId: "w",
        exerciseId: "fysio",
        position: 0,
        section: "warmup",
        plannedSets: 3,
        targetMin: 20,
        targetMax: 20,
        status: "planned",
      },
      {
        id: "we-plank",
        workoutId: "w",
        exerciseId: "plank",
        position: 1,
        section: "warmup",
        plannedSets: 1,
        targetMin: 30,
        targetMax: 30,
        status: "planned",
      },
      {
        id: "we-squat",
        workoutId: "w",
        exerciseId: "squat",
        position: 0,
        section: "main",
        plannedSets: 3,
        targetMin: 8,
        targetMax: 12,
        status: "planned",
      },
    ])
    .run();
};

beforeEach(() => {
  for (const t of [
    workoutSetSegmentsTable,
    workoutSetsTable,
    workoutExercisesTable,
    workoutsTable,
    templateItemsTable,
    presetsTable,
    exercisesTable,
  ])
    db.delete(t).run();
});

describe("a timed row in the session", () => {
  it("reads as a time exercise", async () => {
    seed();
    db.update(workoutExercisesTable)
      .set({ timed: true })
      .where(eq(workoutExercisesTable.id, "we-fysio"))
      .run();
    const detail = await loadSession("w");
    const kinds = Object.fromEntries(detail!.exercises.map(e => [e.id, e.exercise.kind]));
    expect(kinds).toEqual({ "we-fysio": "time", "we-plank": "time", "we-squat": "reps" });
  });
});

describe("the warm-up timer's writes", () => {
  const we = (id: string) =>
    db.select().from(workoutExercisesTable).where(eq(workoutExercisesTable.id, id)).all()[0];
  const ti = (id: string) =>
    db.select().from(templateItemsTable).where(eq(templateItemsTable.id, id)).all()[0];

  it("makeSectionTimed converts today's and the routine's whole Warm-up, once", () => {
    seed();
    makeSectionTimed("w", "warmup");
    expect(we("we-fysio")).toMatchObject({ timed: true, targetMin: 60, targetMax: 60 });
    // Side plank 30 s each side: 60 s for both
    expect(we("we-plank")).toMatchObject({ timed: true, targetMin: 60, targetMax: 60 });
    expect(we("we-squat")).toMatchObject({ timed: false, targetMin: 8 });
    expect(ti("t-fysio")).toMatchObject({ timed: true, targetMin: 60 });
    // In the routine only, not in today's workout: still converted, minutes × 60
    expect(ti("t-bike")).toMatchObject({ timed: true, targetMin: 300, targetMax: 300 });
    expect(ti("t-squat")).toMatchObject({ timed: false });
    makeSectionTimed("w", "warmup");
    expect(we("we-fysio").targetMin).toBe(60);
  });

  it("setTimedSeconds saves to today and to the matching routine row", () => {
    seed();
    makeSectionTimed("w", "warmup");
    setTimedSeconds("we-fysio", 45);
    expect(we("we-fysio")).toMatchObject({ targetMin: 45, targetMax: 45 });
    expect(ti("t-fysio")).toMatchObject({ targetMin: 45, targetMax: 45 });
  });

  it("a row added today saves to today only, and the routine's own row still matches", () => {
    seed();
    db.insert(workoutExercisesTable)
      .values({
        id: "we-fysio-added",
        workoutId: "w",
        exerciseId: "fysio",
        position: -1,
        section: "warmup",
        plannedSets: 1,
        targetMin: 20,
        targetMax: 20,
        status: "added",
      })
      .run();
    makeSectionTimed("w", "warmup");
    setTimedSeconds("we-fysio-added", 90);
    expect(we("we-fysio-added").targetMin).toBe(90);
    expect(ti("t-fysio").targetMin).toBe(60);
    setTimedSeconds("we-fysio", 45);
    expect(ti("t-fysio").targetMin).toBe(45);
  });

  it("a routine row not timed yet keeps its reps", () => {
    seed();
    db.update(workoutExercisesTable)
      .set({ timed: true, targetMin: 60, targetMax: 60 })
      .where(eq(workoutExercisesTable.id, "we-fysio"))
      .run();
    setTimedSeconds("we-fysio", 45);
    expect(ti("t-fysio")).toMatchObject({ timed: false, targetMin: 20 });
  });

  it("a workout without a routine saves to today only", () => {
    seed();
    db.update(workoutsTable).set({ presetId: null }).where(eq(workoutsTable.id, "w")).run();
    makeSectionTimed("w", "warmup");
    setTimedSeconds("we-fysio", 45);
    expect(we("we-fysio").targetMin).toBe(45);
    expect(ti("t-fysio")).toMatchObject({ timed: false, targetMin: 20 });
  });

  it("any section plays: Main's rows become timed today and in the routine, Warm-up stays", () => {
    seed();
    makeSectionTimed("w", "main");
    // 8–12 reps at 3 s a rep: 25–35 s
    expect(we("we-squat")).toMatchObject({ timed: true, targetMin: 25, targetMax: 35 });
    expect(ti("t-squat")).toMatchObject({ timed: true, targetMin: 25, targetMax: 35 });
    expect(we("we-fysio")).toMatchObject({ timed: false, targetMin: 20 });
    expect(ti("t-fysio")).toMatchObject({ timed: false });
    setTimedSeconds("we-squat", 40);
    expect(we("we-squat")).toMatchObject({ targetMin: 40, targetMax: 40 });
    expect(ti("t-squat")).toMatchObject({ targetMin: 40, targetMax: 40 });
  });

  it("a timed Main row stays timed when the routine is reordered, and when it moves", () => {
    seed();
    makeSectionTimed("w", "main");
    saveTemplateLayout([{ id: "t-squat", position: 3, section: "main", supersetGroup: null }]);
    expect(ti("t-squat")).toMatchObject({ timed: true, targetMin: 25 });
    saveTemplateLayout([{ id: "t-squat", position: 0, section: "accessory", supersetGroup: null }]);
    expect(ti("t-squat")).toMatchObject({ timed: true, targetMin: 25, targetMax: 35 });
  });

  it("logTimedSet logs seconds-only segments, one side or both", async () => {
    seed();
    logTimedSet("we-fysio", 1, [{ side: "both", seconds: 58 }], "bodyweight", 80);
    logTimedSet(
      "we-plank",
      1,
      [
        { side: "left", seconds: 30 },
        { side: "right", seconds: 25 },
      ],
      "bodyweight",
      80
    );
    const detail = await loadSession("w");
    const f = detail!.exercises.find(e => e.id === "we-fysio")!;
    expect(f.sets[0]).toMatchObject({ warmup: false, skipped: false });
    expect(f.sets[0].segments).toMatchObject([{ side: "both", reps: null, seconds: 58 }]);
    const p = detail!.exercises.find(e => e.id === "we-plank")!;
    expect(p.sets[0].segments.map(s => [s.side, s.seconds])).toEqual([
      ["left", 30],
      ["right", 25],
    ]);
  });

  const FEET = JSON.stringify([
    {
      id: "feet",
      name: "Feet",
      type: "list",
      options: [
        { id: "bench", name: "Bench" },
        { id: "chair", name: "Chair" },
      ],
    },
  ]);
  const withFeet = () =>
    db.update(exercisesTable).set({ settings: FEET }).where(eq(exercisesTable.id, "fysio")).run();
  const savedSettings = (id: string) =>
    db.select().from(workoutSetsTable).where(eq(workoutSetsTable.id, id)).all()[0].settings;

  it("logTimedSet saves the strip's start on a first-ever session with nothing stored", () => {
    seed();
    withFeet();
    const id = logTimedSet("we-fysio", 1, [{ side: "both", seconds: 58 }], "bodyweight", 80);
    expect(savedSettings(id)).toBe('{"feet":"bench"}');
  });

  it("logTimedSet puts a removed option back to the first one", () => {
    seed();
    withFeet();
    db.insert(workoutsTable)
      .values({ id: "old", status: "finished", startedAt: "2026-12-01T08:00:00.000Z" })
      .run();
    db.insert(workoutExercisesTable)
      .values({
        id: "we-old",
        workoutId: "old",
        exerciseId: "fysio",
        position: 0,
        section: "warmup",
        plannedSets: 1,
        status: "planned",
      })
      .run();
    db.insert(workoutSetsTable)
      .values({
        id: "s-old",
        workoutExerciseId: "we-old",
        position: 0,
        warmup: false,
        completedAt: "2026-12-01T08:10:00.000Z",
        settings: '{"feet":"box"}',
      })
      .run();
    const id = logTimedSet("we-fysio", 1, [{ side: "both", seconds: 58 }], "bodyweight", 80);
    expect(savedSettings(id)).toBe('{"feet":"bench"}');
  });

  it("logTimedSet saves no settings for an exercise without settings", () => {
    seed();
    db.update(workoutExercisesTable)
      .set({ plannedDrafts: JSON.stringify([{ settings: { feet: "chair" } }]) })
      .where(eq(workoutExercisesTable.id, "we-fysio"))
      .run();
    const id = logTimedSet("we-fysio", 1, [{ side: "both", seconds: 58 }], "bodyweight", 80);
    expect(savedSettings(id)).toBeNull();
  });

  it("logTimedSet saves the row's planned settings with the set", () => {
    seed();
    withFeet();
    db.update(workoutExercisesTable)
      .set({ plannedDrafts: JSON.stringify([{ settings: { feet: "chair" } }]) })
      .where(eq(workoutExercisesTable.id, "we-fysio"))
      .run();
    const id = logTimedSet("we-fysio", 1, [{ side: "both", seconds: 58 }], "bodyweight", 80);
    const row = db.select().from(workoutSetsTable).where(eq(workoutSetsTable.id, id)).all()[0];
    expect(row.settings).toBe('{"feet":"chair"}');
  });

  it("a replayed step replaces its set's log, a skipped one too, never a second set", async () => {
    seed();
    logTimedSet("we-fysio", 1, [{ side: "both", seconds: 60 }], "bodyweight", 80);
    skipSet("we-fysio");
    logTimedSet("we-fysio", 1, [{ side: "both", seconds: 45 }], "bodyweight", 80);
    logTimedSet("we-fysio", 2, [{ side: "both", seconds: 50 }], "bodyweight", 80);
    logTimedSet("we-fysio", 3, [{ side: "both", seconds: 55 }], "bodyweight", 80);
    const f = (await loadSession("w"))!.exercises.find(e => e.id === "we-fysio")!;
    expect(f.sets.map(x => [x.skipped, x.segments.map(g => g.seconds)])).toEqual([
      [false, [45]],
      [false, [50]],
      [false, [55]],
    ]);
  });
});
