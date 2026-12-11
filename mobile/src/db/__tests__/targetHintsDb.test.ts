import { describe, expect, it, jest } from "@jest/globals";
import { eq } from "drizzle-orm";
import { db } from "../../../app/_layout";
import {
  applyTargetInWorkout,
  keepTargetHint,
  loadTargetHints,
  undoUsedTarget,
} from "../targetHints";
import { restoreTemplateItems, updateTemplateItem } from "../templates";
import {
  exercisesTable,
  presetsTable,
  templateItemsTable,
  workoutExercisesTable,
  workoutsTable,
} from "../schema";

// The app's database, swapped for an in-memory one with every migration run
jest.mock("../../../app/_layout", () => ({ db: require("../testing/memoryDb").memoryDb() }));
jest.mock("../../sync/upload", () => ({ markDataChanged: () => {} }));
jest.mock("expo-crypto", () => ({ randomUUID: () => require("crypto").randomUUID() }));

const PUSH = 1;
const PULL = 2;
const item = (id: string) =>
  db.select().from(templateItemsTable).where(eq(templateItemsTable.id, id)).get()!;

describe("a target changed in one routine", () => {
  it("is stamped by the trigger, offered in the other routine, and Keep hides it", async () => {
    db.insert(exercisesTable)
      .values({ id: "glide", name: "Nerve glide", kind: "reps", pattern: "arms" })
      .run();
    db.insert(presetsTable)
      .values([
        { id: PUSH, title: "Push", color: "#fff" },
        { id: PULL, title: "Pull", color: "#fff" },
      ])
      .run();
    const row = { exerciseId: "glide", position: 0, sets: 2, targetMin: 6, targetMax: 6 };
    db.insert(templateItemsTable)
      .values([
        { ...row, id: "push-glide", presetId: PUSH },
        { ...row, id: "pull-glide", presetId: PULL },
      ])
      .run();

    // Nothing changed yet: no stamps, no hints
    expect(item("push-glide").targetChangedAt).toBe(null);
    expect(loadTargetHints(PULL)).toEqual([]);

    // A write that leaves the target alone doesn't stamp
    await updateTemplateItem("push-glide", { restSec: 60 });
    expect(item("push-glide").targetChangedAt).toBe(null);

    await updateTemplateItem("push-glide", { targetMin: 20, targetMax: 20 });
    const stamp = item("push-glide").targetChangedAt;
    expect(stamp).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/);

    const [hint] = loadTargetHints(PULL);
    expect(hint).toMatchObject({
      itemId: "pull-glide",
      hint: { presetTitle: "Push", targetMin: 20, direction: "up", changedAt: stamp },
    });
    // Push itself is the newer one: nothing to offer there
    expect(loadTargetHints(PUSH)).toEqual([]);

    keepTargetHint("pull-glide", hint.hint);
    expect(loadTargetHints(PULL)).toEqual([]);
  });

  it("an archived routine's change isn't offered", () => {
    db.update(presetsTable).set({ archived: true }).where(eq(presetsTable.id, PUSH)).run();
    db.update(templateItemsTable)
      .set({ targetHintSeenAt: null })
      .where(eq(templateItemsTable.id, "pull-glide"))
      .run();
    expect(loadTargetHints(PULL)).toEqual([]);
    db.update(presetsTable).set({ archived: false }).where(eq(presetsTable.id, PUSH)).run();
    expect(loadTargetHints(PULL)).toHaveLength(1);
  });

  it("Use in a workout updates today and the routine; Undo puts both back with the old stamp", () => {
    db.insert(workoutsTable)
      .values({ id: "w", status: "active", startedAt: "2026-12-09T08:00:00.000Z", presetId: PULL })
      .run();
    db.insert(workoutExercisesTable)
      .values({
        id: "we",
        workoutId: "w",
        exerciseId: "glide",
        position: 0,
        plannedSets: 2,
        status: "planned",
        targetMin: 6,
        targetMax: 6,
      })
      .run();
    const we = db.select().from(workoutExercisesTable).get()!;
    const before = item("pull-glide");
    const [{ hint }] = loadTargetHints(PULL);

    const used = applyTargetInWorkout(we, "pull-glide", hint, "[]")!;
    expect(db.select().from(workoutExercisesTable).get()).toMatchObject({
      targetMin: 20,
      targetMax: 20,
      plannedDrafts: "[]",
    });
    expect(item("pull-glide")).toMatchObject({ targetMin: 20, targetMax: 20 });
    expect(item("pull-glide").targetChangedAt).not.toBe(before.targetChangedAt);
    expect(loadTargetHints(PULL)).toEqual([]);

    undoUsedTarget(used);
    expect(db.select().from(workoutExercisesTable).get()).toMatchObject({
      targetMin: 6,
      targetMax: 6,
      plannedDrafts: null,
    });
    expect(item("pull-glide")).toEqual(before);
    expect(loadTargetHints(PULL)).toHaveLength(1);
  });

  it("a routine Undo that brings back the old row keeps its old stamp", async () => {
    const before = item("push-glide");
    await updateTemplateItem("push-glide", { targetMin: 25, targetMax: 25 });
    restoreTemplateItems([before]);
    expect(item("push-glide")).toEqual(before);
  });
});

describe("a timed row's target hints", () => {
  it("a timed row in another routine gives no hint to an untimed one", () => {
    db.insert(exercisesTable)
      .values({ id: "hip", name: "Hip opener", kind: "reps", pattern: "legs" })
      .run();
    db.insert(presetsTable)
      .values([
        { id: 11, title: "Legs A", color: "#fff" },
        { id: 12, title: "Legs B", color: "#fff" },
      ])
      .run();
    const row = {
      exerciseId: "hip",
      position: 0,
      sets: 2,
      section: "warmup",
      targetMin: 6,
      targetMax: 6,
    };
    db.insert(templateItemsTable)
      .values([
        { ...row, id: "a-hip", presetId: 11 },
        { ...row, id: "b-hip", presetId: 12 },
      ])
      .run();
    // Control: untimed on both sides, the newer target is offered
    db.update(templateItemsTable)
      .set({ targetMin: 20, targetMax: 20 })
      .where(eq(templateItemsTable.id, "a-hip"))
      .run();
    expect(loadTargetHints(12)).toHaveLength(1);
    // Only the other routine's item is timed: its seconds aren't this item's reps
    db.update(templateItemsTable)
      .set({ timed: true })
      .where(eq(templateItemsTable.id, "a-hip"))
      .run();
    expect(loadTargetHints(12)).toEqual([]);
  });
});
