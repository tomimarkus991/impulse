import { beforeAll, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { asc, eq } from "drizzle-orm";
import { Storage } from "expo-sqlite/kv-store";
import { db } from "../../../app/_layout";
import { glutesStarterNotePreset } from "../../settings/glutesStarterNote";
import { REST_COLOR, REST_TITLE } from "../../utils/presets";
import { DEFAULT_REST_SEC } from "../../workout/restInput";
import { addGlutesStarter } from "../glutesStarter";
import { exercisesTable, presetsTable, templateItemsTable } from "../schema";
import { seedExercises } from "../seed/seedExercises";

// The app's database, swapped for an in-memory one with every migration run
jest.mock("../../../app/_layout", () => ({ db: require("../testing/memoryDb").memoryDb() }));
jest.mock("../../sync/upload", () => ({ markDataChanged: () => {} }));
jest.mock("../../data/onDataChanged", () => ({ onDataChanged: () => {} }));
jest.mock("expo-crypto", () => ({ randomUUID: () => require("crypto").randomUUID() }));
jest.mock("expo-sqlite/kv-store", () => require("../../test/kvStoreMock"));

const LEGS = 3;

// The starter rows of the Legs preset, in order, named
const legsRows = () =>
  db
    .select({
      name: exercisesTable.name,
      section: templateItemsTable.section,
      position: templateItemsTable.position,
      sets: templateItemsTable.sets,
      targetMin: templateItemsTable.targetMin,
      targetMax: templateItemsTable.targetMax,
      restSec: templateItemsTable.restSec,
    })
    .from(templateItemsTable)
    .innerJoin(exercisesTable, eq(exercisesTable.id, templateItemsTable.exerciseId))
    .where(eq(templateItemsTable.presetId, LEGS))
    .orderBy(asc(templateItemsTable.section), asc(templateItemsTable.position))
    .all();

const nameId = (name: string) =>
  db.select().from(exercisesTable).where(eq(exercisesTable.name, name)).get()!.id;

beforeAll(async () => {
  await seedExercises();
});

// The starter presets, as RootLayout makes them on a fresh install
beforeEach(() => {
  Storage.clearSync();
  db.delete(templateItemsTable).run();
  db.delete(presetsTable).run();
  db.insert(presetsTable)
    .values([
      { id: 1, title: "Push", color: "#312E81", pinned: true, position: 1 },
      { id: 2, title: "Pull", color: "#BE6404", pinned: true, position: 2 },
      { id: LEGS, title: "Legs", color: "#1e3a8a", pinned: true, position: 3 },
      { id: 4, title: REST_TITLE, color: REST_COLOR, pinned: true, position: 4 },
    ])
    .run();
});

describe("addGlutesStarter", () => {
  it("fills an empty Legs with the home moves, with the picker's target and rest", async () => {
    expect(await addGlutesStarter("home")).toBe(LEGS);
    const rest = DEFAULT_REST_SEC;
    expect(legsRows()).toEqual([
      // asc(section): accessory sorts before main
      {
        name: "Glute Kickback",
        section: "accessory",
        position: 0,
        sets: 2,
        targetMin: 8,
        targetMax: 12,
        restSec: rest,
      },
      {
        name: "Glute bridge",
        section: "main",
        position: 0,
        sets: 3,
        targetMin: 8,
        targetMax: 12,
        restSec: rest,
      },
      {
        name: "Single leg hip thrust",
        section: "main",
        position: 1,
        sets: 3,
        targetMin: 8,
        targetMax: 12,
        restSec: rest,
      },
      {
        name: "Step-up",
        section: "main",
        position: 2,
        sets: 3,
        targetMin: 8,
        targetMax: 12,
        restSec: rest,
      },
    ]);
    expect(glutesStarterNotePreset()).toBe(LEGS);
  });

  it("fills it with the gym moves at the gym", async () => {
    await addGlutesStarter("gym");
    expect(legsRows().map(r => r.name)).toEqual([
      "One-Legged Cable Kickback",
      "Hip thrust",
      "Leg Press",
      "Step-up",
    ]);
  });

  it("never adds to a Legs that already has exercises", async () => {
    db.insert(templateItemsTable)
      .values({ id: "x", presetId: LEGS, exerciseId: nameId("Leg Press"), position: 0, sets: 4 })
      .run();
    expect(await addGlutesStarter("home")).toBeNull();
    expect(legsRows().map(r => r.name)).toEqual(["Leg Press"]);
    expect(glutesStarterNotePreset()).toBeNull();
  });

  it("does nothing without a pinned Legs preset", async () => {
    db.update(presetsTable).set({ title: "Lower" }).where(eq(presetsTable.id, LEGS)).run();
    expect(await addGlutesStarter("home")).toBeNull();
    db.update(presetsTable)
      .set({ title: "Legs", pinned: false, archived: true })
      .where(eq(presetsTable.id, LEGS))
      .run();
    expect(await addGlutesStarter("home")).toBeNull();
    expect(db.select().from(templateItemsTable).all()).toEqual([]);
    expect(glutesStarterNotePreset()).toBeNull();
  });

  it("skips an exercise the library no longer has, and a user's own of the same name", async () => {
    const bridge = nameId("Glute bridge");
    db.update(exercisesTable).set({ archived: true }).where(eq(exercisesTable.id, bridge)).run();
    db.insert(exercisesTable)
      .values({ id: "mine", name: "Glute bridge", kind: "reps", pattern: "legs" })
      .run();
    try {
      await addGlutesStarter("home");
      expect(legsRows().map(r => r.name)).toEqual([
        "Glute Kickback",
        "Single leg hip thrust",
        "Step-up",
      ]);
      expect(
        legsRows()
          .filter(r => r.section === "main")
          .map(r => r.position)
      ).toEqual([0, 1]);
    } finally {
      db.delete(exercisesTable).where(eq(exercisesTable.id, "mine")).run();
      db.update(exercisesTable).set({ archived: false }).where(eq(exercisesTable.id, bridge)).run();
    }
  });
});
