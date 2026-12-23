import { describe, expect, it, jest } from "@jest/globals";
import { db } from "../../../app/_layout";
import { eq } from "drizzle-orm";
import { createExercise, type ExerciseInput } from "../exercises";
import {
  addSuggestedSets,
  loadSuggestionRoutines,
  removeSuggestedSets,
  undoSuggestedSets,
} from "../weekSuggestions";
import { presetsTable, templateItemsTable, workoutsTable } from "../schema";

// The app's database, swapped for an in-memory one with every migration run
jest.mock("../../../app/_layout", () => ({ db: require("../testing/memoryDb").memoryDb() }));
jest.mock("../../sync/upload", () => ({ markDataChanged: () => {} }));
jest.mock("expo-crypto", () => ({ randomUUID: () => require("crypto").randomUUID() }));

const preset = (id: number, title: string, archived = false) =>
  db.insert(presetsTable).values({ id, title, color: "#123456", archived }).run();
const item = (presetId: number, exerciseId: string, sets: number, extra = {}) =>
  db
    .insert(templateItemsTable)
    .values({
      id: `${presetId}-${exerciseId}`,
      presetId,
      exerciseId,
      position: 0,
      section: "main",
      sets,
      ...extra,
    })
    .run();

describe("loadSuggestionRoutines", () => {
  it("returns live routines with their rows and last training, without Rest, warm-ups or archived", async () => {
    preset(101, "Pull");
    preset(102, "Rest");
    preset(103, "Warm-up");
    preset(104, "Old", true);
    item(101, "ex-a", 3);
    item(101, "ex-b", 2, { section: "warmup", groupId: "g" });
    db.insert(workoutsTable)
      .values({ id: "w1", presetId: 101, status: "finished", startedAt: "2026-12-10T10:00:00Z" })
      .run();
    const got = await loadSuggestionRoutines();
    const pull = got.find(r => r.id === 101);
    const ids = got.map(r => r.id);
    expect(ids).not.toContain(102);
    expect(ids).not.toContain(103);
    expect(ids).not.toContain(104);
    expect(pull).toEqual({
      id: 101,
      title: "Pull",
      color: "#123456",
      trainedAt: "2026-12-10T10:00:00Z",
      rows: expect.arrayContaining([
        { exerciseId: "ex-a", section: "main", sets: 3, groupId: null },
        { exerciseId: "ex-b", section: "warmup", sets: 2, groupId: "g" },
      ]),
    });
  });
});

// Typed, not `as const`: a readonly [] doesn't fit ExerciseInput's arrays and tsc stops (TS4104)
const input: ExerciseInput = {
  name: "Ring row zz",
  kind: "reps",
  perSide: false,
  loadStyle: "bodyweight",
  pattern: "horizontal_pull",
  areas: [],
  muscles: { primary: [], secondary: [] },
  gluteParts: [],
  equipment: null,
  level: null,
};
const rowsOf = (presetId: number) =>
  db.select().from(templateItemsTable).where(eq(templateItemsTable.presetId, presetId)).all();

describe("addSuggestedSets", () => {
  it("adds a main row at the end with the start setup and n sets, and undo takes it out", async () => {
    const ex = await createExercise({ ...input });
    preset(201, "Pull");
    item(201, "other", 3); // position 0, main
    const undo = await addSuggestedSets(201, ex.id, 4);
    const added = rowsOf(201).find(r => r.exerciseId === ex.id)!;
    expect(added).toMatchObject({
      section: "main",
      position: 1,
      sets: 4,
      supersetGroup: null,
      note: null,
      timed: false,
    });
    // No history and no other routine: startSetup's 8-12 default
    expect([added.targetMin, added.targetMax]).toEqual([8, 12]);
    expect(undo).toEqual({ kind: "added", id: added.id });
    undoSuggestedSets(undo);
    expect(rowsOf(201).some(r => r.exerciseId === ex.id)).toBe(false);
  });

  it("raises the sets of a plain row, and undo puts the old count back", async () => {
    const ex = await createExercise({ ...input });
    preset(202, "Pull");
    item(202, ex.id, 3);
    const undo = await addSuggestedSets(202, ex.id, 2);
    expect(rowsOf(202)).toHaveLength(1);
    expect(rowsOf(202)[0].sets).toBe(5);
    undoSuggestedSets(undo);
    expect(rowsOf(202)[0].sets).toBe(3);
  });

  it("adds a new row when the exercise is only in a group or the warm-up", async () => {
    const ex = await createExercise({ ...input });
    preset(203, "Pull");
    db.insert(templateItemsTable)
      .values({
        id: "g-row",
        presetId: 203,
        exerciseId: ex.id,
        position: 0,
        section: "main",
        sets: 3,
        groupId: "g1",
      })
      .run();
    db.insert(templateItemsTable)
      .values({
        id: "w-row",
        presetId: 203,
        exerciseId: ex.id,
        position: 0,
        section: "warmup",
        sets: 1,
      })
      .run();
    await addSuggestedSets(203, ex.id, 2);
    const rows = rowsOf(203);
    expect(rows.find(r => r.id === "g-row")?.sets).toBe(3);
    expect(rows.find(r => r.id === "w-row")?.sets).toBe(1);
    expect(
      rows.filter(r => r.exerciseId === ex.id && !r.groupId && r.section === "main")
    ).toHaveLength(1);
  });
});

describe("removeSuggestedSets", () => {
  it("lowers a plain row's sets, keeps at least 1, and undo puts the old count back", async () => {
    const ex = await createExercise({ ...input });
    preset(301, "Legs");
    item(301, ex.id, 5);
    const undo = await removeSuggestedSets(301, ex.id, 3);
    expect(rowsOf(301)[0].sets).toBe(2);
    undoSuggestedSets(undo!);
    expect(rowsOf(301)[0].sets).toBe(5);
    await removeSuggestedSets(301, ex.id, 9);
    expect(rowsOf(301)[0].sets).toBe(1);
  });

  it("does nothing without a plain row or with a single set left", async () => {
    const ex = await createExercise({ ...input });
    preset(302, "Legs");
    item(302, ex.id, 1);
    expect(await removeSuggestedSets(302, ex.id, 2)).toBeNull();
    expect(await removeSuggestedSets(302, "missing", 2)).toBeNull();
    expect(rowsOf(302)[0].sets).toBe(1);
  });
});
