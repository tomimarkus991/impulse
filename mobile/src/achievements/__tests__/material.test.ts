import { describe, expect, it } from "@jest/globals";
import { MATERIALS, materialOf } from "../material";
import type { BadgeState } from "../types";

const state = (id: string, unlockedAt: string | null, workoutId: string | null): BadgeState =>
  ({
    badge: { id } as BadgeState["badge"],
    unlockedAt,
    earnedBy: workoutId ? { workoutId } : null,
    progress: unlockedAt ? 1 : 0,
    label: "",
    shinyAt: null,
    shinyBy: null,
  }) as BadgeState;

describe("materialOf", () => {
  it("has twelve materials", () => {
    expect(MATERIALS.map(m => m.name)).toEqual([
      "Chalk",
      "Steel",
      "Glass",
      "Flames",
      "Gold",
      "Titanium",
      "Marble",
      "Carbon",
      "Ice",
      "Aurora",
      "Pool",
      "Damascus",
    ]);
  });
  it("gives a locked badge no material", () => {
    expect(materialOf(state("a", null, null))).toBeNull();
  });
  it("keeps a badge's material for the same workout, and reads the unlock time without one", () => {
    const a = materialOf(state("pull-up-kg-20", "2026-01-01T10:00:00Z", "w1"));
    expect(materialOf(state("pull-up-kg-20", "2026-05-05T10:00:00Z", "w1"))).toBe(a);
    const b = materialOf(state("no-gap-4", "2026-01-01T10:00:00Z", null));
    expect(materialOf(state("no-gap-4", "2026-01-01T10:00:00Z", null))).toBe(b);
  });
  it("spreads badges over all twelve", () => {
    const seen = new Set(
      Array.from(
        { length: 300 },
        (_, i) => materialOf(state(`b${i}`, "2026-01-01", `w${i % 7}`))!.name
      )
    );
    expect(seen.size).toBe(12);
  });
});
