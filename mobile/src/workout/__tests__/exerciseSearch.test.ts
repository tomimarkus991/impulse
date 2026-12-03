import { describe, expect, it } from "@jest/globals";
import type { SelectExercise } from "../../db/types";
import { groupByPattern, searchExercises } from "../exerciseSearch";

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
