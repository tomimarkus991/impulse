import { describe, expect, it, jest } from "@jest/globals";
import { asc, eq } from "drizzle-orm";
import { db } from "../../../app/_layout";
import { createExercise, type ExerciseInput } from "../exercises";
import { saveGeneratedPreset, startGeneratedWorkout } from "../generatedWorkout";
import { presetsTable, templateItemsTable, workoutExercisesTable, workoutsTable } from "../schema";
import type { GenRow } from "../../workout/generate";

// The app's database, swapped for an in-memory one with every migration run
jest.mock("../../../app/_layout", () => ({ db: require("../testing/memoryDb").memoryDb() }));
jest.mock("../../sync/upload", () => ({ markDataChanged: () => {} }));
// Starting now reschedules notifications, which have no native module here
jest.mock("../../data/onDataChanged", () => ({ onDataChanged: () => {} }));
jest.mock("expo-crypto", () => ({ randomUUID: () => require("crypto").randomUUID() }));
jest.mock("../../settings/profile", () => ({ getPlace: () => null }));

const input: ExerciseInput = {
  name: "Squat gw",
  kind: "reps",
  perSide: false,
  loadStyle: "bodyweight",
  pattern: "legs",
  areas: [],
  muscles: { primary: [], secondary: [] },
  gluteParts: [],
  equipment: null,
  level: null,
};

const row = (id: string, extra: Partial<GenRow> = {}): GenRow => ({
  id,
  name: id,
  pattern: "legs",
  group: "legs",
  kind: "reps",
  sets: 3,
  targetMin: 8,
  targetMax: 10,
  restSec: 90,
  fromHistory: false,
  ...extra,
});

const presets = () => db.select().from(presetsTable).all();

describe("saveGeneratedPreset", () => {
  it("makes a routine with the rows as Main, in order", async () => {
    const a = await createExercise({ ...input, name: "Squat a" });
    const b = await createExercise({ ...input, name: "Plank b", kind: "time", pattern: "core" });
    const preset = await saveGeneratedPreset(presets(), "Legs and core", [
      row(a.id),
      row(b.id, { kind: "time", targetMin: 30, targetMax: 30, sets: 4 }),
    ]);
    expect(preset).toMatchObject({ title: "Legs and core", archived: false });
    const items = db
      .select()
      .from(templateItemsTable)
      .where(eq(templateItemsTable.presetId, preset.id))
      .orderBy(asc(templateItemsTable.position))
      .all();
    expect(items.map(i => [i.exerciseId, i.section, i.sets, i.targetMin, i.targetMax])).toEqual([
      [a.id, "main", 3, 8, 10],
      [b.id, "main", 4, 30, 30],
    ]);
  });
});

describe("startGeneratedWorkout", () => {
  it("starts the rows in an archived routine, out of the preset lists", async () => {
    const a = await createExercise({ ...input, name: "Squat c" });
    const id = await startGeneratedWorkout(presets(), "Legs", [row(a.id)], null);
    const workout = db.select().from(workoutsTable).where(eq(workoutsTable.id, id)).get()!;
    expect(workout.status).toBe("active");
    const preset = presets().find(p => p.id === workout.presetId)!;
    expect(preset).toMatchObject({ title: "Legs", archived: true, pinned: false });
    const rows = db
      .select()
      .from(workoutExercisesTable)
      .where(eq(workoutExercisesTable.workoutId, id))
      .all();
    expect(rows.map(r => r.exerciseId)).toEqual([a.id]);
  });

  it("starts a preset already saved as it is", async () => {
    const a = await createExercise({ ...input, name: "Squat d" });
    const saved = await saveGeneratedPreset(presets(), "Saved", [row(a.id)]);
    const before = presets().length;
    const id = await startGeneratedWorkout(presets(), "Saved", [row(a.id)], saved);
    const workout = db.select().from(workoutsTable).where(eq(workoutsTable.id, id)).get()!;
    expect(workout.presetId).toBe(saved.id);
    expect(presets()).toHaveLength(before);
  });
});
