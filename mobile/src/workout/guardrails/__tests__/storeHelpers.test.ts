import { describe, expect, it } from "@jest/globals";
import {
  actionsToApply,
  addPositions,
  inWorkoutOrder,
  lastSetCounts,
  painExerciseId,
  supersededEaseIns,
  toPainRow,
  undoStep,
} from "../storeHelpers";
import type { GuardrailAction, WeGuardrail } from "../types";

const NOW = new Date(2025, 11, 10, 12);
const act = (id: string, extra: Partial<GuardrailAction> = {}): GuardrailAction => ({
  id,
  key: id,
  kind: "fix",
  fix: { kind: "lighter" },
  level: 1,
  createdAt: "2025-12-01T00:00:00.000Z",
  until: null,
  appliedWorkoutId: null,
  undoneAt: null,
  ...extra,
});
const g = (extra: Partial<WeGuardrail> = {}): WeGuardrail => ({
  actionIds: ["a"],
  plannedSetsBefore: 4,
  loadPct: null,
  noBump: false,
  added: false,
  skipped: false,
  undone: false,
  ...extra,
});

describe("inWorkoutOrder", () => {
  it("sorts by section, then position", () => {
    const rows = [
      { id: "acc", section: "accessory", position: 0 },
      { id: "m2", section: "main", position: 2 },
      { id: "wu", section: "warmup", position: 5 },
      { id: "m1", section: "main", position: 1 },
    ];
    expect(inWorkoutOrder(rows).map(r => r.id)).toEqual(["wu", "m1", "m2", "acc"]);
  });
});

describe("lastSetCounts", () => {
  it("takes each exercise's latest workout", () => {
    const m = lastSetCounts([
      { exerciseId: "a", startedAt: "2025-12-01T10:00:00.000Z", n: 3 },
      { exerciseId: "a", startedAt: "2025-12-05T10:00:00.000Z", n: 5 },
      { exerciseId: "a", startedAt: "2025-12-03T10:00:00.000Z", n: 2 },
      { exerciseId: "b", startedAt: "2025-12-02T10:00:00.000Z", n: 4 },
    ]);
    expect(m).toEqual(
      new Map([
        ["a", 5],
        ["b", 4],
      ])
    );
  });
});

describe("addPositions", () => {
  it("goes after the last main exercise", () => {
    const rows = [
      { section: "warmup", position: 9 },
      { section: "main", position: 3 },
      { section: "main", position: 1 },
    ];
    expect(addPositions(rows, 2)).toEqual([4, 5]);
  });

  it("starts at 0 with no main exercise", () => {
    expect(addPositions([], 1)).toEqual([0]);
  });
});

describe("painExerciseId", () => {
  it("prefers the set's step exercise, then its card, then the skipped card", () => {
    expect(
      painExerciseId({ setExerciseId: "step", setCardExerciseId: "card", skipCardExerciseId: null })
    ).toBe("step");
    expect(
      painExerciseId({ setExerciseId: null, setCardExerciseId: "card", skipCardExerciseId: null })
    ).toBe("card");
    expect(
      painExerciseId({ setExerciseId: null, setCardExerciseId: null, skipCardExerciseId: "skip" })
    ).toBe("skip");
    expect(
      painExerciseId({ setExerciseId: null, setCardExerciseId: null, skipCardExerciseId: null })
    ).toBeNull();
  });
});

describe("toPainRow", () => {
  it("copies the columns with the exercise", () => {
    expect(
      toPainRow(
        {
          date: "2025-12-01",
          kind: "joint",
          part: "elbow",
          side: "left",
          score: 4,
          reason: null,
          workoutId: "w1",
        },
        "ex"
      )
    ).toEqual({
      date: "2025-12-01",
      kind: "joint",
      part: "elbow",
      side: "left",
      score: 4,
      reason: null,
      workoutId: "w1",
      exerciseId: "ex",
    });
  });
});

describe("undoStep", () => {
  it("removes an added exercise", () => {
    expect(undoStep(g({ added: true }))).toEqual({ kind: "remove" });
  });
  it("unskips a skipped one", () => {
    expect(undoStep(g({ skipped: true }))).toEqual({ kind: "unskip" });
  });
  it("restores the sets before", () => {
    expect(undoStep(g({ plannedSetsBefore: 0 }))).toEqual({ kind: "restore", plannedSets: 0 });
  });
  it("does nothing when none or already undone", () => {
    expect(undoStep(null)).toBeNull();
    expect(undoStep(g({ undone: true }))).toBeNull();
  });
});

describe("supersededEaseIns", () => {
  const actions = [
    act("old", { fix: { kind: "easeIn", step: 1 }, appliedWorkoutId: "w0" }),
    act("done", { fix: { kind: "easeIn", step: 2 }, appliedWorkoutId: "w0" }),
    act("undone", { fix: { kind: "easeIn", step: 0 }, undoneAt: "2025-12-02T00:00:00.000Z" }),
    act("deload", { fix: { kind: "deload", until: "2025-12-20T00:00:00.000Z" } }),
  ];
  it("returns the live ease-ins for a new ease-in", () => {
    expect(supersededEaseIns({ kind: "easeIn", step: 0 }, actions, NOW)).toEqual(["old"]);
  });
  it("returns none for another fix", () => {
    expect(supersededEaseIns({ kind: "lighter" }, actions, NOW)).toEqual([]);
  });
});

describe("actionsToApply", () => {
  const actions = [
    act("queued"),
    act("here", { fix: { kind: "easeIn", step: 1 }, appliedWorkoutId: "w1" }),
    act("before", { fix: { kind: "easeIn", step: 1 }, appliedWorkoutId: "w0" }),
    act("dismiss", { kind: "dismiss", fix: null }),
  ];
  it("leaves out actions already written into this workout and dead ones", () => {
    expect(actionsToApply(actions, "w1", NOW).map(a => a.id)).toEqual(["queued", "before"]);
  });
  it("keeps only the one asked for", () => {
    expect(actionsToApply(actions, "w1", NOW, "queued").map(a => a.id)).toEqual(["queued"]);
  });
});
