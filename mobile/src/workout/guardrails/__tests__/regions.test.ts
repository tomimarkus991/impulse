import { describe, expect, it } from "@jest/globals";
import { exerciseRegions, regionOf, regionSpot, regionsOf } from "../regions";

describe("regionOf", () => {
  it("joins the muscle and joint names of one place on the body", () => {
    expect(regionOf({ kind: "muscle", part: "traps" })).toBe("traps");
    expect(regionOf({ kind: "joint", part: "trapezius_neck" })).toBe("traps");
    expect(regionOf({ kind: "muscle", part: "shoulders" })).toBe("shoulder");
    expect(regionOf({ kind: "joint", part: "shoulder" })).toBe("shoulder");
    expect(regionOf({ kind: "muscle", part: "lower_back" })).toBe("lower_back");
    expect(regionOf({ kind: "joint", part: "lower_back" })).toBe("lower_back");
  });

  it("keeps any other part as itself, even one named like an object property", () => {
    expect(regionOf({ kind: "joint", part: "elbow" })).toBe("elbow");
    expect(regionOf({ kind: "muscle", part: "biceps" })).toBe("biceps");
    expect(regionOf({ kind: "muscle", part: "toString" })).toBe("toString");
  });
});

describe("regionsOf", () => {
  it("covers its joints and its main and other muscles", () => {
    expect(
      regionsOf({
        areas: ["wrist", "shoulder", "trapezius_neck"],
        muscles: { primary: ["shoulders"], secondary: ["traps", "triceps"] },
      }).sort()
    ).toEqual(["shoulder", "traps", "triceps", "wrist"]);
  });
});

describe("exerciseRegions", () => {
  const exercise = (extra: Partial<Parameters<typeof exerciseRegions>[0]> = {}) => ({
    id: "not-in-library",
    areas: '["elbow"]',
    muscles: '{"primary":["lats"],"secondary":["traps"]}',
    gluteParts: null,
    equipment: null,
    level: null,
    instructions: null,
    ...extra,
  });

  it("reads the exercise's own areas and muscles", () => {
    expect(exerciseRegions(exercise()).sort()).toEqual(["elbow", "lats", "traps"]);
  });

  it("reads bad areas JSON as none", () => {
    expect(exerciseRegions(exercise({ areas: "nope" })).sort()).toEqual(["lats", "traps"]);
  });
});

describe("regionSpot", () => {
  it("names the latest row's part, with the side every row with a side agrees on", () => {
    expect(
      regionSpot([
        { kind: "joint", part: "trapezius_neck", side: null },
        { kind: "muscle", part: "traps", side: "right" },
      ])
    ).toEqual({ kind: "muscle", part: "traps", side: "right" });
  });

  it("leaves the side out when the rows disagree", () => {
    expect(
      regionSpot([
        { kind: "joint", part: "elbow", side: "left" },
        { kind: "joint", part: "elbow", side: "right" },
      ])
    ).toEqual({ kind: "joint", part: "elbow", side: null });
  });
});
