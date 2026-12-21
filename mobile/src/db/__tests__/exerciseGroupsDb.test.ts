import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { asc, eq } from "drizzle-orm";
import { db } from "../../../app/_layout";
import {
  addGroupItems,
  addGroupToRoutines,
  createGroup,
  createGroupFromRows,
  deleteGroup,
  groupOverlaps,
  loadGroup,
  loadGroups,
  removeGroupFromRoutine,
  removeGroupItem,
  renameGroup,
  reorderGroupItems,
  saveGroupItems,
  setGroupSection,
  updateGroupItem,
  updateGroupItemForRow,
  updateGroupItems,
  updateRoutineRow,
} from "../exerciseGroups";
import { removeExercise } from "../exercises";
import {
  applyTargetInRoutine,
  applyTargetInWorkout,
  keepTargetHint,
  undoUsedTarget,
} from "../targetHints";
import { makeSectionTimed, setTimedSeconds } from "../warmupTimer";
import { applyTemplateChanges } from "../workoutSession";
import {
  exerciseGroupItemTable,
  exerciseGroupTable,
  exercisesTable,
  presetsTable,
  templateItemsTable,
  workoutExercisesTable,
  workoutsTable,
} from "../schema";
import type { SessionDetail } from "../workoutSession";

// The app's database, swapped for an in-memory one with every migration run
jest.mock("../../../app/_layout", () => ({ db: require("../testing/memoryDb").memoryDb() }));
jest.mock("../../sync/upload", () => ({ markDataChanged: () => {} }));
jest.mock("expo-crypto", () => ({ randomUUID: () => require("crypto").randomUUID() }));

const PUSH = 1;
const PULL = 2;
const LEGS = 3;

/** A routine's rows in order (section, then position), as the editor shows them */
const routine = (presetId: number) => {
  const order = { warmup: 0, main: 1, accessory: 2 } as Record<string, number>;
  return db
    .select()
    .from(templateItemsTable)
    .where(eq(templateItemsTable.presetId, presetId))
    .orderBy(asc(templateItemsTable.position))
    .all()
    .sort((a, b) => order[a.section] - order[b.section] || a.position - b.position);
};
const names = (presetId: number) => routine(presetId).map(r => `${r.section}:${r.exerciseId}`);
const groupItems = (groupId: string) =>
  db
    .select()
    .from(exerciseGroupItemTable)
    .where(eq(exerciseGroupItemTable.groupId, groupId))
    .orderBy(asc(exerciseGroupItemTable.position))
    .all();

const planned = (
  exerciseId: string,
  more: Partial<Parameters<typeof addGroupItems>[1][0]> = {}
) => ({
  exerciseId,
  sets: 2,
  targetMin: 10,
  targetMax: 10,
  restSec: 30,
  note: null,
  supersetGroup: null,
  timed: false,
  ...more,
});

const plain = (
  presetId: number,
  id: string,
  exerciseId: string,
  section: string,
  position: number,
  more: Partial<typeof templateItemsTable.$inferInsert> = {}
) => ({
  id,
  presetId,
  exerciseId,
  section,
  position,
  sets: 3,
  targetMin: 8,
  targetMax: 8,
  ...more,
});

beforeEach(() => {
  for (const t of [
    templateItemsTable,
    exerciseGroupItemTable,
    exerciseGroupTable,
    workoutExercisesTable,
    workoutsTable,
    presetsTable,
    exercisesTable,
  ])
    db.delete(t).run();
  db.insert(exercisesTable)
    .values(
      ["bench", "row", "glide", "clam", "bridge", "dips", "curl", "squat"].map(id => ({
        id,
        name: id,
        kind: "reps",
        pattern: "arms",
      }))
    )
    .run();
  db.insert(presetsTable)
    .values([
      { id: PUSH, title: "Push", color: "#fff" },
      { id: PULL, title: "Pull", color: "#fff" },
      { id: LEGS, title: "Legs", color: "#fff" },
    ])
    .run();
  db.insert(templateItemsTable)
    .values([
      plain(PUSH, "p-bench", "bench", "main", 0),
      plain(PUSH, "p-dips", "dips", "accessory", 0),
      plain(PUSH, "p-curl", "curl", "accessory", 1),
      plain(PULL, "l-row", "row", "main", 0),
      plain(PULL, "l-curl", "curl", "accessory", 0),
    ])
    .run();
});

