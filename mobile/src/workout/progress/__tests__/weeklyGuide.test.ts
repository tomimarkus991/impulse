import { describe, expect, it } from "@jest/globals";
import {
  adviceItems,
  balanceAdvice,
  statusWord,
  targetOf,
  targetStatus,
  weekAdvice,
  weekRangeText,
  withTargets,
} from "../weeklyGuide";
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

describe("modes", () => {
  it("gives the mode's range, and the normal range without modes", () => {
    expect(targetOf("horizontal_push", { horizontal_push: "maintain" })).toEqual({
      min: 2,
      max: 4,
    });
    expect(targetOf("horizontal_push")).toEqual({ min: 6, max: 10 });
    expect(targetOf("cardio", { horizontal_push: "maintain" })).toBeNull();
  });
  it("counts above the max as in for maintain only", () => {
    expect(targetStatus(5, { min: 2, max: 4 }, "maintain")).toBe("in");
    expect(targetStatus(5, { min: 2, max: 4 })).toBe("over");
    expect(targetStatus(1, { min: 2, max: 4 }, "maintain")).toBe("under");
  });
  it("advises against the maintain range, with no over line", () => {
    const modes = { horizontal_push: "maintain" } as const;
    expect(adviceItems([row("horizontal_push", 0)], 0, 0, true, 3, modes)).toEqual([
      {
        pattern: "horizontal_push",
        status: "under",
        text: "Horizontal push: 0 sets, 2 short of the range",
      },
    ]);
    expect(adviceItems([row("horizontal_push", 6)], 6, 0, true, 3, modes)).toEqual([]);
    expect(weekAdvice([row("horizontal_push", 1)], 1, 0, true, 3, modes)).toEqual([
      "Horizontal push: 1 sets, 1 short of 2",
    ]);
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

describe("statusWord", () => {
  it("says how far off the range the week is, in words", () => {
    expect(statusWord(6, { min: 9, max: 15 })).toEqual({ ok: false, text: "3 short" });
    expect(statusWord(11, { min: 6, max: 10 })).toEqual({ ok: false, text: "1 over" });
    expect(statusWord(12, { min: 9, max: 15 })).toEqual({ ok: true, text: "in range" });
    expect(statusWord(20, { min: 9, max: null })).toEqual({ ok: true, text: "in range" });
  });
  it("rounds a part set up, so 8.5 of 9 is 1 short", () => {
    expect(statusWord(8.5, { min: 9, max: 15 })).toEqual({ ok: false, text: "1 short" });
  });
  it("reads maintain as a floor: over it is fine", () => {
    expect(statusWord(14, { min: 2, max: 4 }, "maintain")).toEqual({
      ok: true,
      text: "at least 2",
    });
    expect(statusWord(1, { min: 2, max: 4 }, "maintain")).toEqual({ ok: false, text: "1 short" });
  });
  it("is null without a range", () => {
    expect(statusWord(3, null)).toBeNull();
  });
});

describe("weekRangeText", () => {
  it("gives a pattern's weekly range in each mode", () => {
    expect(weekRangeText("vertical_pull", "normal")).toBe("6–10 sets a week");
    // Focus is half as much again, rounded up; maintain a third, at least 2
    expect(weekRangeText("vertical_pull", "focus")).toBe("9–15 sets a week");
    expect(weekRangeText("vertical_pull", "maintain")).toBe("2–4 sets a week");
    expect(weekRangeText("mobility", "focus")).toBe("5+ sets a week");
    expect(weekRangeText("arms", "normal")).toBeNull();
  });
});
