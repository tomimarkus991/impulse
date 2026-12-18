import { describe, expect, it, jest } from "@jest/globals";
import { eq } from "drizzle-orm";
import { db } from "../../../app/_layout";
import { applyAddedWeight, applyHarderStep, routineRowFor, stepNotYet } from "../stepSuggestions";
import { addGroupToRoutines, createGroupFromRows } from "../exerciseGroups";
import { applyTemplateChanges, loadHistory, type SessionDetail } from "../workoutSession";
import {
  exerciseGroupItemTable,
  exerciseGroupTable,
  exercisesTable,
  presetsTable,
  templateItemsTable,
  workoutExercisesTable,
  workoutSetsTable,
  workoutsTable,
} from "../schema";

// The app's database, swapped for an in-memory one with every migration run
jest.mock("../../../app/_layout", () => ({ db: require("../testing/memoryDb").memoryDb() }));
jest.mock("../../sync/upload", () => ({ markDataChanged: () => {} }));
jest.mock("expo-crypto", () => ({ randomUUID: () => require("crypto").randomUUID() }));

const PUSH = 1;
const item = (id: string) =>
  db.select().from(templateItemsTable).where(eq(templateItemsTable.id, id)).get()!;
const cards = (workoutId: string) =>
  db
    .select()
    .from(workoutExercisesTable)
    .where(eq(workoutExercisesTable.workoutId, workoutId))
    .all()
    .sort((a, b) => a.position - b.position);

const routine = { presetId: PUSH, exerciseId: "pike", section: "main" };
const row = { presetId: PUSH, sets: 3, targetMin: 8, targetMax: 12, restSec: 120 };
const card = {
  exerciseId: "pike",
  section: "main",
  plannedSets: 3,
  targetMin: 8,
  targetMax: 12,
  restSec: 120,
  status: "planned",
};

const reset = () => {
  for (const t of [templateItemsTable, workoutExercisesTable, workoutSetsTable, workoutsTable])
    db.delete(t).run();
  db.insert(templateItemsTable)
    .values([
      { ...row, id: "warm-pike", exerciseId: "pike", position: 0, section: "warmup" },
      { ...row, id: "pike-1", exerciseId: "pike", position: 1 },
      { ...row, id: "dips", exerciseId: "dips", position: 2 },
      { ...row, id: "pike-2", exerciseId: "pike", position: 3 },
    ])
    .run();
  db.insert(workoutsTable)
    .values({ id: "w1", presetId: PUSH, status: "active", startedAt: "2026-12-18T08:00:00.000Z" })
    .run();
  db.insert(workoutExercisesTable)
    .values([
      { ...card, id: "we-pike", workoutId: "w1", position: 0 },
      { ...card, id: "we-dips", workoutId: "w1", exerciseId: "dips", position: 1 },
    ])
    .run();
};