/** Physio (glide, clam) in Push after dips, and at the end of Pull's accessories */
const physioInTwo = () => {
  const groupId = createGroup("Physio", "accessory", [planned("glide"), planned("clam")]);
  addGroupToRoutines(groupId, [PUSH, PULL]);
  // Push: move dips/curl so the block sits between them, as the editor would after a drag
  const push = routine(PUSH);
  const order = ["p-dips", ...push.filter(r => r.groupId).map(r => r.id), "p-curl"];
  order.forEach((id, position) =>
    db.update(templateItemsTable).set({ position }).where(eq(templateItemsTable.id, id)).run()
  );
  return groupId;
};

describe("creating a group", () => {
  it("from scratch: Accessory by default, no routines", () => {
    const groupId = createGroup("Physio");
    expect(loadGroup(groupId)).toMatchObject({
      group: { name: "Physio", section: "accessory" },
      items: [],
      routines: [],
    });
  });

  it("from selected routine rows: takes their section, the rows become the first block in place", () => {
    db.insert(templateItemsTable)
      .values([
        plain(LEGS, "g-squat", "squat", "main", 0),
        plain(LEGS, "g-glide", "glide", "main", 1, { loadKg: 5, bands: '[["red"]]' }),
        plain(LEGS, "g-bench", "bench", "main", 2),
        plain(LEGS, "g-clam", "clam", "main", 3),
      ])
      .run();
    const groupId = createGroupFromRows("Physio", ["g-clam", "g-glide"]);

    expect(loadGroup(groupId)!.group.section).toBe("main");
    expect(groupItems(groupId).map(i => i.exerciseId)).toEqual(["glide", "clam"]);
    // The block sits where its first row was; kg and bands stay on the row
    expect(names(LEGS)).toEqual(["main:squat", "main:glide", "main:clam", "main:bench"]);
    const glide = routine(LEGS).find(r => r.id === "g-glide")!;
    expect(glide).toMatchObject({ groupId, loadKg: 5, bands: '[["red"]]' });
    expect(glide.groupItemId).toBe(groupItems(groupId)[0].id);
  });

  it("refuses rows from two sections", () => {
    expect(() => createGroupFromRows("Mixed", ["p-bench", "p-dips"])).toThrow();
  });
});

