import { describe, expect, it } from "@jest/globals";
import { buildSteps, playMinutes, relocate, rowSeconds, secondsLeft, stepKey } from "../queue";

const fysio = {
  id: "we-f",
  exerciseId: "fysio",
  perSide: false,
  rowCount: 3,
  doneCount: 0,
  seconds: 60,
};
const plank = {
  id: "we-p",
  exerciseId: "plank",
  perSide: true,
  rowCount: 1,
  doneCount: 0,
  seconds: 30,
};

describe("warm-up steps", () => {
  it("a step per set, left then right for a per-side exercise", () => {
    expect(buildSteps([fysio, plank]).map(stepKey)).toEqual([
      "we-f:1:both",
      "we-f:2:both",
      "we-f:3:both",
      "we-p:1:left",
      "we-p:1:right",
    ]);
    expect(buildSteps([fysio])[1]).toMatchObject({
      setNumber: 2,
      setsTotal: 3,
      seconds: 60,
      exerciseId: "fysio",
    });
  });

  it("done and skipped sets have no steps", () => {
    expect(buildSteps([{ ...fysio, doneCount: 2 }]).map(stepKey)).toEqual(["we-f:3:both"]);
    expect(buildSteps([{ ...fysio, doneCount: 3 }])).toEqual([]);
  });

  it("a row's seconds: its top, else its bottom, else 30 s; max reads 30 s", () => {
    expect(rowSeconds(40, 60)).toBe(60);
    expect(rowSeconds(40, null)).toBe(40);
    expect(rowSeconds(null, null)).toBe(30);
    expect(rowSeconds(5, 999)).toBe(30);
  });

  it("the time left: this step's seconds left, the later steps, and a break before each", () => {
    const steps = buildSteps([fysio, plank]);
    // On step 2 of 5 with 20 s left: 20 + 60 + 30 + 30 and three 5 s breaks
    expect(secondsLeft(steps, 1, 20, 5)).toBe(155);
  });

  it("the Play button's minutes: the whole section with its breaks, at least 1", () => {
    // 3 × 60 + 30 + 30 = 240 s and four 5 s breaks = 260 s ≈ 4 min
    expect(playMinutes(buildSteps([fysio, plank]), 5)).toBe(4);
    expect(playMinutes(buildSteps([{ ...plank, seconds: 5 }]), 0)).toBe(1);
    expect(playMinutes([], 5)).toBe(0);
  });

  it("finds the step again after the list changed, or the next one still there", () => {
    const before = buildSteps([fysio, plank]);
    const after = buildSteps([plank]);
    expect(relocate(before, "we-p:1:left", after)).toBe("we-p:1:left");
    expect(relocate(before, "we-f:2:both", after)).toBe("we-p:1:left");
    expect(relocate(before, "we-p:1:right", [])).toBeNull();
  });
});