describe("progression suggestions in the db", () => {
  db.insert(exercisesTable)
    .values(
      ["pike", "wall-hspu", "dips"].map(id => ({ id, name: id, kind: "reps", pattern: "push" }))
    )
    .run();
  db.insert(presetsTable).values({ id: PUSH, title: "Push", color: "#fff" }).run();

  it("a finish page Use followed by Head back's ticked lines keeps both changes", () => {
    reset();
    // Use on "Next time": the routine only
    applyHarderStep(routine, "wall-hspu");
    // Head back then ticks "4 sets" on the same row
    const detail = {
      workout: { id: "w1", presetId: PUSH },
      exercises: [],
    } as unknown as SessionDetail;
    applyTemplateChanges(detail, [
      { type: "sets", templateItemId: "pike-1", exerciseId: "pike", from: 3, to: 4, checked: true },
    ]);
    expect(item("pike-1")).toMatchObject({ exerciseId: "wall-hspu", sets: 4 });
  });

  it("Use on a harder step changes the first routine row of the same section, and only it", () => {
    reset();
    const before = db.select().from(templateItemsTable).all();
    expect(applyHarderStep(routine, "wall-hspu")).toBe("pike-1");
    const after = db.select().from(templateItemsTable).all();
    expect(item("pike-1")).toEqual({
      ...before.find(i => i.id === "pike-1"),
      exerciseId: "wall-hspu",
    });
    expect(after.filter(i => i.id !== "pike-1")).toEqual(before.filter(i => i.id !== "pike-1"));
    // The workout is left alone when no card is named
    expect(cards("w1").map(c => c.exerciseId)).toEqual(["pike", "dips"]);
  });

  it("Use on a harder step in a workout switches the card and keeps its targets and rest", () => {
    reset();
    applyHarderStep(routine, "wall-hspu", "we-pike");
    expect(cards("w1")).toMatchObject([
      {
        id: "we-pike",
        exerciseId: "wall-hspu",
        plannedSets: 3,
        targetMin: 8,
        targetMax: 12,
        restSec: 120,
      },
      { id: "we-dips", exerciseId: "dips" },
    ]);
    expect(item("pike-1").exerciseId).toBe("wall-hspu");
  });

  it("after a done work set, Change step splits the card", () => {
    reset();
    db.insert(workoutSetsTable)
      .values({
        id: "s1",
        workoutExerciseId: "we-pike",
        position: 0,
        completedAt: "2026-12-18T08:05:00.000Z",
      })
      .run();
    applyHarderStep(routine, "wall-hspu", "we-pike");
    expect(cards("w1")).toMatchObject([
      { id: "we-pike", exerciseId: "pike", plannedSets: 1 },
      { exerciseId: "wall-hspu", plannedSets: 2, targetMax: 12, restSec: 120, position: 1 },
      { id: "we-dips", position: 2 },
    ]);
  });

  it("Use on add weight sets the routine row's kg and the card's planned kg", () => {
    reset();
    db.update(templateItemsTable)
      .set({ setLoadsKg: "[1,2,3]" })
      .where(eq(templateItemsTable.id, "pike-1"))
      .run();
    const before = db.select().from(templateItemsTable).all();
    expect(applyAddedWeight(routine, 2.5, "we-pike")).toBe("pike-1");
    expect(item("pike-1")).toMatchObject({ loadKg: 2.5, setLoadsKg: null, exerciseId: "pike" });
    const others = (list: typeof before) => list.filter(i => i.id !== "pike-1");
    expect(others(db.select().from(templateItemsTable).all())).toEqual(others(before));
    expect(cards("w1")).toMatchObject([
      { id: "we-pike", targetLoadKg: 2.5, targetSetLoadsKg: null },
      { id: "we-dips", targetLoadKg: null },
    ]);
  });

  it("Not yet stamps the routine row's stepSeenAt", () => {
    reset();
    expect(routineRowFor(routine)?.stepSeenAt).toBe(null);
    stepNotYet(routine, "2026-12-17T08:00:00.000Z");
    expect(item("pike-1").stepSeenAt).toBe("2026-12-17T08:00:00.000Z");
    expect(item("pike-2").stepSeenAt).toBe(null);
    expect(item("warm-pike").stepSeenAt).toBe(null);
  });

  it("without a routine row, only the card changes", () => {
    reset();
    const before = db.select().from(templateItemsTable).all();
    expect(applyHarderStep({ ...routine, exerciseId: "nope" }, "wall-hspu", "we-pike")).toBe(null);
    expect(cards("w1")[0].exerciseId).toBe("wall-hspu");
    expect(db.select().from(templateItemsTable).all()).toEqual(before);
  });

  describe("on a group row (spec 20)", () => {
    const PULL = 2;
    const groupRows = () =>
      db
        .select()
        .from(templateItemsTable)
        .all()
        .filter(i => i.groupId != null)
        .sort((a, b) => a.presetId - b.presetId);
    const withGroup = () => {
      reset();
      db.delete(exerciseGroupItemTable).run();
      db.delete(exerciseGroupTable).run();
      db.insert(presetsTable)
        .values({ id: PULL, title: "Pull", color: "#fff" })
        .onConflictDoNothing()
        .run();
      const groupId = createGroupFromRows("Dips block", ["dips"]);
      addGroupToRoutines(groupId, [PULL]);
      return groupId;
    };
    const dips = { presetId: PUSH, exerciseId: "dips", section: "main" };

    it("Use on a harder step changes the group, so every routine with it moves up", () => {
      const groupId = withGroup();
      applyHarderStep(dips, "wall-hspu", "we-dips");
      expect(groupRows().map(r => [r.presetId, r.exerciseId])).toEqual([
        [PUSH, "wall-hspu"],
        [PULL, "wall-hspu"],
      ]);
      expect(
        db
          .select()
          .from(exerciseGroupItemTable)
          .where(eq(exerciseGroupItemTable.groupId, groupId))
          .all()
          .map(i => i.exerciseId)
      ).toEqual(["wall-hspu"]);
      expect(cards("w1")[1].exerciseId).toBe("wall-hspu");
    });

    it("Use on add weight stays on this routine's row: kg is per routine", () => {
      withGroup();
      applyAddedWeight(dips, 5, "we-dips");
      expect(groupRows().map(r => [r.presetId, r.loadKg])).toEqual([
        [PUSH, 5],
        [PULL, null],
      ]);
    });
  });

  it("loadHistory tells each entry's source", async () => {
    reset();
    db.update(workoutsTable).set({ status: "finished" }).run();
    db.insert(workoutSetsTable)
      .values({
        id: "s1",
        workoutExerciseId: "we-pike",
        position: 0,
        completedAt: "2026-12-18T08:05:00.000Z",
      })
      .run();
    const [entry] = (await loadHistory(["pike"], "")).get("pike")!;
    expect(entry.source).toBe("app");
  });
});