describe("adding to routines", () => {
  it("puts the rows at the end of the group's section, and adding twice does nothing", () => {
    const groupId = createGroup("Physio", "accessory", [planned("glide"), planned("clam")]);
    expect(addGroupToRoutines(groupId, [PUSH, PULL])).toEqual([PUSH, PULL]);
    expect(names(PUSH)).toEqual([
      "main:bench",
      "accessory:dips",
      "accessory:curl",
      "accessory:glide",
      "accessory:clam",
    ]);
    expect(addGroupToRoutines(groupId, [PUSH, LEGS])).toEqual([LEGS]);
    expect(routine(PUSH)).toHaveLength(5);
    expect(names(LEGS)).toEqual(["accessory:glide", "accessory:clam"]);
    expect(loadGroup(groupId)!.routines.map(r => r.id)).toEqual([PUSH, PULL, LEGS]);
  });

  /** Push: curl in accessories with kg, dips moved to main and again in warm-up; Arms: dips, curl, clam */
  const armsOverPush = () => {
    db.update(templateItemsTable)
      .set({ loadKg: 5, stepSeenAt: "2026-12-01T08:00:00.000Z" })
      .where(eq(templateItemsTable.id, "p-curl"))
      .run();
    db.insert(templateItemsTable)
      .values(plain(PUSH, "p-warm-dips", "dips", "warmup", 0))
      .run();
    db.update(templateItemsTable)
      .set({ section: "main", position: 1 })
      .where(eq(templateItemsTable.id, "p-dips"))
      .run();
    return createGroup("Arms", "accessory", [planned("dips"), planned("curl"), planned("clam")]);
  };

  it("groupOverlaps lists what each routine already has in the group's section", () => {
    const groupId = armsOverPush();
    // Push's dips are in main and warm-up, so only curl; Pull has curl; Legs has none
    expect(groupOverlaps(groupId, [PUSH, PULL, LEGS, PUSH])).toEqual([
      { presetId: PUSH, title: "Push", exercises: ["curl"] },
      { presetId: PULL, title: "Pull", exercises: ["curl"] },
    ]);
    // A routine that has the group already isn't asked about
    addGroupToRoutines(groupId, [PULL]);
    expect(groupOverlaps(groupId, [PUSH, PULL])).toEqual([
      { presetId: PUSH, title: "Push", exercises: ["curl"] },
    ]);
  });

  it("with adopt, takes in the routine's own rows of its exercises in its section", () => {
    const groupId = armsOverPush();
    addGroupToRoutines(groupId, [PUSH], { adopt: true });

    // Dips in main and in warm-up stay; curl moves into the block with its kg and stamp
    expect(names(PUSH)).toEqual([
      "warmup:dips",
      "main:bench",
      "main:dips",
      "accessory:dips",
      "accessory:curl",
      "accessory:clam",
    ]);
    expect(routine(PUSH).filter(r => r.exerciseId === "curl")).toEqual([
      expect.objectContaining({
        id: "p-curl",
        groupId,
        sets: 2,
        targetMin: 10,
        loadKg: 5,
        stepSeenAt: "2026-12-01T08:00:00.000Z",
      }),
    ]);
    expect(
      routine(PUSH)
        .filter(r => r.groupId)
        .map(r => r.position)
    ).toEqual([0, 1, 2]);
  });

  it("without adopt (Keep both), the routine's own row stays as it was beside the group's", () => {
    const groupId = armsOverPush();
    addGroupToRoutines(groupId, [PUSH]);
    expect(names(PUSH).filter(n => n.startsWith("accessory"))).toEqual([
      "accessory:curl",
      "accessory:dips",
      "accessory:curl",
      "accessory:clam",
    ]);
    expect(routine(PUSH).find(r => r.id === "p-curl")).toMatchObject({
      groupId: null,
      sets: 3,
      targetMin: 8,
      loadKg: 5,
    });
  });
});

