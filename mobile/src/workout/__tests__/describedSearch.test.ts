import { describe, expect, it } from "@jest/globals";
import library from "../../db/seed/exercises.json";
import { describedMatches } from "../exerciseSearch";

type Item = { id: string; name: string; muscles: string[]; instructions: string[] };

const describe_ = (e: Item) => e;

const item = (name: string, muscles: string[] = [], instructions: string[] = []): Item => ({
  id: name,
  name,
  muscles,
  instructions,
});

// The real library, as the picker searches it
const real: Item[] = (
  library as { id: string; name: string; muscles: { primary: string[] }; instructions: string[] }[]
).map(e => ({ id: e.id, name: e.name, muscles: e.muscles.primary, instructions: e.instructions }));

const top = (query: string, n = 6) => describedMatches(real, query, describe_, n).map(e => e.name);

describe("describedMatches", () => {
  it("finds Prone press-up by its other name, McKenzie", () => {
    expect(top("mckenzie")[0]).toBe("Prone press-up");
    expect(top("mckenzie press up")[0]).toBe("Prone press-up");
  });

  it("finds side bends from bending left and right", () => {
    const names = top("bending to left and right");
    expect(names.length).toBeGreaterThan(0);
    expect(names.every(n => /side bend/i.test(n))).toBe(true);
  });

  it("finds twists and rotations from twisting the torso", () => {
    expect(top("twisting torso")).toEqual(
      expect.arrayContaining(["Torso Rotation", "Russian Twist"])
    );
  });

  it("weighs a word in the name over one in the instructions", () => {
    const items = [item("Plank", [], ["Do not bend at the side"]), item("Side bend")];
    expect(describedMatches(items, "bend side", describe_).map(e => e.name)).toEqual([
      "Side bend",
      "Plank",
    ]);
  });

  it("matches muscles", () => {
    const items = [item("Russian twist", ["obliques"]), item("Curl", ["biceps"])];
    expect(describedMatches(items, "waist", describe_).map(e => e.name)).toEqual(["Russian twist"]);
  });

  it("needs every word of a short query and all but one of a longer one", () => {
    const items = [item("Knee raise", [], ["Hang from a bar"]), item("Hug knees")];
    expect(describedMatches(items, "hanging knee", describe_).map(e => e.name)).toEqual([
      "Knee raise",
    ]);
    expect(describedMatches(items, "hanging knees chest", describe_).map(e => e.name)).toEqual([
      "Knee raise",
    ]);
  });

  it("ignores filler words and finds nothing for them alone", () => {
    expect(describedMatches(real, "to the and", describe_)).toEqual([]);
  });
});
