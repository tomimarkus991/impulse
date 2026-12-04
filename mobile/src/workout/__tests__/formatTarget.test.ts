import { describe, expect, it } from "@jest/globals";
import { formatRest, formatSeconds, formatTarget } from "../formatTarget";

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

describe("formatSeconds", () => {
  it("keeps short holds in seconds and long ones in minutes", () => {
    expect(formatSeconds(45)).toBe("45 s");
    expect(formatSeconds(300)).toBe("5 min");
    expect(formatSeconds(90)).toBe("1:30");
  });
});

describe("formatTarget for long holds", () => {
  it("shows minutes instead of hundreds of seconds", () => {
    expect(formatTarget("time", 1, 300, null, null)).toBe("1 × 5 min");
    expect(formatTarget("time", 3, 60, 90, null)).toBe("3 × 1:00–1:30");
  });
});

describe("formatTarget with kg", () => {
  it("adds added kg for bodyweight and plain kg for weighted", () => {
    expect(formatTarget("reps", 3, 6, 8, 180, { kg: 20, style: "bodyweight" })).toBe(
      "3 × 6–8 · +20 kg · rest 3 min"
    );
    expect(formatTarget("reps", 3, null, null, null, { kg: 12.5, style: "external" })).toBe(
      "3 sets · 12.5 kg"
    );
    expect(formatTarget("reps", 3, 5, 5, null, { kg: null, style: "external" })).toBe("3 × 5");
  });
});
