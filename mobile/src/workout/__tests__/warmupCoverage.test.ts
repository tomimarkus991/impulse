import { describe, expect, it } from "@jest/globals";
import { gapLine, jointsOfExercise, warmupGap } from "../warmupCoverage";

const joints: Record<string, string[]> = {
  hspu: ["wrist", "shoulder", "elbow", "trapezius_neck"],
  dip: ["shoulder", "elbow", "wrist"],
  fysio: ["lower_back"],
  igor: ["wrist"],
  armCircles: ["shoulder", "trapezius_neck"],
  wristRocks: ["wrist"],
  catCow: ["lower_back", "trapezius_neck"],
  ankles: ["ankle"],
  jumpingJacks: ["ankle", "knee", "shoulder"],
  dislocates: ["shoulder"],
};
const jointsOf = (id: string) => joints[id] ?? [];
const pool = ["wristRocks", "armCircles", "catCow", "ankles"];

describe("warmupGap", () => {
  it("offers drills only for the joints the work loads and the warm-up misses", () => {
    expect(warmupGap(["hspu", "dip"], ["fysio", "igor"], pool, jointsOf)).toEqual({
      // Elbows have no drill in the pool: not named
      missing: ["shoulder", "trapezius_neck"],
      drillIds: ["armCircles"],
    });
  });

  it("picks the drill aimed at the joint, not a pulse raiser that touches it", () => {
    // Jumping jacks come first in the list and count as shoulders, but dislocates are for them
    expect(
      warmupGap(["dip"], ["fysio", "igor"], ["jumpingJacks", "dislocates", "armCircles"], jointsOf)
    ).toEqual({ missing: ["shoulder"], drillIds: ["dislocates"] });
  });

  it("is null once the warm-up covers what the work loads", () => {
    expect(warmupGap(["hspu", "dip"], ["igor", "armCircles"], pool, jointsOf)).toBeNull();
  });

  it("never offers a drill the workout has, in any section", () => {
    expect(warmupGap(["hspu", "armCircles"], ["igor"], ["armCircles", "catCow"], jointsOf)).toEqual(
      { missing: ["trapezius_neck"], drillIds: ["catCow"] }
    );
  });

  it("is null for an empty warm-up: that's the full card's job", () => {
    expect(warmupGap(["hspu"], [], pool, jointsOf)).toBeNull();
  });
});

describe("gapLine", () => {
  it("names up to two parts in plain words", () => {
    expect(gapLine(["shoulder"])).toBe("Nothing for shoulders yet");
    expect(gapLine(["wrist", "trapezius_neck"])).toBe("Nothing for wrists or neck yet");
    expect(gapLine(["wrist", "shoulder", "knee"])).toBe(
      "Nothing for wrists, shoulders or knees yet"
    );
  });
});

describe("jointsOfExercise", () => {
  it("reads the areas list, and none from anything else", () => {
    expect(jointsOfExercise({ areas: '["wrist","shoulder"]' })).toEqual(["wrist", "shoulder"]);
    expect(jointsOfExercise({ areas: "oops" })).toEqual([]);
    expect(jointsOfExercise(undefined)).toEqual([]);
  });
});
