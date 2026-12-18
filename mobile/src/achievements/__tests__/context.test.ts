import { describe, expect, it } from "@jest/globals";
import { contextLine } from "../context";
import type { Badge, BadgeState } from "../types";

const at = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12).toISOString();
const step = (value: number, unlockedAt: string | null): BadgeState => {
  const badge: Badge = {
    id: `pull-up-kg-${value}`,
    kind: "strength",
    name: `Pull-up +${value} kg`,
    rule: "",
    level: "intermediate",
    mark: { glyph: "smart", main: "", sub: "" },
    group: "pull-up-kg",
    source: { type: "track", trackId: "pull-up-kg", exerciseId: "p", metric: "load", value },
  };
  return {
    badge,
    unlockedAt,
    earnedBy: unlockedAt ? { workoutId: "w", setId: "s" } : null,
    progress: unlockedAt ? 1 : 0,
    label: "",
    shinyAt: null,
    shinyBy: null,
  };
};

describe("contextLine", () => {
  it("says how long the step before took", () => {
    const all = [step(10, at(2026, 1, 1)), step(20, at(2026, 3, 1)), step(30, at(2026, 11, 1))];
    expect(contextLine(all[2], all, "3 reps · +30 kg")).toBe(
      "3 reps · +30 kg · after 8 months at +20 kg"
    );
  });
  it("is the set alone for a track's first step", () => {
    const all = [step(10, at(2026, 1, 1))];
    expect(contextLine(all[0], all, "5 reps")).toBe("5 reps");
  });
  it("leaves out a Shiny's step before", () => {
    const all = [step(10, at(2026, 1, 1)), step(20, at(2026, 3, 1))];
    expect(contextLine(all[1], all, "1 rep", true)).toBe("1 rep");
  });
  it("is nothing for a workout-based badge", () => {
    const s = { ...step(10, at(2026, 1, 1)), earnedBy: { workoutId: "w" } };
    expect(contextLine(s, [s], null)).toBeNull();
  });
});
