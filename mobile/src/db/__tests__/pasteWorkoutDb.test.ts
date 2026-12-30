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
      restSec: templateItemsTable.restSec,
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

const plan = (name: string, sets: number, min: number | null, max = min, restSec = 60) => ({
  exerciseId: idOf(name),
  sets,
  targetMin: min,
  targetMax: max,
  restSec,
});

describe("addPastedWorkout", () => {
  it("adds the rows to Main in order, with the planned sets, target and rest", async () => {
    const added = await addPastedWorkout(CORE, [
      plan("Dead Bug", 3, 10),
      plan("Side plank", 2, 30, 30, 30),
      plan("Glute bridge", 3, 8, 12),
    ]);
    expect(added).toBe(3);
    expect(rows()).toEqual([
      {
        name: "Dead Bug",
        position: 0,
        section: "main",
        sets: 3,
        targetMin: 10,
        targetMax: 10,
        restSec: 60,
      },
      {
        name: "Side plank",
        position: 1,
        section: "main",
        sets: 2,
        targetMin: 30,
        targetMax: 30,
        restSec: 30,
      },
      {
        name: "Glute bridge",
        position: 2,
        section: "main",
        sets: 3,
        targetMin: 8,
        targetMax: 12,
        restSec: 60,
      },
    ]);
  });

  it("goes after the routine's own rows", async () => {
    await addPastedWorkout(CORE, [plan("Dead Bug", 3, 8, 12)]);
    const before = rows()[0];
    await addPastedWorkout(CORE, [plan("Glute bridge", 2, 15)]);
    const [first, second] = rows();
    expect(first).toEqual(before);
    expect(second).toMatchObject({ position: 1, sets: 2, targetMin: 15 });
  });
});
