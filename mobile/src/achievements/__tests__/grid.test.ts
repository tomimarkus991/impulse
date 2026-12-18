import { describe, expect, it } from "@jest/globals";
import {
  groupStates,
  isNew,
  kindCards,
  levelOrdinal,
  nextClosest,
  statusGroups,
  unlockedCount,
  visible,
} from "../grid";
import type { Level } from "../levels";
import type { Badge, BadgeState } from "../types";

const badge = (id: string, p: Partial<Badge> = {}): Badge => ({
  id,
  kind: "strength",
  name: id,
  rule: "",
  level: "beginner",
  mark: { glyph: "smart", main: "", sub: "" },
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

describe("kindCards", () => {
  const goalSource = {
    type: "goal" as const,
    goalId: "g",
    exerciseId: "e",
    createdAt: "2026-01-01T00:00:00.000Z",
    metric: "reps" as const,
    value: 10,
    minReps: null,
    time: false,
    external: false,
  };
  it("puts a kind's goals after its other cards, each part sorted, other kinds left out", () => {
    const cards = kindCards(
      [
        st("goal-a", null, 0.9, { source: goalSource }),
        st("t1", null, 0.2, { group: "t" }),
        st("t2", null, 0.1, { group: "t" }),
        st("goal-b", "2026-02-01", 1, { source: goalSource }),
        st("u", "2026-01-01", 1),
        st("w", null, 0.5, { kind: "consistency" }),
      ],
      "strength"
    );
    expect(cards.map(s => s.badge.id)).toEqual(["u", "t1", "goal-b", "goal-a"]);
  });
});

describe("levelOrdinal", () => {
  it("counts the unlocked badges of the same level up to this one", () => {
    const s = (id: string, level: Level, unlockedAt: string | null) =>
      st(id, unlockedAt, unlockedAt ? 1 : 0, { level });
    const all = [
      s("a", "advanced", "2026-01-01"),
      s("b", "beginner", "2026-01-02"),
      s("c", "advanced", "2026-01-03"),
      s("d", "advanced", null),
    ];
    expect(levelOrdinal(all, all[2])).toBe(2);
    expect(levelOrdinal(all, all[3])).toBeNull();
  });
  it("counts badges from the same workout in catalogue order", () => {
    const s = (id: string) => st(id, "2026-01-01", 1, { level: "beginner" as Level });
    const all = [s("a"), s("b"), s("c")];
    expect(all.map(x => levelOrdinal(all, x))).toEqual([1, 2, 3]);
  });
});

describe("statusGroups", () => {
  it("splits into started (closest first), unlocked (newest first) and not started", () => {
    const g = { group: "t" };
    const states = [
      st("old", "2026-01-01", 1),
      st("new", "2026-03-01", 1),
      st("half", null, 0.5),
      st("most", null, 0.9),
      st("none", null, 0),
      // A ladder shows only its next step
      st("t5", null, 0.4, g),
      st("t10", null, 0.2, g),
    ];
    const { inProgress, unlocked, locked } = statusGroups(states);
    expect(inProgress.map(s => s.badge.id)).toEqual(["most", "half", "t5"]);
    expect(unlocked.map(s => s.badge.id)).toEqual(["new", "old"]);
    expect(locked.map(s => s.badge.id)).toEqual(["none"]);
  });
});
