import { describe, expect, it } from "@jest/globals";
import { buildCatalogue, LIB, TRACKS } from "../catalogue";
import { levelOf, levelRank, type Level } from "../levels";
import seed from "../../db/seed/exercises.json";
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
  it("makes a skill badge for every ladder goal, with its level from the exercise", () => {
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
      level: "elite",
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
    expect(all.filter(b => b.source.type === "workouts").map(b => b.level)).toEqual([
      "beginner",
      "beginner",
      "intermediate",
      "advanced",
      "expert",
      "elite",
    ]);
    expect(all.filter(b => b.source.type === "no_gap").map(b => b.level)).toEqual([
      "beginner",
      "intermediate",
      "advanced",
      "expert",
      "elite",
    ]);
    expect(all.filter(b => b.source.type === "no_gap").every(b => b.quiet)).toBe(true);
    expect(all.find(b => b.id === "balanced-month")).toMatchObject({
      level: "intermediate",
      quiet: true,
    });
    expect(all.find(b => b.id === "honest-effort")).toMatchObject({ level: "beginner" });
    expect(all.find(b => b.id === "deload-taken")).toMatchObject({ level: "beginner" });
    expect(all.find(b => b.id === "came-back-steady")).toMatchObject({ level: "intermediate" });
  });
  it("gives each strength step its level (spec 2.2)", () => {
    const all = buildCatalogue(Object.values(LIB).map(id => ex({ id, name: id })));
    const I = "intermediate",
      A = "advanced",
      X = "expert",
      E = "elite";
    const expected: Record<string, Level[]> = {
      "pull-up-kg": [I, I, A, X, E, E],
      "dip-kg": [I, I, I, A, X, E],
      "pull-up-reps": [I, I, A, X, E],
      "push-up-reps": [I, I, A, A],
      "dip-reps": [I, A, X],
      "l-sit-hold": [A, A, X, E],
      "handstand-hold": [A, X, E],
      "pistol-reps": [A, A, X],
    };
    for (const [track, levels] of Object.entries(expected)) {
      expect([track, all.filter(b => b.group === track).map(b => b.level)]).toEqual([
        track,
        levels,
      ]);
    }
  });
  it("never puts a strength step below its exercise's library level (spec 2.2)", () => {
    const lib = seed as { id: string; level: string | null }[];
    for (const t of TRACKS) {
      const floor = levelRank(levelOf(lib.find(e => e.id === t.exerciseId)?.level));
      for (const [value, level] of t.steps) {
        expect([t.id, value, levelRank(level) >= floor]).toEqual([t.id, value, true]);
      }
    }
  });
});
