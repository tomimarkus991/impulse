import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { eq } from "drizzle-orm";
import { db } from "../../../app/_layout";
import { insertTemplateItems, saveTemplateLayout } from "../templates";
import { exercisesTable, presetsTable, templateItemsTable } from "../schema";

// The app's database, swapped for an in-memory one with every migration run
jest.mock("../../../app/_layout", () => ({ db: require("../testing/memoryDb").memoryDb() }));
jest.mock("../../sync/upload", () => ({ markDataChanged: () => {} }));
jest.mock("expo-crypto", () => ({ randomUUID: () => require("crypto").randomUUID() }));

describe("a timed routine row moved or copied", () => {
  beforeEach(() => {
    for (const t of [templateItemsTable, presetsTable, exercisesTable]) db.delete(t).run();
    db.insert(exercisesTable)
      .values([
        { id: "fysio", name: "Füsio", kind: "reps", pattern: "legs" },
        { id: "bike", name: "Bike", kind: "duration", pattern: "cardio" },
      ])
      .run();
    db.insert(presetsTable).values({ id: 41, title: "Legs", color: "#30D158" }).run();
    db.insert(templateItemsTable)
      .values([
        {
          id: "a",
          presetId: 41,
          exerciseId: "fysio",
          position: 0,
          section: "warmup",
          sets: 3,
          targetMin: 60,
          targetMax: 60,
          timed: true,
        },
        {
          id: "b",
          presetId: 41,
          exerciseId: "bike",
          position: 1,
          section: "warmup",
          sets: 1,
          targetMin: 300,
          targetMax: 300,
          timed: true,
        },
      ])
      .run();
  });
  const row = (id: string) =>
    db.select().from(templateItemsTable).where(eq(templateItemsTable.id, id)).all()[0];

  it("moved to Main: stays timed with its seconds, the same as a copy", () => {
    saveTemplateLayout([
      { id: "a", position: 0, section: "main", supersetGroup: null },
      { id: "b", position: 1, section: "main", supersetGroup: null },
    ]);
    expect(row("a")).toMatchObject({ timed: true, targetMin: 60, targetMax: 60 });
    expect(row("b")).toMatchObject({ timed: true, targetMin: 300, targetMax: 300 });
  });

  it("moved within Warm-up: stays timed", () => {
    saveTemplateLayout([{ id: "a", position: 1, section: "warmup", supersetGroup: null }]);
    expect(row("a")).toMatchObject({ timed: true, targetMin: 60 });
  });

  it("a copy stays timed with its seconds, in Main as in Warm-up", () => {
    const { id: _id, ...a } = row("a");
    const [toMain, toWarmup] = insertTemplateItems([
      { ...a, section: "main", position: 5 },
      { ...a, section: "warmup", position: 6 },
    ]);
    expect(row(toMain)).toMatchObject({ timed: true, targetMin: 60, targetMax: 60 });
    expect(row(toWarmup)).toMatchObject({ timed: true, targetMin: 60, targetMax: 60 });
  });
});