describe("editing a group", () => {
  it("reaches every routine, the block keeps its place and the rows around it don't move", () => {
    const groupId = physioInTwo();
    const [glide] = groupItems(groupId);
    updateGroupItem(glide.id, { sets: 4, targetMin: 12, targetMax: 15, restSec: 45, note: "slow" });
    addGroupItems(groupId, [planned("bridge")]);

    expect(names(PUSH)).toEqual([
      "main:bench",
      "accessory:dips",
      "accessory:glide",
      "accessory:clam",
      "accessory:bridge",
      "accessory:curl",
    ]);
    expect(names(PULL)).toEqual([
      "main:row",
      "accessory:curl",
      "accessory:glide",
      "accessory:clam",
      "accessory:bridge",
    ]);
    for (const presetId of [PUSH, PULL])
      expect(routine(presetId).find(r => r.exerciseId === "glide")).toMatchObject({
        sets: 4,
        targetMin: 12,
        targetMax: 15,
        restSec: 45,
        note: "slow",
      });
    // The plain rows keep their own values
    expect(routine(PUSH).find(r => r.id === "p-curl")).toMatchObject({ sets: 3, position: 4 });
  });

  it("bulk-edits several rows at once and every routine gets them", () => {
    const groupId = physioInTwo();
    const [glide, clam] = groupItems(groupId);
    updateGroupItems([
      { id: glide.id, patch: { sets: 2, restSec: 30 } },
      { id: clam.id, patch: { sets: 2, restSec: 30 } },
    ]);
    for (const presetId of [PUSH, PULL])
      for (const exerciseId of ["glide", "clam"])
        expect(routine(presetId).find(r => r.exerciseId === exerciseId)).toMatchObject({
          sets: 2,
          restSec: 30,
        });
  });

  it("keeps kg and bands on rows through a reorder; a new row starts with none", () => {
    const groupId = physioInTwo();
    const pushClam = routine(PUSH).find(r => r.exerciseId === "clam")!;
    updateRoutineRow(pushClam.id, { loadKg: 7.5, bands: '[["blue"]]' });
    const [glide, clam] = groupItems(groupId);
    reorderGroupItems(groupId, [clam.id, glide.id]);
    addGroupItems(groupId, [planned("bridge")]);

    expect(names(PUSH).filter(n => n.startsWith("accessory"))).toEqual([
      "accessory:dips",
      "accessory:clam",
      "accessory:glide",
      "accessory:bridge",
      "accessory:curl",
    ]);
    const rows = routine(PUSH);
    expect(rows.find(r => r.exerciseId === "clam")).toMatchObject({
      id: pushClam.id,
      loadKg: 7.5,
      bands: '[["blue"]]',
    });
    expect(rows.find(r => r.exerciseId === "bridge")).toMatchObject({ loadKg: null, bands: null });
    // Pull's clam had no kg: it doesn't get Push's
    expect(routine(PULL).find(r => r.exerciseId === "clam")!.loadKg).toBe(null);
  });

  it("keeps each row's kg when the group has the same exercise twice", () => {
    const groupId = createGroup("Glides", "main", [planned("glide"), planned("glide")]);
    addGroupToRoutines(groupId, [LEGS]);
    const [first, second] = routine(LEGS);
    updateRoutineRow(first.id, { loadKg: 2 });
    updateRoutineRow(second.id, { loadKg: 4 });
    const [a, b] = groupItems(groupId);
    reorderGroupItems(groupId, [b.id, a.id]);
    expect(routine(LEGS).map(r => [r.id, r.loadKg])).toEqual([
      [second.id, 4],
      [first.id, 2],
    ]);
  });

  it("removing an exercise removes its row everywhere", () => {
    const groupId = physioInTwo();
    removeGroupItem(groupItems(groupId)[0].id);
    expect(names(PULL)).toEqual(["main:row", "accessory:curl", "accessory:clam"]);
    expect(names(PUSH)).toEqual([
      "main:bench",
      "accessory:dips",
      "accessory:clam",
      "accessory:curl",
    ]);
  });

  it("saveGroupItems sets the whole list: kept, changed, added and dropped", () => {
    const groupId = physioInTwo();
    const [glide] = groupItems(groupId);
    saveGroupItems(groupId, [
      planned("bridge"),
      { ...planned("glide", { sets: 5 }), id: glide.id },
    ]);
    expect(names(PULL).slice(2)).toEqual(["accessory:bridge", "accessory:glide"]);
    expect(routine(PULL).find(r => r.exerciseId === "glide")!.sets).toBe(5);
  });

  it("a superset inside the group gets a letter free in each routine", () => {
    // Pull has its own superset A
    db.update(templateItemsTable)
      .set({ supersetGroup: "A" })
      .where(eq(templateItemsTable.presetId, PULL))
      .run();
    const groupId = createGroup("Physio", "accessory", [
      planned("glide", { supersetGroup: "A" }),
      planned("clam", { supersetGroup: "A" }),
    ]);
    addGroupToRoutines(groupId, [PUSH, PULL]);
    const letters = (presetId: number) =>
      routine(presetId)
        .filter(r => r.groupId)
        .map(r => r.supersetGroup);
    expect(letters(PUSH)).toEqual(["A", "A"]);
    expect(letters(PULL)).toEqual(["B", "B"]);
    expect(routine(PULL).find(r => r.id === "l-row")!.supersetGroup).toBe("A");
  });

  it("renames, and a new section moves the block to the end of that section", () => {
    const groupId = physioInTwo();
    renameGroup(groupId, "Knee rehab");
    setGroupSection(groupId, "warmup");
    expect(loadGroup(groupId)!.group).toMatchObject({ name: "Knee rehab", section: "warmup" });
    expect(names(PUSH)).toEqual([
      "warmup:glide",
      "warmup:clam",
      "main:bench",
      "accessory:dips",
      "accessory:curl",
    ]);
    // Warm-up has no rest
    expect(
      routine(PUSH)
        .filter(r => r.groupId)
        .map(r => r.restSec)
    ).toEqual([null, null]);
    expect(routine(PUSH).find(r => r.id === "p-curl")!.position).toBe(1);
  });
});

