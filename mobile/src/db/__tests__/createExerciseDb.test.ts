import { describe, expect, it, jest } from "@jest/globals";
import { eq } from "drizzle-orm";
import { db } from "../../../app/_layout";
import { deleteImageFile } from "../exerciseImages";
import { createExercise, removeExercise, type ExerciseInput } from "../exercises";
import { exercisesTable } from "../schema";
import type { NumberSetting } from "../../workout/settings";

// The app's database, swapped for an in-memory one with every migration run
jest.mock("../../../app/_layout", () => ({ db: require("../testing/memoryDb").memoryDb() }));
jest.mock("../../sync/upload", () => ({ markDataChanged: () => {} }));
jest.mock("expo-crypto", () => ({ randomUUID: () => require("crypto").randomUUID() }));
// The photo files live on the phone; here only which file goes is checked
jest.mock("../exerciseImages", () => ({ deleteImageFile: jest.fn() }));

const input: ExerciseInput = {
  name: "Ring dip",
  kind: "reps",
  perSide: false,
  loadStyle: "bodyweight",
  pattern: "vertical_push",
  areas: [],
  muscles: { primary: [], secondary: [] },
  gluteParts: [],
  equipment: null,
  level: null,
};

const stored = (id: string) =>
  db.select().from(exercisesTable).where(eq(exercisesTable.id, id)).get();

describe("createExercise", () => {
  it("stores the photo picked while creating", async () => {
    const row = await createExercise(input, "new-123.jpg");
    expect(row.image).toBe("new-123.jpg");
    expect(stored(row.id)?.image).toBe("new-123.jpg");
  });

  it("has no photo without one", async () => {
    const row = await createExercise(input);
    expect(stored(row.id)?.image).toBeNull();
  });

  it("stores settings only when given", async () => {
    const notch: NumberSetting = {
      id: "notch",
      name: "Notch",
      type: "number",
      unit: "notch",
      step: 1,
      harder: "higher",
    };
    const withSettings = await createExercise({ ...input, settings: [notch] });
    expect(stored(withSettings.id)?.settings).toBe(JSON.stringify([notch]));
    const without = await createExercise(input);
    expect(stored(without.id)?.settings).toBeNull();
  });
});

describe("removeExercise", () => {
  it("deletes the photo copy along with an exercise that has no history", async () => {
    const row = await createExercise(input, "new-456.jpg");
    expect(await removeExercise(row.id)).toBe("deleted");
    expect(stored(row.id)).toBeUndefined();
    expect(deleteImageFile).toHaveBeenCalledWith("new-456.jpg");
  });
});
