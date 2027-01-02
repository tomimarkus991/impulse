import { describe, expect, it } from "@jest/globals";
import type {
  SelectExercise,
  SelectExerciseGroupItem,
  SelectTemplateItem,
  SelectWorkoutExercise,
} from "../../db/types";
import { WARMUP_ROUTINE, WARMUP_TITLE } from "../../workout/warmupRoutine";
import { createBackup, emptyWorkoutData, type Backup } from "../backup";
import { upgradeBackup } from "../upgradeBackup";

const HSPU = "f133b91c-1429-5981-b22b-8fa9295ac1b4";
const FREESTANDING = "3fc68072-c2bc-4c5c-9e94-df459df9ea79";
const JACKS = WARMUP_ROUTINE[0].exerciseId;

const lib = (id: string, batch: number) => ({
  id,
  batch,
  name: id,
  kind: "reps",
  perSide: false,
  loadStyle: "bodyweight",
  pattern: "push",
  areas: [],
});
const library = [
  lib("old", 1),
  lib(HSPU, 2),
  lib(FREESTANDING, 4),
  lib("deleted", 4),
  lib(JACKS, 6),
];

const exercise = (id: string) => ({ id, archived: false }) as SelectExercise;
let n = 0;
const newId = () => `new-${++n}`;

const backupWith = (exerciseIds: string[], titles = ["Push"]): Backup => ({
  ...createBackup(
    [],
    titles.map((title, i) => ({
      id: i + 1,
      title,
      color: "#000",
      locked: false,
      pinned: false,
      position: i,
      archived: false,
      emoji: null,
    })),
    new Date("2026-12-01T10:00:00.000Z"),
    {
      ...emptyWorkoutData(),
      exercises: exerciseIds.map(exercise),
      templateItems: [{ id: "t1", presetId: 1, exerciseId: HSPU } as SelectTemplateItem],
      workoutExercises: [{ id: "w1", exerciseId: HSPU } as SelectWorkoutExercise],
    }
  ),
});

describe("upgradeBackup", () => {
  // A preview-build backup: library up to batch 4, the user deleted one batch-4 exercise
  const old = upgradeBackup(backupWith(["old", HSPU, FREESTANDING]), newId, library);

  it("adds library exercises newer than the backup, not ones the user deleted", () => {
    const ids = old.exercises.map(e => e.id);
    expect(ids).toContain(JACKS);
    expect(ids).not.toContain("deleted");
  });

  it("merges Handstand Push-Ups into Freestanding HSPU again", () => {
    expect(old.workoutExercises[0].exerciseId).toBe(FREESTANDING);
    expect(old.templateItems[0].exerciseId).toBe(FREESTANDING);
    expect(old.exercises.find(e => e.id === HSPU)?.archived).toBe(true);
  });

  it("merges it in exercise groups too", () => {
    const backup = backupWith(["old", HSPU, FREESTANDING]);
    const upgraded = upgradeBackup(
      {
        ...backup,
        exerciseGroupItems: [
          { id: "gi1", groupId: "g1", exerciseId: HSPU } as SelectExerciseGroupItem,
        ],
      },
      newId,
      library
    );
    expect(upgraded.exerciseGroupItems[0].exerciseId).toBe(FREESTANDING);
  });

  it("adds the Warm-up routine to a backup that predates it", () => {
    const preset = old.presets.find(p => p.title === WARMUP_TITLE);
    expect(preset?.id).toBe(2);
    expect(old.templateItems.filter(t => t.presetId === 2)).toHaveLength(WARMUP_ROUTINE.length);
  });

  it("leaves a backup with its own warm-up routine alone", () => {
    const own = upgradeBackup(backupWith(["old"], ["Push", "Warmup"]), newId, library);
    expect(own.presets).toHaveLength(2);
  });

  it("doesn't bring the routine back to a new backup whose user deleted it", () => {
    const fresh = upgradeBackup(backupWith(["old", JACKS]), newId, library);
    expect(fresh.presets.map(p => p.title)).toEqual(["Push"]);
    expect(fresh.exercises).toHaveLength(2);
  });
});
