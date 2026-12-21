import { describe, expect, it } from "@jest/globals";
import { adviceItems, balanceAdvice, targetStatus, weekAdvice, withTargets } from "../weeklyGuide";
import type { PatternRow } from "../weeklyVolume";

const row = (pattern: string, thisWeek: number): PatternRow => ({
  pattern,
  thisWeek,
  avg: 0,
  weeks: [0, 0, 0, 0],
});

describe("targetStatus", () => {
  it("is under, in or over the range, and open-ended without a max", () => {
    expect(targetStatus(3, { min: 6, max: 10 })).toBe("under");
    expect(targetStatus(10, { min: 6, max: 10 })).toBe("in");
    expect(targetStatus(13, { min: 6, max: 10 })).toBe("over");
    expect(targetStatus(30, { min: 3, max: null })).toBe("in");
    expect(targetStatus(3, null)).toBeNull();
  });
});

describe("withTargets", () => {
  it("adds a 0 row for each pattern with a target, and none for cardio", () => {
    const rows = withTargets([row("cardio", 1)]);
    expect(rows.find(r => r.pattern === "horizontal_push")?.thisWeek).toBe(0);
    expect(rows.filter(r => r.pattern === "cardio")).toHaveLength(1);
    expect(rows.find(r => r.pattern === "arms")).toBeUndefined();
  });
});

describe("weekAdvice", () => {
  const rows = [
    row("vertical_pull", 3),
    row("horizontal_pull", 0),
    row("vertical_push", 13),
    row("legs", 10),
  ];
  it("puts missing patterns first, then the furthest under, then any over; at most 3", () => {
    expect(weekAdvice(rows, 13, 3, false)).toEqual([
      "Horizontal pull: 0 sets. Add 6 to reach the range",
      "Vertical pull: 3 more sets to reach 6",
      "Vertical push: 13 is above 10. Pulling needs the sets more",
    ]);
    expect(weekAdvice(withTargets(rows), 13, 3, false)).toHaveLength(3);
  });
  it("words a past week in the past", () => {
    expect(weekAdvice([row("vertical_pull", 3)], 0, 3, true)).toEqual([
      "Vertical pull: 3 sets, 3 short of 6",
    ]);
  });
  it("says nothing when everything is in range", () => {
    expect(weekAdvice([row("legs", 10)], 0, 0, false)).toEqual([]);
  });
});

describe("adviceItems", () => {
  it("gives each line's pattern and status, in weekAdvice's order", () => {
    const rows = [row("vertical_pull", 3), row("core", 0), row("legs", 20)];
    expect(adviceItems(rows, 0, 3, true)).toEqual([
      { pattern: "core", status: "under", text: "Core: 0 sets, 4 short of the range" },
      { pattern: "vertical_pull", status: "under", text: expect.stringContaining("3 short of 6") },
      { pattern: "legs", status: "over", text: expect.stringContaining("was above 15") },
    ]);
    expect(adviceItems(rows, 0, 3, true).map(i => i.text)).toEqual(weekAdvice(rows, 0, 3, true));
  });
});

describe("balanceAdvice", () => {
  it("counts the pull sets that would even push", () => {
    expect(balanceAdvice(13, 3, false)).toEqual({
      even: false,
      text: "10 more pull sets to even it",
    });
    expect(balanceAdvice(4, 6, false)?.even).toBe(true);
    expect(balanceAdvice(0, 0, false)).toBeNull();
  });
});
