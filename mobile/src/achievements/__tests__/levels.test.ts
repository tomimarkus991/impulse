import { describe, expect, it } from "@jest/globals";
import { LEVEL_NAME, levelFromStored, levelOf, levelRank, ordinal } from "../levels";

describe("levels", () => {
  it("ranks and names the five levels", () => {
    expect(levelRank("beginner")).toBe(0);
    expect(levelRank("elite")).toBe(4);
    expect(LEVEL_NAME.expert).toBe("Expert");
  });
  it("treats a missing or unknown exercise level as Beginner", () => {
    expect(levelOf(null)).toBe("beginner");
    expect(levelOf("mythic")).toBe("beginner");
    expect(levelOf("advanced")).toBe("advanced");
  });
  it.each([
    ["chalk", "beginner"],
    ["grip", "beginner"],
    ["iron", "intermediate"],
    ["holo", "intermediate"],
    ["steel", "advanced"],
    ["foil", "advanced"],
    ["mural", "expert"],
    ["living_mural", "expert"],
    ["gold", "expert"],
    ["prism", "elite"],
    ["expert", "expert"],
    ["mythic", "intermediate"],
  ])("reads a stored %s as %s", (stored, level) => {
    expect(levelFromStored(stored)).toBe(level);
  });
  it("writes ordinals", () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23].map(ordinal)).toEqual([
      "1st",
      "2nd",
      "3rd",
      "4th",
      "11th",
      "12th",
      "13th",
      "21st",
      "22nd",
      "23rd",
    ]);
  });
});
