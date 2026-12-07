import { describe, expect, it } from "@jest/globals";
import type { SelectExercise } from "../../db/types";
import {
  abbreviationsIn,
  groupByPattern,
  matchesQuery,
  searchExercises,
  spellOut,
} from "../exerciseSearch";

const ex = (id: string, name: string, pattern: string, archived = false): SelectExercise => ({
  id,
  name,
  pattern,
  archived,
  kind: "reps",
  perSide: false,
  loadStyle: "bodyweight",
  areas: "[]",
  image: null,
  video: null,
  muscles: null,
  gluteParts: null,
  equipment: null,
  level: null,
  instructions: null,
  progressions: null,
  loadStepKg: null,
  timeStepSec: null,
  warmups: true,
  warmupExerciseId: null,
});

const all = [
  ex("1", "Pull-up", "vertical_pull"),
  ex("2", "Chin-up", "vertical_pull"),
  ex("3", "Push-up", "horizontal_push"),
  ex("4", "Old pull-up", "vertical_pull", true),
];

describe("searchExercises", () => {
  it("matches name case-insensitively and hides archived", () => {
    expect(searchExercises(all, "PULL", null).map(e => e.id)).toEqual(["1"]);
  });

  it("filters by pattern", () => {
    expect(searchExercises(all, "", "vertical_pull").map(e => e.id)).toEqual(["2", "1"]);
  });

  it("can include archived for the library screen", () => {
    expect(searchExercises(all, "pull", null, { includeArchived: true }).map(e => e.id)).toEqual([
      "4",
      "1",
    ]);
  });
});

describe("matchesQuery", () => {
  it.each([
    ["Handstand Push-Ups", "handstand pushups"],
    ["Handstand Push-Ups", "handstand push-ups"],
    ["Handstand Push-Ups", "handstand push up"],
    ["Wall HSPU", "hspu"],
    ["Wall HSPU", "handstand push-ups"],
    ["Wall HSPU", "wall handstand pushup"],
    ["Pull-up", "pullups"],
    ["Pull-up", "PULL"],
    ["Hammer Grip Incline DB Bench Press", "incline dumbbell"],
  ])("%s is found by %s", (name, query) => {
    expect(matchesQuery(name, query)).toBe(true);
  });

  it.each([
    ["Pull-up", "push"],
    ["Wall handstand", "hspu"],
    // A short form is only spelled out when the user picks the suggestion
    ["Handstand Push-Ups", "hspu"],
    // Only a whole word in a name is a short form
    ["Floor press", "front lever"],
  ])("%s is not found by %s", (name, query) => {
    expect(matchesQuery(name, query)).toBe(false);
  });
});

describe("abbreviations", () => {
  it("offers whole-word short forms once each", () => {
    expect(abbreviationsIn("Tuck FL fl floor")).toEqual([{ short: "fl", long: "front lever" }]);
    expect(abbreviationsIn("fly")).toEqual([]);
  });

  it("spells out only that short form", () => {
    expect(spellOut("Tuck FL raise", "fl")).toBe("Tuck front lever raise");
    expect(spellOut("HP pike hspu", "hp")).toBe("high parallettes pike hspu");
  });
});

describe("groupByPattern", () => {
  it("groups in PATTERNS order and sorts by name", () => {
    expect(groupByPattern(all.slice(0, 3)).map(g => [g.pattern, g.items.map(e => e.name)])).toEqual(
      [
        ["vertical_pull", ["Chin-up", "Pull-up"]],
        ["horizontal_push", ["Push-up"]],
      ]
    );
  });
});
