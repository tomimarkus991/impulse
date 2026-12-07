import { describe, expect, it } from "@jest/globals";
import { ladderRows, ladderSpan } from "../ladder";
import type { ProgressSet } from "../types";

const ps = (exerciseId: string, workoutId: string, day: string): ProgressSet => ({
  setId: `${workoutId}-${exerciseId}-${Math.random()}`, workoutId, exerciseId,
  startedAt: `${day}T08:00:00.000Z`, source: "app", segments: [],
});

describe("ladderRows", () => {
  it("lists each step's sessions once, oldest first, easiest step first", () => {
    const sets = [ps("pike", "w2", "2026-02-01"), ps("pike", "w1", "2026-01-01"), ps("pike", "w1", "2026-01-01"),
      ps("wall", "w3", "2026-03-01"), ps("other", "w3", "2026-03-01")];
    expect(ladderRows(["pike", "elevated", "wall"], sets)).toEqual([
      { exerciseId: "pike", sessions: ["2026-01-01T08:00:00.000Z", "2026-02-01T08:00:00.000Z"] },
      { exerciseId: "elevated", sessions: [] },
      { exerciseId: "wall", sessions: ["2026-03-01T08:00:00.000Z"] },
    ]);
  });
});

describe("ladderSpan", () => {
  it("runs from the first session on any step to now", () => {
    const rows = ladderRows(["a", "b"], [ps("b", "w1", "2026-02-01"), ps("a", "w2", "2026-03-01")]);
    const now = new Date("2026-12-07T10:00:00.000Z");
    expect(ladderSpan(rows, now)).toEqual([Date.parse("2026-02-01T08:00:00.000Z"), now.getTime()]);
    expect(ladderSpan(ladderRows(["a"], []), now)).toBeNull();
  });
});