describe("removing and deleting", () => {
  it("remove from a routine removes the block there only", () => {
    const groupId = physioInTwo();
    removeGroupFromRoutine(groupId, PUSH);
    expect(names(PUSH)).toEqual(["main:bench", "accessory:dips", "accessory:curl"]);
    expect(routine(PULL)).toHaveLength(4);
    expect(loadGroup(groupId)!.routines.map(r => r.id)).toEqual([PULL]);
  });

  it("deleting a group leaves its rows as plain rows everywhere", () => {
    const groupId = physioInTwo();
    deleteGroup(groupId);
    expect(loadGroup(groupId)).toBe(null);
    expect(groupItems(groupId)).toEqual([]);
    for (const presetId of [PUSH, PULL]) {
      expect(routine(presetId)).toHaveLength(presetId === PUSH ? 5 : 4);
      expect(routine(presetId).every(r => r.groupId == null && r.groupItemId == null)).toBe(true);
    }
  });

  it("a deleted exercise leaves the group; an archived one stays", async () => {
    const groupId = physioInTwo();
    expect(await removeExercise("glide")).toBe("deleted");
    expect(groupItems(groupId).map(i => i.exerciseId)).toEqual(["clam"]);

    db.insert(workoutsTable)
      .values({ id: "w", status: "finished", startedAt: "2026-12-01T08:00:00.000Z" })
      .run();
    db.insert(workoutExercisesTable)
      .values({ id: "we", workoutId: "w", exerciseId: "clam", position: 0, status: "planned" })
      .run();
    expect(await removeExercise("clam")).toBe("archived");
    expect(groupItems(groupId).map(i => i.exerciseId)).toEqual(["clam"]);
  });
});

describe("reads", () => {
  it("lists groups with their exercises and how many routines use them", () => {
    const groupId = physioInTwo();
    createGroup("Empty");
    db.update(presetsTable).set({ archived: true }).where(eq(presetsTable.id, PULL)).run();
    expect(loadGroups()).toEqual([
      {
        id: expect.any(String),
        name: "Empty",
        section: "accessory",
        exerciseIds: [],
        routineCount: 0,
      },
      {
        id: groupId,
        name: "Physio",
        section: "accessory",
        exerciseIds: ["glide", "clam"],
        routineCount: 1,
      },
    ]);
    expect(loadGroup(groupId)!.routines.map(r => r.title)).toEqual(["Push"]);
  });
});

