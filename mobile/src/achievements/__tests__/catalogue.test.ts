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
  it("makes a skill badge for every ladder exercise, easiest first, grouped per ladder", () => {
    const goal = ex({ id: "g", name: "Front lever", level: "expert" });
    const a = ex({
      id: "a",
      name: "Tuck",
      level: "intermediate",
      progressions: JSON.stringify([{ of: "g", step: 1 }]),
    });
    const b = ex({
      id: "b",
      name: "Straddle",
      level: "advanced",
      progressions: JSON.stringify([{ of: "g", step: 2 }]),
    });
    const skills = buildCatalogue([goal, b, a]).filter(x => x.kind === "skill");
    expect(skills.map(s => [s.id, s.level, s.group, s.ladder])).toEqual([
      [
        "skill-a",
        "intermediate",
        "ladder-g",
        { goalId: "g", goalName: "Front lever", step: 1, of: 3 },
      ],
      ["skill-b", "advanced", "ladder-g", { goalId: "g", goalName: "Front lever", step: 2, of: 3 }],
      ["skill-g", "expert", "ladder-g", { goalId: "g", goalName: "Front lever", step: 3, of: 3 }],
    ]);
  });
  it("keeps a skill's name and rule from the exercise", () => {
    const goal = ex({ id: "g", name: "Tuck Lever", level: "elite" });
    const step = ex({
      id: "s",
      name: "Hang",
      progressions: JSON.stringify([{ of: "g", step: 1 }]),
    });
    expect(buildCatalogue([goal, step]).find(b => b.id === "skill-g")).toMatchObject({
      name: "Tuck Lever",
      rule: "Do a working set of Tuck Lever",
      level: "elite",
    });
  });
  it("puts a step on several ladders on its first one only", () => {
    const hspu = ex({ id: "h", name: "HSPU" });
    const oap = ex({ id: "o", name: "One-arm push-up" });
    const push = ex({
      id: "p",
      name: "Push-up",
      progressions: JSON.stringify([
        { of: "h", step: 1 },
        { of: "o", step: 1 },
      ]),
    });
    const skills = buildCatalogue([hspu, oap, push]).filter(x => x.kind === "skill");
    expect(skills.filter(s => s.id === "skill-p")).toHaveLength(1);
    expect(skills.find(s => s.id === "skill-p")!.group).toBe("ladder-h");
  });
  it("keeps a goal that is also a step of a harder ladder on its own ladder", () => {
    const oafl = ex({ id: "o", name: "One-arm front lever" });
    const fl = ex({
      id: "f",
      name: "Front lever",
      progressions: JSON.stringify([{ of: "o", step: 2 }]),
    });
    const tuck = ex({
      id: "t",
      name: "Tuck",
      progressions: JSON.stringify([{ of: "f", step: 1 }]),
    });
    const skills = buildCatalogue([oafl, fl, tuck]).filter(x => x.kind === "skill");
    expect(skills.filter(s => s.id === "skill-f").map(s => s.group)).toEqual(["ladder-f"]);
    expect(skills.filter(s => s.group === "ladder-o").map(s => s.id)).toEqual(["skill-o"]);
  });
  it("gives an exercise with no level the Beginner level", () => {
    const goal = ex({ id: "g", name: "Goal" });
    const step = ex({
      id: "s",
      name: "Step",
      progressions: JSON.stringify([{ of: "g", step: 1 }]),
    });
    expect(buildCatalogue([goal, step]).find(b => b.id === "skill-s")!.level).toBe("beginner");
  });
  it("leaves out an archived goal", () => {
    const goal = ex({ id: "g", name: "Goal", archived: true });
    const step = ex({
      id: "s",
      name: "Step",
      progressions: JSON.stringify([{ of: "g", step: 1 }]),
    });
    // The step is left out too: with its goal gone it has no ladder left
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
  it("groups a track's steps", () => {
    const pull = ex({ id: LIB.pullUp, name: "Pull-up" });
    const kg = buildCatalogue([pull]).find(b => b.id === "pull-up-kg-5")!;
    expect(kg.group).toBe("pull-up-kg");
  });
  it("marks each kind of badge (plan 2 table)", () => {
    const goal = ex({ id: "g", name: "Front lever", pattern: "straight_arm" });
    const step = ex({
      id: "s",
      name: "Tuck lever",
      pattern: "straight_arm",
      progressions: JSON.stringify([{ of: "g", step: 1 }]),
    });
    const pull = ex({ id: LIB.pullUp, name: "Pull-up", pattern: "vertical_pull" });
    const all = buildCatalogue([goal, step, pull]);
    const mark = (id: string) => all.find(b => b.id === id)!.mark;
    expect(mark("skill-s")).toEqual({
      glyph: "straight_arm",
      main: "Tuck lever",
      sub: "Step 1 of 2 · Front lever",
    });
    expect(mark("skill-g")).toEqual({
      glyph: "straight_arm",
      main: "Front lever",
      sub: "2-step ladder",
    });
    expect(mark("pull-up-kg-20")).toEqual({
      glyph: "vertical_pull",
      main: "+20 kg",
      sub: "Weighted pull-up",
    });
    expect(mark("pull-up-reps-10")).toEqual({
      glyph: "vertical_pull",
      main: "10",
      sub: "Pull-ups",
    });
    expect(mark("workouts-25")).toEqual({ glyph: "workouts", main: "25", sub: "workouts" });
    expect(mark("no-gap-12")).toEqual({ glyph: "streaks", main: "12", sub: "weeks on plan" });
    expect(mark("balanced-month")).toEqual({
      glyph: "smart",
      main: "Balanced month",
      sub: "Smart training",
    });
  });

  it("names the no-gap badges by the plan, not as a streak", () => {
    const badge = buildCatalogue([]).find(b => b.id === "no-gap-12")!;
    expect(badge.name).toBe("12 weeks on plan");
    expect(badge.rule).toBe(
      "Every planned session done, 12 weeks in a row. Sick and away days don't break it"
    );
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
