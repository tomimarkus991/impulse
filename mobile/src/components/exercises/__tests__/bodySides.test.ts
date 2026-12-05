import { describe, expect, it } from "@jest/globals";
import { BACK, FRONT } from "../bodyPaths";
import { handSide, musclePathSides, sideAt } from "../bodySides";

const sidesOf = (view: typeof FRONT, muscle: string) =>
  view.muscles.flatMap((m, i) => (m.muscle === muscle ? [musclePathSides(view)[i]] : []));

describe("body sides", () => {
  it("gives each copy of a paired muscle its own side", () => {
    for (const view of [FRONT, BACK]) {
      for (const muscle of new Set(view.muscles.map(m => m.muscle))) {
        const sides = sidesOf(view, muscle);
        if (sides.length === 2) expect([...sides].sort()).toEqual(["left", "right"]);
        else expect(sides).toEqual([null]);
      }
    }
  });

  it("mirrors the front figure: its left half is the person's right", () => {
    expect(sideAt(FRONT, 100)).toBe("right");
    expect(sideAt(BACK, 100)).toBe("left");
    expect(sideAt(FRONT, 330)).toBeNull();
  });

  it("matches a muscle's side on both figures", () => {
    // The front's quad near the middle-left starts at x 327: still the person's right
    const frontQuads = FRONT.muscles.flatMap((m, i) =>
      m.muscle === "quads" ? [[m.d.slice(1, 4), musclePathSides(FRONT)[i]]] : []
    );
    expect(frontQuads).toEqual([
      ["452", "left"],
      ["327", "right"],
    ]);
    expect(sidesOf(BACK, "traps")).toEqual([null]);
    expect(sidesOf(FRONT, "traps").sort()).toEqual(["left", "right"]);
  });

  it("puts the hands and the neck on the right sides", () => {
    expect(FRONT.hands.map(d => handSide(FRONT, d)).sort()).toEqual([
      "left",
      "left",
      "right",
      "right",
    ]);
    const neck = BACK.joints.find(j => j.area === "trapezius_neck")!;
    expect(sideAt(BACK, neck.x)).toBeNull();
  });
});
