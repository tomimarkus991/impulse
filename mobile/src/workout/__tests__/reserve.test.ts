import { describe, expect, it } from "@jest/globals";
import {
  asksReserve,
  holdStep,
  averageReserveText,
  reserveChip,
  reserveLabel,
  reserveQuestion,
  rpeFromReserve,
} from "../reserve";

describe("asksReserve", () => {
  const work = { warmup: false, skipped: false };
  it("asks on work sets of reps and holds outside the Warm-up section", () => {
    expect(asksReserve(work, "reps", "main")).toBe(true);
    expect(asksReserve(work, "time", "accessory")).toBe(true);
  });
  it("never asks on warm-ups, skips, the Warm-up section, durations or runs", () => {
    expect(asksReserve({ ...work, warmup: true }, "reps", "main")).toBe(false);
    expect(asksReserve({ ...work, skipped: true }, "reps", "main")).toBe(false);
    expect(asksReserve(work, "time", "warmup")).toBe(false);
    expect(asksReserve(work, "duration", "main")).toBe(false);
    expect(asksReserve(work, "distance", "main")).toBe(false);
  });
  it("never asks on timed rows, such as a mobility routine's drills in Main", () => {
    expect(asksReserve(work, "time", "main", true)).toBe(false);
    expect(asksReserve(work, "reps", "main", false)).toBe(true);
  });
});

describe("holdStep", () => {
  it("is a sixth of the hold, whole seconds, at least 1", () => {
    expect(holdStep(5)).toBe(1);
    expect(holdStep(12)).toBe(2);
    expect(holdStep(30)).toBe(5);
    expect(holdStep(60)).toBe(10);
    expect(holdStep(0)).toBe(1);
  });
});

describe("reserveChip and reserveLabel", () => {
  it("counts reps, with 3 as 3+", () => {
    expect([0, 1, 2, 3].map(v => reserveChip("reps", 0, v))).toEqual(["0", "1", "2", "3+"]);
    expect(reserveLabel("reps", 0, 2)).toBe("2 left");
  });
  it("scales a hold's chips to the time held", () => {
    expect([0, 1, 2, 3].map(v => reserveChip("time", 5, v))).toEqual(["0 s", "1 s", "2 s", "3s+"]);
    expect([0, 1, 2, 3].map(v => reserveChip("time", 30, v))).toEqual([
      "0 s",
      "5 s",
      "10 s",
      "15s+",
    ]);
    expect(reserveLabel("time", 60, 1)).toBe("10 s left");
  });
});

describe("reserveQuestion", () => {
  it("asks reps for reps and time for holds", () => {
    expect(reserveQuestion("reps")).toBe("How many more could you have done?");
    expect(reserveQuestion("time")).toBe("How much longer could you have held?");
  });
});

describe("rpeFromReserve", () => {
  it("averages 10 minus each answer, rounding half up", () => {
    expect(rpeFromReserve([3, 2, 1, 0])).toBe(9);
    expect(rpeFromReserve([2, 2])).toBe(8);
  });
  it("skips unanswered sets and is null with no answers", () => {
    expect(rpeFromReserve([null, 3])).toBe(7);
    expect(rpeFromReserve([null])).toBeNull();
    expect(rpeFromReserve([])).toBeNull();
  });
  it("stays at 8 or under unless a set had nothing left", () => {
    expect(rpeFromReserve([1, 1, 1])).toBe(8);
    expect(rpeFromReserve([1, 2])).toBe(8);
    expect(rpeFromReserve([1, 1, 0])).toBe(9);
    expect(rpeFromReserve([0, 0])).toBe(10);
  });
});

describe("averageReserveText", () => {
  it("rounds the answers' average, with 3+ at the top", () => {
    expect(averageReserveText([2, 2, 1, 3])).toBe("2");
    expect(averageReserveText([3, 3, 2])).toBe("3+");
    expect(averageReserveText([0, null, 1])).toBe("1");
  });

  it("is null with no answers", () => {
    expect(averageReserveText([null, undefined])).toBeNull();
  });
});
