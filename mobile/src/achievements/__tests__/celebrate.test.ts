import { describe, expect, it } from "@jest/globals";
import { finishCelebration, momentOf, quietToCelebrate, shinyHere } from "../celebrate";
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
const st = (id: string, level: Level, p: Partial<BadgeState> = {}, b: Partial<Badge> = {}) =>
  ({
    badge: badge(id, { level, ...b }),
    unlockedAt: "2026-12-18T10:00:00.000Z",
    earnedBy: { workoutId: "w" },
    progress: 1,
    label: "",
    shinyAt: null,
    shinyBy: null,
    ...p,
  }) as BadgeState;

describe("momentOf", () => {
  it("gives each level its moment (spec 4)", () => {
    expect(momentOf("beginner")).toBe("line");
    expect(momentOf("intermediate")).toBe("line");
    expect(momentOf("advanced")).toBe("card");
    expect(momentOf("expert")).toBe("flip");
    expect(momentOf("elite")).toBe("reveal");
  });
});

describe("finishCelebration", () => {
  it("gives the highest unlock the moment and lists the rest", () => {
    const r = finishCelebration([st("a", "beginner"), st("e", "expert"), st("v", "advanced")], "w");
    expect(r.top?.badge.id).toBe("e");
    expect(r.moment).toBe("flip");
    expect(r.rest.map(s => s.badge.id)).toEqual(["v", "a"]);
  });

  it("still shows the top Beginner or Intermediate unlock as a card, with no moment", () => {
    const r = finishCelebration([st("a", "beginner"), st("i", "intermediate")], "w");
    expect(r.top?.badge.id).toBe("i");
    expect(r.moment).toBe("line");
    expect(r.rest.map(s => s.badge.id)).toEqual(["a"]);
  });

  it("has no card when the workout only made badges Shiny", () => {
    const comeback = st("old", "elite", {
      earnedBy: { workoutId: "before" },
      shinyAt: "2026-12-18T10:00:00.000Z",
      shinyBy: { workoutId: "w" },
    });
    const r = finishCelebration([comeback], "w");
    expect(r.top).toBeNull();
    expect(r.rest.map(s => s.badge.id)).toEqual(["old"]);
  });

  it("never gives a Shiny comeback the moment", () => {
    const comeback = st("old", "elite", {
      earnedBy: { workoutId: "before" },
      shinyAt: "2026-12-18T10:00:00.000Z",
      shinyBy: { workoutId: "w" },
    });
    expect(shinyHere(comeback, "w")).toBe(true);
    const r = finishCelebration([comeback, st("v", "advanced")], "w");
    expect(r.top?.badge.id).toBe("v");
    expect(r.rest.map(s => s.badge.id)).toEqual(["old"]);
  });
});

describe("quietToCelebrate", () => {
  const quiet = (id: string, level: Level, unlocked = true) =>
    st(id, level, unlocked ? {} : { unlockedAt: null, earnedBy: null }, { quiet: true });

  it("marks every unlocked quiet badge on first run and plays nothing", () => {
    const r = quietToCelebrate(
      [quiet("q1", "elite"), quiet("q2", "beginner", false), st("loud", "elite")],
      null
    );
    expect(r).toEqual({ celebrated: ["q1"], play: null });
  });

  it("plays the highest new quiet badge from Advanced up", () => {
    const r = quietToCelebrate(
      [quiet("old", "elite"), quiet("q1", "advanced"), quiet("q2", "expert")],
      ["old"]
    );
    expect(r.celebrated).toEqual(["old", "q1", "q2"]);
    expect(r.play?.badge.id).toBe("q2");
  });

  it("marks but doesn't play a new Beginner or Intermediate quiet badge", () => {
    const r = quietToCelebrate([quiet("q1", "intermediate")], []);
    expect(r).toEqual({ celebrated: ["q1"], play: null });
  });

  it("does nothing when nothing is new", () => {
    expect(quietToCelebrate([quiet("q1", "elite")], ["q1"])).toEqual({
      celebrated: ["q1"],
      play: null,
    });
  });
});
