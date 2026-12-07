import { describe, expect, it } from "@jest/globals";
import { groupStates, isNew, nextClosest, unlockedCount, visible } from "../grid";
import type { Badge, BadgeState } from "../types";

const badge = (id: string, p: Partial<Badge> = {}): Badge => ({
  id,
  kind: "strength",
  name: id,
  rule: "",
  tier: "grip",
  art: [],
  source: { type: "balanced" },
  ...p,
});
const st = (
  id: string,
  unlockedAt: string | null,
  progress: number,
  p: Partial<Badge> = {},
  workoutId = "w"
): BadgeState => ({
  badge: badge(id, p),
  unlockedAt,
  earnedBy: unlockedAt ? { workoutId } : null,
  progress,
  label: "",
  shinyAt: null,
  shinyBy: null,
});

describe("grid", () => {
  it("shows a group's unlocked steps and only its next locked step", () => {
    const g = { group: "t" };
    const states = [
      st("t5", "2026-01-01", 1, g),
      st("t10", null, 0.8, g),
      st("t20", null, 0.4, g),
      st("x", null, 0.1),
    ];
    expect(visible(states).map(s => s.badge.id)).toEqual(["t5", "t10", "x"]);
  });
  it("orders unlocked newest first, then locked by progress", () => {
    const states = [
      st("a", "2026-01-01", 1),
      st("b", null, 0.2),
      st("c", "2026-03-01", 1),
      st("d", null, 0.9),
    ];
    expect(groupStates(states).map(s => s.badge.id)).toEqual(["c", "a", "d", "b"]);
  });
  it("counts every step, and picks the closest visible locked badge", () => {
    const states = [st("a", "2026-01-01", 1), st("b", null, 0.2), st("c", null, 0.7)];
    expect(unlockedCount(states)).toEqual({ unlocked: 1, total: 3 });
    expect(nextClosest(states)?.badge.id).toBe("c");
  });
  it("is new only when earned by this workout and not quiet", () => {
    expect(isNew(st("a", "2026-01-01", 1, {}, "w1"), "w1")).toBe(true);
    expect(isNew(st("a", "2026-01-01", 1, {}, "w0"), "w1")).toBe(false);
    expect(isNew(st("a", "2026-01-01", 1, { quiet: true }, "w1"), "w1")).toBe(false);
    // Unlocked long ago, Shiny in this workout
    const shiny = { ...st("a", "2025-01-01", 1, {}, "w0"), shinyBy: { workoutId: "w1" } };
    expect(isNew(shiny, "w1")).toBe(true);
  });
});
