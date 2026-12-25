import { describe, expect, it, jest } from "@jest/globals";
import { eq } from "drizzle-orm";
import { db } from "../../../app/_layout";
import { createExercise, type ExerciseInput } from "../exercises";
import { startNextWorkout } from "../nextWorkout";
import { presetsTable, templateItemsTable, workoutExercisesTable } from "../schema";

// The app's database, swapped for an in-memory one with every migration run
jest.mock("../../../app/_layout", () => ({ db: require("../testing/memoryDb").memoryDb() }));
jest.mock("../../sync/upload", () => ({ markDataChanged: () => {} }));
// Starting now reschedules notifications, which have no native module here
jest.mock("../../data/onDataChanged", () => ({ onDataChanged: () => {} }));
jest.mock("expo-crypto", () => ({ randomUUID: () => require("crypto").randomUUID() }));

// Typed, not `as const`: a readonly [] doesn't fit ExerciseInput's arrays
const input: ExerciseInput = {
  name: "Ring row nw",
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
const pick = (id: string, sets: number) => ({
  id,
  name: id,
  pattern: "horizontal_pull",
  sets,
  lastDone: null,
});

describe("startNextWorkout", () => {
  it("starts the routine and adds the picks to the end of Main, leaving the routine as it is", async () => {
    const a = await createExercise({ ...input, name: "Row a" });
    const b = await createExercise({ ...input, name: "Row b" });
    db.insert(presetsTable).values({ id: 301, title: "Pull", color: "#fff" }).run();
    db.insert(templateItemsTable)
      .values({ id: "t1", presetId: 301, exerciseId: a.id, position: 0, section: "main", sets: 3 })
      .run();

    const id = await startNextWorkout(301, [pick(a.id, 4), pick(b.id, 2)]);

    const rows = db
      .select()
      .from(workoutExercisesTable)
      .where(eq(workoutExercisesTable.workoutId, id!))
      .all()
      .sort((x, y) => x.position - y.position);
    // The routine's row keeps its 3 sets; the new one goes after it with the suggested 2
    expect(rows.map(r => [r.exerciseId, r.plannedSets, r.position])).toEqual([
      [a.id, 3, 0],
      [b.id, 2, 1],
    ]);
    expect(rows[1].status).toBe("added");
    const template = db
      .select()
      .from(templateItemsTable)
      .where(eq(templateItemsTable.presetId, 301))
      .all();
    expect(template).toHaveLength(1);
  });

  it("is null for an archived routine", async () => {
    db.insert(presetsTable).values({ id: 302, title: "Old", color: "#fff", archived: true }).run();
    expect(await startNextWorkout(302, [])).toBeNull();
  });
});
