import { describe, expect, it } from "@jest/globals";
import { exerciseLevelDistance, levelDistance } from "../levelRank";

const TAGS = ["beginner", "intermediate", "advanced", "expert", "elite"] as const;
const distances = (level: Parameters<typeof levelDistance>[0]) =>
  TAGS.map(t => levelDistance(level, t, "bodyweight"));

// A library id (Pistol squat, tagged advanced) and an id the library doesn't have (the user's own)
const PISTOL = "d6d4e589-9336-41b7-824f-019bc6b389e3";
const OWN = "my-own-exercise";

describe("levelDistance", () => {
  it("is 0 inside each level's band and counts the steps outside it", () => {
    expect(distances("new")).toEqual([0, 0, 1, 2, 3]);
    expect(distances("some")).toEqual([1, 0, 0, 1, 2]);
    expect(distances("advanced")).toEqual([2, 1, 0, 0, 0]);
  });

  it("is 0 with no level set", () => {
    expect(distances(null)).toEqual([0, 0, 0, 0, 0]);
    expect(distances(undefined)).toEqual([0, 0, 0, 0, 0]);
  });

  it("is 0 for an untagged exercise", () => {
    expect(levelDistance("advanced", null, "bodyweight")).toBe(0);
  });

  it("is 0 for a weighted exercise, whose kg makes it harder", () => {
    expect(levelDistance("advanced", "beginner", "external")).toBe(0);
    expect(levelDistance("new", "advanced", "external")).toBe(0);
  });
});

describe("exerciseLevelDistance", () => {
  it("reads the tag from the library", () => {
    expect(exerciseLevelDistance("new", { id: PISTOL, loadStyle: "bodyweight" })).toBe(1);
    expect(exerciseLevelDistance("advanced", { id: PISTOL, loadStyle: "bodyweight" })).toBe(0);
  });

  it("is 0 for the user's own exercise, which has no tag", () => {
    expect(exerciseLevelDistance("advanced", { id: OWN, loadStyle: "bodyweight" })).toBe(0);
  });
});