describe("other writers of a group row", () => {
  it("updateGroupItemForRow edits the group; a plain row is left to the caller", () => {
    const groupId = physioInTwo();
    const pushGlide = routine(PUSH).find(r => r.exerciseId === "glide")!;
    expect(updateGroupItemForRow(pushGlide.id, { exerciseId: "bridge", sets: 5 })).toBe(true);
    expect(routine(PULL).find(r => r.groupId === groupId)).toMatchObject({
      exerciseId: "bridge",
      sets: 5,
    });
    expect(updateGroupItemForRow("p-dips", { sets: 9 })).toBe(false);
    expect(routine(PUSH).find(r => r.id === "p-dips")!.sets).toBe(3);
  });

  it("updateRoutineRow sends planning fields to the group and kg to the row", () => {
    physioInTwo();
    const pushGlide = routine(PUSH).find(r => r.exerciseId === "glide")!;
    updateRoutineRow(pushGlide.id, { targetMin: 20, targetMax: 20, loadKg: 3 });
    expect(routine(PULL).find(r => r.exerciseId === "glide")).toMatchObject({
      targetMin: 20,
      loadKg: null,
    });
    expect(routine(PUSH).find(r => r.exerciseId === "glide")).toMatchObject({
      targetMin: 20,
      loadKg: 3,
    });
    // A plain row takes everything
    updateRoutineRow("p-dips", { sets: 5, loadKg: 10 });
    expect(routine(PUSH).find(r => r.id === "p-dips")).toMatchObject({ sets: 5, loadKg: 10 });
  });

  it("the finish page's sets change and remove reach the other routines; the block stays together", () => {
    physioInTwo();
    const push = routine(PUSH);
    const glide = push.find(r => r.exerciseId === "glide")!;
    const clam = push.find(r => r.exerciseId === "clam")!;
    const detail = {
      workout: { id: "w", presetId: PUSH },
      exercises: [],
    } as unknown as SessionDetail;
    applyTemplateChanges(detail, [
      {
        type: "sets",
        templateItemId: glide.id,
        exerciseId: "glide",
        from: 2,
        to: 4,
        checked: true,
      },
      // Today's order put dips after the block: the block keeps its own order
      {
        type: "order",
        moves: [],
        changes: [
          { id: clam.id, position: 0, section: "accessory", supersetGroup: null },
          { id: "p-dips", position: 1, section: "accessory", supersetGroup: null },
          { id: glide.id, position: 2, section: "accessory", supersetGroup: null },
          { id: "p-curl", position: 3, section: "accessory", supersetGroup: null },
        ],
        checked: true,
      },
    ]);
    expect(routine(PULL).find(r => r.exerciseId === "glide")!.sets).toBe(4);
    expect(names(PUSH).filter(n => n.startsWith("accessory"))).toEqual([
      "accessory:glide",
      "accessory:clam",
      "accessory:dips",
      "accessory:curl",
    ]);

    applyTemplateChanges(detail, [
      { type: "remove", templateItemId: clam.id, exerciseId: "clam", checked: true },
    ]);
    expect(names(PULL)).toEqual(["main:row", "accessory:curl", "accessory:glide"]);
  });

  it("a target hint's Use edits the group; Keep only stamps the row", () => {
    const groupId = physioInTwo();
    const pushGlide = routine(PUSH).find(r => r.exerciseId === "glide")!;
    const hint = {
      presetTitle: "Legs",
      targetMin: 25,
      targetMax: 25,
      changedAt: "2026-12-18T08:00:00.000Z",
      direction: "up" as const,
    };
    keepTargetHint(pushGlide.id, hint);
    expect(routine(PULL).find(r => r.exerciseId === "glide")!.targetHintSeenAt).toBe(null);

    applyTargetInRoutine(pushGlide.id, hint);
    expect(groupItems(groupId)[0]).toMatchObject({ targetMin: 25, targetMax: 25 });
    expect(routine(PULL).find(r => r.exerciseId === "glide")!.targetMin).toBe(25);
  });

  it("a target hint's Use in a workout edits the group, and Undo puts every routine back", () => {
    const groupId = physioInTwo();
    const pushGlide = routine(PUSH).find(r => r.exerciseId === "glide")!;
    const before = { push: routine(PUSH), pull: routine(PULL), items: groupItems(groupId) };
    db.insert(workoutsTable)
      .values({ id: "w2", status: "active", startedAt: "2026-12-18T08:00:00.000Z", presetId: PUSH })
      .run();
    db.insert(workoutExercisesTable)
      .values({ id: "we2", workoutId: "w2", exerciseId: "glide", position: 0, status: "planned" })
      .run();
    const we = { id: "we2", targetMin: 10, targetMax: 10, plannedDrafts: null };
    const hint = {
      presetTitle: "Legs",
      targetMin: 30,
      targetMax: 30,
      changedAt: "2026-12-18T08:00:00.000Z",
      direction: "up" as const,
    };
    const used = applyTargetInWorkout(we, pushGlide.id, hint, "[]")!;
    expect(routine(PULL).find(r => r.exerciseId === "glide")!.targetMin).toBe(30);
    undoUsedTarget(used);
    expect(routine(PUSH)).toEqual(before.push);
    expect(routine(PULL)).toEqual(before.pull);
    expect(groupItems(groupId)).toEqual(before.items);
  });

  it("the warm-up timer's seconds and Play on a group row reach the other routines", () => {
    const groupId = createGroup("Mobility", "warmup", [planned("glide", { restSec: null })]);
    addGroupToRoutines(groupId, [PUSH, PULL]);
    db.insert(workoutsTable)
      .values({ id: "w3", status: "active", startedAt: "2026-12-18T08:00:00.000Z", presetId: PUSH })
      .run();
    db.insert(workoutExercisesTable)
      .values({
        id: "we3",
        workoutId: "w3",
        exerciseId: "glide",
        position: 0,
        section: "warmup",
        status: "planned",
        targetMin: 10,
        targetMax: 10,
      })
      .run();
    makeSectionTimed("w3", "warmup");
    expect(groupItems(groupId)[0].timed).toBe(true);
    expect(routine(PULL).find(r => r.exerciseId === "glide")!.timed).toBe(true);

    setTimedSeconds("we3", 45);
    expect(groupItems(groupId)[0]).toMatchObject({ targetMin: 45, targetMax: 45 });
    expect(routine(PULL).find(r => r.exerciseId === "glide")).toMatchObject({
      targetMin: 45,
      targetMax: 45,
    });
  });
});
