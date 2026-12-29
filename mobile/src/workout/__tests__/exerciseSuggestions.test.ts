import { describe, expect, it } from "@jest/globals";
import type { SelectExercise } from "../../db/types";
import { samePattern, suggestedPatterns, suggestExercises } from "../exerciseSuggestions";

const ex = (id: string, name: string, pattern: string, archived = false) =>
  ({
    id,
    name,
    pattern,
    archived,
    kind: "reps",
    perSide: false,
    loadStyle: "bodyweight",
    areas: "[]",
    image: null,
  }) as SelectExercise;

// Pull-up and Chin-up are seed ids, listed in that order in the seed file
const PULL_UP = "9b41d6e8-b97a-4ce0-8553-d35f21b20e7e";
const CHIN_UP = "75317289-2da4-4bc0-b605-857314b7e965";
const library = [
  ex("mine", "A custom pull", "vertical_pull"),
  ex(CHIN_UP, "Chin-up", "vertical_pull"),
  ex(PULL_UP, "Pull-up", "vertical_pull"),
  ex("row", "Band row", "horizontal_pull"),
  ex("dip", "Dip", "vertical_push"),
  ex("pushup", "Push-up", "horizontal_push"),
  ex("old", "Old pull", "vertical_pull", true),
  ex("squat", "Squat", "legs"),
];

describe("suggestedPatterns", () => {
  it("knows preset names regardless of case and spaces", () => {
    expect(suggestedPatterns("  pull ")).toContain("vertical_pull");
    expect(suggestedPatterns("Lower Body")).toEqual(["legs"]);
  });
  it("returns null for a name it doesn't know", () => {
    expect(suggestedPatterns("Tuesday session")).toBeNull();
  });
});

describe("suggestExercises", () => {
  it("lists the app's exercises in seed order before the user's own", () => {
    const names = suggestExercises("Pull", library, [], 10).map(e => e.name);
    expect(names.slice(0, 2)).toEqual(["Pull-up", "Band row"]);
    expect(names.indexOf("Chin-up")).toBeLessThan(names.indexOf("A custom pull"));
  });
  it("skips exercises already in the preset and archived ones", () => {
    const names = suggestExercises("Pull", library, [PULL_UP], 10).map(e => e.name);
    expect(names).not.toContain("Pull-up");
    expect(names).not.toContain("Old pull");
  });
  it("takes turns between patterns", () => {
    const names = suggestExercises("Upper body", library, [], 4).map(e => e.name);
    expect(names).toEqual(["Pull-up", "Band row", "Dip", "Push-up"]);
  });
  it("suggests up to 32 by default", () => {
    const legs = Array.from({ length: 40 }, (_, i) => ex(`leg${i}`, `Leg ${i}`, "legs"));
    expect(suggestExercises("Legs", legs, [])).toHaveLength(32);
    expect(suggestExercises("Legs", legs.slice(0, 20), [])).toHaveLength(20);
  });
  it("suggests nothing for an unknown preset name", () => {
    expect(suggestExercises("My day", library, [])).toEqual([]);
  });

  it("suggests the library's warm-up exercises for a preset named Warm-up", () => {
    // Arm Circles is tagged warm-up; Pull-up isn't
    const armCircles = ex("cf5eb98b-f290-531b-b705-4f0198b78153", "Arm Circles", "mobility");
    const withWarmup = [...library, armCircles];
    for (const name of ["Warm-up", "warmup", " Warm up "])
      expect(suggestExercises(name, withWarmup, []).map(e => e.id)).toEqual([armCircles.id]);
    expect(suggestExercises("Warm-up", withWarmup, [armCircles.id])).toEqual([]);
  });
});

describe("samePattern", () => {
  it("suggests the other exercises of its movement pattern, the app's own first", () => {
    const row = library.find(e => e.id === "mine")!;
    expect(samePattern(row, library).map(e => e.id)).toEqual([PULL_UP, CHIN_UP]);
  });
  it("is empty when nothing else shares the pattern", () => {
    expect(samePattern(library.find(e => e.id === "squat")!, library)).toEqual([]);
  });
});

// Library ids with their tags: Pistol squat advanced (seed 66), Bodyweight Squat beginner (157),
// Explosive pull-up advanced (2); Pull-up is intermediate (0)
const PISTOL = "d6d4e589-9336-41b7-824f-019bc6b389e3";
const BW_SQUAT = "76a059ae-1d97-5568-8a4f-3a8bd55d9833";
const EXPLOSIVE = "53367f45-dbb7-40a7-b5df-ef20e956c27c";

describe("suggestExercises with a level", () => {
  const legs = [ex(BW_SQUAT, "Bodyweight Squat", "legs"), ex(PISTOL, "Pistol squat", "legs")];
  const pulls = [
    ex(PULL_UP, "Pull-up", "vertical_pull"),
    ex(EXPLOSIVE, "Explosive pull-up", "vertical_pull"),
  ];
  const names = (list: SelectExercise[]) => list.map(e => e.name);

  it("puts the easier exercise first for someone new", () => {
    expect(names(suggestExercises("Legs", legs, []))).toEqual(["Pistol squat", "Bodyweight Squat"]);
    expect(names(suggestExercises("Legs", legs, [], 32, "new"))).toEqual([
      "Bodyweight Squat",
      "Pistol squat",
    ]);
  });

  it("puts the harder exercise first for someone advanced", () => {
    expect(names(suggestExercises("Pull", pulls, []))).toEqual(["Pull-up", "Explosive pull-up"]);
    expect(names(suggestExercises("Pull", pulls, [], 32, "advanced"))).toEqual([
      "Explosive pull-up",
      "Pull-up",
    ]);
  });

  it("never removes an exercise", () => {
    const all = suggestExercises("Pull", library, [], 10);
    for (const level of ["new", "some", "advanced"] as const) {
      expect(suggestExercises("Pull", library, [], 10, level)).toHaveLength(all.length);
    }
  });
});
