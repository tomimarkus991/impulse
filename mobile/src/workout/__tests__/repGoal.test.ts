import { describe, expect, it } from "@jest/globals";
import { MAX_TARGET } from "../formatTarget";
import { goalHint, goalKeys, goalOf, GOALS, REP_GOALS } from "../repGoal";

describe("goalOf", () => {
  it("finds the goal whose range matches exactly", () => {
    expect(goalOf(3, 6)).toBe("strength");
    expect(goalOf(8, 12)).toBe("muscle");
    expect(goalOf(15, 30)).toBe("endurance");
  });
  it("calls anything else custom", () => {
    expect(goalOf(8, 10)).toBe("custom");
    expect(goalOf(6, 3)).toBe("custom");
    expect(goalOf(null, 12)).toBe("custom");
    expect(goalOf(8, null)).toBe("custom");
    expect(goalOf(null, null)).toBe("custom");
    expect(goalOf(15, MAX_TARGET)).toBe("custom");
  });
});

describe("goalHint", () => {
  it("explains the double progression with an en dash", () => {
    expect(goalHint("muscle")).toBe(
      "Do 8–12 reps. Once every set reaches 12, add weight and start again at 8."
    );
    expect(goalHint("strength")).toBe(
      "Do 3–6 reps. Once every set reaches 6, add weight and start again at 3."
    );
    expect(goalHint("endurance")).toBe(
      "Do 15–30 reps. Once every set reaches 30, add weight and start again at 15."
    );
  });
  it("gives every goal a colour", () => {
    for (const g of Object.values(REP_GOALS)) expect(g.color).toMatch(/^#[0-9A-F]{6}$/i);
  });
});

describe("hold goals", () => {
  it("finds a hold goal only for timed exercises", () => {
    expect(goalOf(5, 10, "time")).toBe("short");
    expect(goalOf(15, 30, "time")).toBe("medium");
    expect(goalOf(30, 60, "time")).toBe("long");
    expect(goalOf(5, 10)).toBe("custom");
    // 15–30 is Endurance for reps and Medium for a hold
    expect(goalOf(15, 30)).toBe("endurance");
    expect(goalOf(3, 6, "time")).toBe("custom");
  });
  it("lists the goals per kind, easiest to longest", () => {
    expect(goalKeys("reps")).toEqual(["strength", "muscle", "endurance"]);
    expect(goalKeys("time")).toEqual(["short", "medium", "long"]);
  });
  it("explains holding longer, then a harder step", () => {
    expect(goalHint("short")).toBe(
      "Hold 5–10 s. Once every set reaches 10 s, move to a harder step and start again at 5 s."
    );
    expect(GOALS.long).toMatchObject({ min: 30, max: 60, label: "Long" });
  });
});
