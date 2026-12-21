import { describe, expect, it, jest } from "@jest/globals";
import { eq } from "drizzle-orm";
import { db } from "../../../app/_layout";
import { createExercise, type ExerciseInput } from "../exercises";
import { exercisesTable } from "../schema";

// The app's database, swapped for an in-memory one with every migration run
jest.mock("../../../app/_layout", () => ({ db: require("../testing/memoryDb").memoryDb() }));
jest.mock("../../sync/upload", () => ({ markDataChanged: () => {} }));
jest.mock("expo-crypto", () => ({ randomUUID: () => require("crypto").randomUUID() }));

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
});
