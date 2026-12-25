import { describe, expect, it } from "@jest/globals";
import {
  buildSteps,
  playMinutes,
  relocate,
  rowSeconds,
  secondsLeft,
  stepKey,
  stepSeconds,
} from "../queue";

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
  it("a step per set; a per-side exercise's set is one step, its seconds the total", () => {
    expect(buildSteps([fysio, plank]).map(stepKey)).toEqual([
      "we-f:1",
      "we-f:2",
      "we-f:3",
      "we-p:1",
    ]);
    expect(buildSteps([plank])[0]).toMatchObject({ perSide: true, seconds: 30 });
    expect(buildSteps([fysio])[0]).toMatchObject({ perSide: false });
    expect(buildSteps([fysio])[1]).toMatchObject({
      setNumber: 2,
      setsTotal: 3,
      seconds: 60,
      exerciseId: "fysio",
    });
  });

  it("done and skipped sets have no steps", () => {
    expect(buildSteps([{ ...fysio, doneCount: 2 }]).map(stepKey)).toEqual(["we-f:3"]);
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
    // On step 2 of 4 with 20 s left: 20 + 60 + (30 + 3 s switch) and two 5 s breaks
    expect(secondsLeft(steps, 1, 20, 5)).toBe(123);
  });

  it("a per-side step runs its total plus the 3 s switch", () => {
    expect(stepSeconds(buildSteps([plank])[0])).toBe(33);
    expect(stepSeconds(buildSteps([fysio])[0])).toBe(60);
  });

  it("a per-side step's switch is its own: 1 s to swap a foot, 5 s to get up and turn around", () => {
    expect(buildSteps([{ ...plank, switchSec: 1 }])[0]).toMatchObject({ switchSec: 1 });
    expect(stepSeconds(buildSteps([{ ...plank, switchSec: 1 }])[0])).toBe(31);
    expect(stepSeconds(buildSteps([{ ...plank, switchSec: 5 }])[0])).toBe(35);
    expect(buildSteps([plank])[0]).toMatchObject({ switchSec: 3 });
    // Only a per-side step has a switch
    expect(stepSeconds(buildSteps([{ ...fysio, switchSec: 5 }])[0])).toBe(60);
    // 20 + 60 + (30 + 5 s switch) and two 5 s breaks
    expect(secondsLeft(buildSteps([fysio, { ...plank, switchSec: 5 }]), 1, 20, 5)).toBe(125);
  });

  it("the Play button's minutes: the whole section with its breaks, at least 1", () => {
    // 3 × 60 + 33 = 213 s and three 5 s breaks = 228 s ≈ 4 min
    expect(playMinutes(buildSteps([fysio, plank]), 5)).toBe(4);
    expect(playMinutes(buildSteps([{ ...plank, seconds: 5 }]), 0)).toBe(1);
    expect(playMinutes([], 5)).toBe(0);
  });

  it("finds the step again after the list changed, or the next one still there", () => {
    const before = buildSteps([fysio, plank]);
    const after = buildSteps([plank]);
    expect(relocate(before, "we-p:1", after)).toBe("we-p:1");
    expect(relocate(before, "we-f:2", after)).toBe("we-p:1");
    expect(relocate(before, "we-p:1", [])).toBeNull();
  });
});
