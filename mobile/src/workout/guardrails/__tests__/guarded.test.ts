import { describe, expect, it } from "@jest/globals";
import { guardedExerciseIds } from "../guarded";
import type { Watched } from "../index";
import type { GuardrailAction } from "../types";

const watched = (extra: Partial<Watched>): Watched => ({
  rule: "rampUp",
  key: "k",
  severity: "amber",
  subject: "",
  title: "",
  reason: "",
  level: 1,
  fix: null,
  state: "open",
  action: null,
  ...extra,
});

const action = (extra: Partial<GuardrailAction>): GuardrailAction => ({
  id: "a",
  key: "k",
  kind: "fix",
  fix: null,
  level: 1,
  createdAt: "2026-12-01T10:00:00.000Z",
  until: null,
  appliedWorkoutId: null,
  undoneAt: null,
  ...extra,
});

const NOW = new Date("2026-12-18T09:00:00.000Z");

const exercises = [
  { exerciseId: "pike", pattern: "vertical_push", section: "main" },
  { exerciseId: "row", pattern: "horizontal_pull", section: "main" },
  { exerciseId: "circles", pattern: "vertical_push", section: "warmup" },
];

const ids = (s: Set<string>) => [...s].sort();

describe("guardedExerciseIds", () => {
  it("covers nothing without warnings", () => {
    expect(ids(guardedExerciseIds([], [], exercises, NOW))).toEqual([]);
  });

  it("covers every work exercise on a deload, not the warm-up ones", () => {
    const deload = watched({ rule: "deload", key: "d" });
    expect(ids(guardedExerciseIds([deload], [], exercises, NOW))).toEqual(["pike", "row"]);
  });

  it("covers only the exercises of a volume cap's pattern", () => {
    const cap = watched({
      rule: "volume",
      key: "v",
      fix: { kind: "cap", pattern: "horizontal_pull", maxSets: 4, weekEnd: "2026-12-21" },
    });
    expect(ids(guardedExerciseIds([cap], [], exercises, NOW))).toEqual(["row"]);
  });

  it("covers only the exercise a pain warning skips", () => {
    const skip = watched({
      rule: "pain",
      key: "p",
      fix: {
        kind: "skip",
        exerciseIds: ["pike"],
        spot: { kind: "joint", part: "elbow", side: "left" },
      },
    });
    expect(ids(guardedExerciseIds([skip], [], exercises, NOW))).toEqual(["pike"]);
  });

  it("covers nothing for a warning trained anyway", () => {
    const deload = watched({ rule: "deload", key: "d" });
    const override = action({
      key: "d",
      kind: "override",
      createdAt: "2026-12-18T10:00:00.000Z",
    });
    expect(ids(guardedExerciseIds([deload], [override], exercises, NOW))).toEqual([]);
  });
});
