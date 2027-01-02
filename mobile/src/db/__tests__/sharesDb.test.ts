import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { db } from "../../../app/_layout";
import { markDataChanged } from "../../sync/upload";
import type { SelectExercise, SelectTemplateItem } from "../types";
import { exercisesTable, presetsTable, templateItemsTable } from "../schema";
import { saveShareImport } from "../shares";
import type { ShareImportPlan } from "../../share/share";

// The app's database, swapped for an in-memory one with every migration run
jest.mock("../../../app/_layout", () => ({ db: require("../testing/memoryDb").memoryDb() }));
jest.mock("../../sync/upload", () => ({ markDataChanged: jest.fn() }));

const exercise = (id: string): SelectExercise => ({
  id,
  name: "Nordic curl",
  kind: "reps",
  perSide: false,
  loadStyle: "bodyweight",
  pattern: "hinge",
  areas: "[]",
  archived: false,
  image: null,
  video: null,
  muscles: null,
  gluteParts: null,
  equipment: null,
  level: "advanced",
  instructions: null,
  progressions: null,
  loadStepKg: null,
  timeStepSec: null,
  warmups: true,
  warmupExerciseId: null,
  settings: null,
});

const item = (id: string, presetId: number, exerciseId: string): SelectTemplateItem => ({
  id,
  presetId,
  exerciseId,
  position: 0,
  section: "main",
  supersetGroup: null,
  sets: 3,
  targetMin: 5,
  targetMax: 8,
  restSec: 120,
  note: null,
  loadKg: null,
  setLoadsKg: null,
  bands: null,
  targetChangedAt: null,
  targetHintSeenAt: null,
  stepSeenAt: null,
  timed: false,
  groupId: null,
  groupItemId: null,
});

const plan = (presetId: number, exerciseId = "custom-nordic"): ShareImportPlan => ({
  preset: {
    id: presetId,
    title: "From coach",
    color: "#312e81",
    locked: false,
    pinned: false,
    position: 0,
    archived: false,
    emoji: null,
  },
  templateItems: [item(`item-${presetId}`, presetId, exerciseId)],
  newExercises: [exercise(exerciseId)],
  unmatchedBands: [],
});

beforeEach(() => {
  db.delete(templateItemsTable).run();
  db.delete(presetsTable).run();
  db.delete(exercisesTable).run();
  jest.mocked(markDataChanged).mockClear();
});

describe("saveShareImport", () => {
  it("writes the preset, its rows and the new exercises, and reports the change", () => {
    saveShareImport(plan(5));

    expect(db.select().from(presetsTable).all()).toEqual([plan(5).preset]);
    expect(db.select().from(templateItemsTable).all()).toEqual(plan(5).templateItems);
    expect(db.select().from(exercisesTable).all()).toEqual([exercise("custom-nordic")]);
    expect(markDataChanged).toHaveBeenCalled();
  });

  it("writes nothing when any row fails", () => {
    db.insert(presetsTable).values({ id: 5, title: "Mine", color: "#000000" }).run();

    expect(() => saveShareImport(plan(5, "other-custom"))).toThrow();
    expect(db.select().from(exercisesTable).all()).toEqual([]);
    expect(db.select().from(templateItemsTable).all()).toEqual([]);
  });
});
