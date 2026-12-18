import { describe, expect, it } from "@jest/globals";
import { isStarted, toGo } from "../toGo";
import type { Badge, BadgeState } from "../types";

const st = (label: string, progress: number, p: Partial<Badge> = {}): BadgeState => ({
  badge: {
    id: "b",
    kind: "strength",
    name: "b",
    rule: "",
    level: "beginner",
    mark: { glyph: "smart", main: "", sub: "" },
    source: { type: "balanced" },
    ...p,
  },
  unlockedAt: null,
  earnedBy: null,
  progress,
  label,
  shinyAt: null,
  shinyBy: null,
});

describe("toGo", () => {
  it("counts what's left of a plain count", () => {
    expect(toGo(st("55 / 100", 0.55))).toBe("45 to go");
  });
  it("keeps the unit", () => {
    expect(toGo(st("2 / 4 wk", 0.5))).toBe("2 wk to go");
    expect(toGo(st("20 / 30 s", 0.66))).toBe("10 s to go");
    expect(toGo(st("+12.5 / +20 kg", 0.62))).toBe("7.5 kg to go");
    expect(toGo(st("40 / 60 kg", 0.66))).toBe("20 kg to go");
  });
  it("counts a ladder's steps left", () => {
    const ladder = { goalId: "g", goalName: "G", step: 4, of: 6 };
    // Steps 1 and 2 of the 3 below done: progress (1 + 1) / 4
    expect(toGo(st("Step two", 0.5, { ladder }))).toBe("2 steps to go");
    expect(toGo(st("Step three", 0.75, { ladder }))).toBe("1 step to go");
  });
  it("falls back to the label", () => {
    expect(toGo(st("Not yet", 0))).toBe("Not yet");
  });
});

describe("isStarted", () => {
  it("is true once some progress is made, and false when unlocked", () => {
    expect(isStarted(st("0 / 10", 0))).toBe(false);
    expect(isStarted(st("1 / 10", 0.1))).toBe(true);
    expect(isStarted({ ...st("", 1), unlockedAt: "2026-01-01" })).toBe(false);
  });
});
