import { describe, expect, it } from "@jest/globals";
import { formatRest, formatTarget } from "../formatTarget";

describe("formatTarget", () => {
  it("formats a rep range with rest", () => {
    expect(formatTarget("reps", 3, 6, 8, 180)).toBe("3 × 6–8 · rest 3 min");
  });
  it("formats a single target, seconds and odd rest", () => {
    expect(formatTarget("time", 4, 20, 20, 90)).toBe("4 × 20 s · rest 1:30");
  });
  it("formats duration in minutes and no targets", () => {
    expect(formatTarget("duration", 1, 30, null, null)).toBe("1 × 30 min");
    expect(formatTarget("reps", 3, null, null, null)).toBe("3 sets");
  });
});

describe("formatRest", () => {
  it("uses minutes when whole, m:ss otherwise", () => {
    expect(formatRest(120)).toBe("2 min");
    expect(formatRest(45)).toBe("0:45");
  });
});
