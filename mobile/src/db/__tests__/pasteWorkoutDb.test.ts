import { beforeAll, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { asc, eq } from "drizzle-orm";
import { db } from "../../../app/_layout";
import { addPastedWorkout } from "../pasteWorkout";
import { exercisesTable, presetsTable, templateItemsTable } from "../schema";
import { seedExercises } from "../seed/seedExercises";

// The app's database, swapped for an in-memory one with every migration run
jest.mock("../../../app/_layout", () => ({ db: require("../testing/memoryDb").memoryDb() }));
jest.mock("../../sync/upload", () => ({ markDataChanged: () => {} }));
jest.mock("../../data/onDataChanged", () => ({ onDataChanged: () => {} }));
jest.mock("expo-crypto", () => ({ randomUUID: () => require("crypto").randomUUID() }));
jest.mock("expo-sqlite/kv-store", () => require("../../test/kvStoreMock"));

const CORE = 9;
const idOf = (name: string) =>
  db.select().from(exercisesTable).where(eq(exercisesTable.name, name)).get()!.id;
const rows = () =>
  db
    .select({
      name: exercisesTable.name,
      position: templateItemsTable.position,
      section: templateItemsTable.section,
      sets: templateItemsTable.sets,
      targetMin: templateItemsTable.targetMin,
      targetMax: templateItemsTable.targetMax,
    })
    .from(templateItemsTable)
    .innerJoin(exercisesTable, eq(exercisesTable.id, templateItemsTable.exerciseId))
    .where(eq(templateItemsTable.presetId, CORE))
    .orderBy(asc(templateItemsTable.position))
    .all();

beforeAll(async () => {
  await seedExercises();
});

beforeEach(() => {
  db.delete(templateItemsTable).run();
  db.delete(presetsTable).run();
  db.insert(presetsTable).values({ id: CORE, title: "Core", color: "#123456" }).run();
});

describe("addPastedWorkout", () => {
  it("adds the rows to Main in order, with the pasted sets and amounts", async () => {
    const added = await addPastedWorkout(CORE, [
      { exerciseId: idOf("Dead Bug"), sets: null, unit: "reps", min: 10, max: 10 },
      { exerciseId: idOf("Side plank"), sets: 2, unit: "seconds", min: 30, max: 30 },
      { exerciseId: idOf("Glute bridge"), sets: null, unit: "reps", min: 8, max: 12 },
    ]);
    expect(added).toBe(3);
    expect(rows()).toEqual([
      { name: "Dead Bug", position: 0, section: "main", sets: 3, targetMin: 10, targetMax: 10 },
      { name: "Side plank", position: 1, section: "main", sets: 2, targetMin: 30, targetMax: 30 },
      { name: "Glute bridge", position: 2, section: "main", sets: 3, targetMin: 8, targetMax: 12 },
    ]);
  });

  it("goes after the routine's own rows, and keeps the picker's target when the unit doesn't fit", async () => {
    await addPastedWorkout(CORE, [
      { exerciseId: idOf("Dead Bug"), sets: null, unit: null, min: null, max: null },
    ]);
    const before = rows()[0];
    await addPastedWorkout(CORE, [
      // Seconds for a reps exercise: not its unit, so the start target stays
      { exerciseId: idOf("Glute bridge"), sets: null, unit: "seconds", min: 30, max: 30 },
    ]);
    const [first, second] = rows();
    expect(first).toEqual(before);
    expect(second.position).toBe(1);
    expect(second.targetMin).not.toBe(30);
  });
});
