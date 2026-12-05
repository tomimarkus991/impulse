import { describe, expect, it } from "@jest/globals";
import seed from "../../db/seed/exercises.json";
import { laddersFor, progressionsOf } from "../progressions";

const ex = (id: string, links: [string, number][] | null = null, archived = false) => ({
  id,
  archived,
  progressions: links && JSON.stringify(links.map(([of, step]) => ({ of, step }))),
});
const ids = (ladders: { steps: { id: string }[] }[]) => ladders.map(l => l.steps.map(e => e.id));

describe("laddersFor", () => {
  const goal = ex("goal");
  const a = ex("a", [["goal", 1]]);
  const b = ex("b", [["goal", 2]]);
  const other = ex("other");
  const all = [goal, b, a, other];

  it("lists the steps easiest first with the goal last", () => {
    expect(laddersFor(b, all)).toEqual([{ steps: [a, b, goal], goal, index: 1 }]);
    expect(laddersFor(goal, all)[0].index).toBe(2);
  });

  it("is empty for an exercise on no ladder", () => {
    expect(laddersFor(other, all)).toEqual([]);
  });

  it("leaves out archived steps unless asked about", () => {
    const old = ex("a", [["goal", 1]], true);
    const list = [goal, old, b];
    expect(ids(laddersFor(goal, list))).toEqual([["b", "goal"]]);
    expect(ids(laddersFor(old, list))).toEqual([["a", "b", "goal"]]);
  });

  it("puts one exercise on several ladders", () => {
    const pushUp = ex("push-up", [
      ["hspu", 1],
      ["one-arm", 1],
    ]);
    const pike = ex("pike", [["hspu", 2]]);
    const archer = ex("archer", [["one-arm", 2]]);
    const list = [pushUp, pike, archer, ex("hspu"), ex("one-arm")];
    expect(ids(laddersFor(pushUp, list))).toEqual([
      ["push-up", "pike", "hspu"],
      ["push-up", "archer", "one-arm"],
    ]);
  });

  it("shows a goal's own ladder before the ones it is a step on", () => {
    const tuck = ex("tuck", [["lever", 1]]);
    const mid = ex("mid", [["tuck", 1]]);
    const list = [tuck, mid, ex("lever")];
    expect(ids(laddersFor(tuck, list))).toEqual([
      ["mid", "tuck"],
      ["tuck", "lever"],
    ]);
  });

  it("uses the exercise's own list over the library's, even an empty one", () => {
    const pistolStep = seed.find(e => e.name === "Box pistol squat")!;
    expect(progressionsOf(ex(pistolStep.id))).toHaveLength(1);
    expect(progressionsOf({ ...ex(pistolStep.id), progressions: "[]" })).toEqual([]);
  });
});

describe("library progressions", () => {
  const library = seed.map(e => ex(e.id));
  const names = (goal: string) => {
    const g = library.find(e => e.id === seed.find(s => s.name === goal)!.id)!;
    return laddersFor(g, library)[0].steps.map(s => seed.find(e => e.id === s.id)!.name);
  };

  it("leads to Pistol squat from a plain squat, the elevated one in the middle", () => {
    expect(names("Pistol squat")).toEqual([
      "Bodyweight Squat",
      "Bulgarian split squat",
      "Pistol squat negative to bench",
      "Box pistol squat",
      "Elevated pistol squat",
      "Assisted pistol squat",
      "Pistol squat negative",
      "Pistol squat",
    ]);
  });

  it("leads to Front lever through the tucks and half lay", () => {
    expect(names("Front lever")).toEqual([
      "Tuck front lever",
      "Advanced tuck front lever swaps",
      "Advanced tuck front lever",
      "Half lay front lever",
      "Straddle front lever",
      "Front lever",
    ]);
  });

  it("adds Gornation's ladders, with Pull-up and Front lever on several ladders", () => {
    expect(names("Planche")).toEqual([
      "Planche lean",
      "Assisted straddle planche",
      "Straddle planche",
      "Planche",
    ]);
    expect(names("One arm pull-up")).toEqual([
      "Pull-up",
      "Archer pull-up",
      "Typewriter pull-up",
      "Assisted one arm ring pull-up",
      "One arm pull-up",
    ]);
    expect(names("L-sit muscle-up")).toEqual(["Muscle Up", "Slow muscle-up", "L-sit muscle-up"]);
    const frontLever = library.find(e => e.id === seed.find(s => s.name === "Front lever")!.id)!;
    const goals = laddersFor(frontLever, library).map(
      l => seed.find(e => e.id === l.goal.id)!.name
    );
    expect(goals).toEqual(["Front lever", "One arm front lever", "Front lever pull-up"]);
  });

  it("leads from the rings version to Reverse deadlift on a bar", () => {
    expect(names("Reverse deadlift")).toEqual(["Reverse deadlift on rings", "Reverse deadlift"]);
  });

  it("points only at library exercises", () => {
    const known = new Set(seed.map(e => e.id));
    for (const e of library) for (const p of progressionsOf(e)) expect(known.has(p.of)).toBe(true);
  });
});
