import { describe, expect, it } from "@jest/globals";
import { buildCatalogue, LIB } from "../catalogue";
import type { SelectExercise } from "../../db/types";

const ex = (p: Partial<SelectExercise> & { id: string; name: string }): SelectExercise =>
  ({
    archived: false,
    progressions: null,
    level: null,
    muscles: null,
    gluteParts: null,
    equipment: null,
    instructions: null,
    ...p,
  }) as SelectExercise;

describe("buildCatalogue", () => {
  it("makes a skill badge for every ladder goal, with its tier from level", () => {
    const goal = ex({ id: "g", name: "Tuck Lever", level: "elite" });
    const step = ex({
      id: "s",
      name: "Hang",
      progressions: JSON.stringify([{ of: "g", step: 1 }]),
    });
    const skills = buildCatalogue([goal, step]).filter(b => b.kind === "skill");
    expect(skills).toHaveLength(1);
    expect(skills[0]).toMatchObject({
      id: "skill-g",
      name: "Tuck Lever",
      tier: "gold",
      art: ["tuck-lever"],
    });
  });
  it("leaves out an archived goal", () => {
    const goal = ex({ id: "g", name: "Goal", archived: true });
    const step = ex({
      id: "s",
      name: "Step",
      progressions: JSON.stringify([{ of: "g", step: 1 }]),
    });
    expect(buildCatalogue([goal, step]).filter(b => b.kind === "skill")).toHaveLength(0);
  });
  it("adds a track only when its exercise is there", () => {
    const pull = ex({ id: LIB.pullUp, name: "Pull-up" });
    const ids = buildCatalogue([pull])
      .filter(b => b.kind === "strength")
      .map(b => b.id);
    expect(ids).toContain("pull-up-kg-20");
    expect(ids).toContain("pull-up-reps-15");
    expect(ids.some(id => id.startsWith("dip-"))).toBe(false);
  });
  it("gives a track its own art first, then the exercise's", () => {
    const pull = ex({ id: LIB.pullUp, name: "Pull-up" });
    const kg = buildCatalogue([pull]).find(b => b.id === "pull-up-kg-5")!;
    expect(kg.art).toEqual(["pull-up-weighted", "pull-up"]);
    expect(kg.group).toBe("pull-up-kg");
  });
  it("always has counts, streaks and the smart badges, streaks quiet", () => {
    const all = buildCatalogue([]);
    expect(all.filter(b => b.source.type === "workouts").map(b => b.tier)).toEqual([
      "chalk",
      "grip",
      "iron",
      "steel",
      "gold",
      "prism",
    ]);
    expect(all.filter(b => b.source.type === "no_gap").every(b => b.quiet)).toBe(true);
    expect(all.find(b => b.id === "balanced-month")).toMatchObject({ tier: "holo", quiet: true });
    expect(all.find(b => b.id === "honest-effort")).toMatchObject({ tier: "iron" });
  });
});
