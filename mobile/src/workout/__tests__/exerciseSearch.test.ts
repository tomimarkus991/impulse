import { describe, expect, it } from "@jest/globals";
import type { SelectExercise } from "../../db/types";
import {
  abbreviationsIn,
  bestMatches,
  groupByPattern,
  MATCH,
  matchesQuery,
  matchScore,
  modifierLabel,
  modifierMatches,
  searchExercises,
  searchWithModifiers,
  spellOut,
  splitModifiers,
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
  settings: null,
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

describe("typos", () => {
  it.each([
    ["Pull-up", "pullupp"],
    ["Pull-up", "pul up"],
    ["Pull-up", "pull upp"],
    ["Pull-up", "pyll-up"],
    ["Australian pull-up", "pullupp"],
    ["Handstand Push-Ups", "handstnd"],
    ["Handstand Push-Ups", "handstnad pushup"],
  ])("%s is found by %s", (name, query) => {
    expect(matchesQuery(name, query)).toBe(true);
  });

  it.each([
    // Under 4 letters typed, no typo is forgiven
    ["Pull-up", "pyl"],
    // One typo for 4–7 letters: two is too many
    ["Pull-up", "pulupp"],
    // A typo counts only at a word's start, not in the middle of one
    ["Hip thrust", "rsut"],
    ["Pull-up", "push"],
  ])("%s is not found by %s", (name, query) => {
    expect(matchesQuery(name, query)).toBe(false);
  });
});

describe("matchScore", () => {
  it("ranks exact, near exact, start, word start, typo, then contains", () => {
    expect(matchScore("Pull-up", "pull up")).toBe(MATCH.exact);
    expect(matchScore("Pull-ups", "pullup")).toBe(MATCH.exact);
    expect(matchScore("Pull-up", "pullupp")).toBe(MATCH.nearExact);
    expect(matchScore("Pull-up negative", "pullup")).toBe(MATCH.start);
    expect(matchScore("Australian pull-up", "pull up")).toBe(MATCH.wordStart);
    expect(matchScore("Pull-up negative", "pullupp")).toBe(MATCH.typo);
    expect(matchScore("Pull-up", "llup")).toBe(MATCH.contains);
    expect(matchScore("Pull-up", "squat")).toBeNull();
  });
});

describe("bestMatches", () => {
  const lib = [
    ex("a", "Australian pull-up", "horizontal_pull"),
    ex("b", "Archer pull-up", "vertical_pull"),
    ex("c", "Pull-up negative", "vertical_pull"),
    ex("d", "Pull-up", "vertical_pull"),
    ex("e", "Explosive pull-up", "vertical_pull"),
    ex("f", "Band Pull Apart", "horizontal_pull"),
  ];

  it("puts the exact name first, then names starting with it, then word starts", () => {
    expect(bestMatches(lib, "pull up").map(e => e.name)).toEqual([
      "Pull-up",
      "Pull-up negative",
      "Archer pull-up",
      "Explosive pull-up",
    ]);
  });

  it("finds Pull-up first through a typo", () => {
    expect(bestMatches(lib, "pullupp")[0].name).toBe("Pull-up");
  });

  it("puts Pull-up with a typo above a name that runs into the query", () => {
    const withRocky = [...lib, ex("g", "Rocky Pull-Ups/Pulldowns", "vertical_pull")];
    expect(bestMatches(withRocky, "pullupp").map(e => e.name)[0]).toBe("Pull-up");
  });

  it("adds no typo matches when enough names match as typed", () => {
    expect(searchExercises(lib, "pull up", null).map(e => e.name)).not.toContain("Band Pull Apart");
  });

  it("is empty without a query", () => {
    expect(bestMatches(lib, "  ")).toEqual([]);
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

describe("splitModifiers", () => {
  it("takes band and style words out of the query", () => {
    expect(splitModifiers("banded pull up")).toEqual({
      rest: "pull up",
      band: true,
      weighted: false,
      styles: [],
    });
    expect(splitModifiers("Explosive push-up")).toEqual({
      rest: "push-up",
      band: false,
      weighted: false,
      styles: ["explosive"],
    });
  });

  it.each([
    ["band", { band: true }],
    ["bands", { band: true }],
    ["plyo", { styles: ["explosive"] }],
    ["plyometric", { styles: ["explosive"] }],
    ["slow", { styles: ["slow"] }],
    ["tempo", { styles: ["slow"] }],
    ["eccentric", { styles: ["slowEccentric"] }],
    ["negatives", { styles: ["slowEccentric"] }],
    ["pause", { styles: ["paused"] }],
    ["paused", { styles: ["paused"] }],
    ["partial", { styles: ["partialRange"] }],
    ["kipping", { styles: ["kipping"] }],
    ["weighted", { weighted: true }],
    ["loaded", { weighted: true }],
  ])("knows %s", (word, expected) => {
    expect(splitModifiers(`${word} dip`)).toEqual({
      rest: "dip",
      band: false,
      weighted: false,
      styles: [],
      ...expected,
    });
  });

  it("combines several and drops repeats", () => {
    expect(splitModifiers("slow tempo banded negative chin up")).toEqual({
      rest: "chin up",
      band: true,
      weighted: false,
      styles: ["slow", "slowEccentric"],
    });
  });

  it("leaves a query without modifiers as it is", () => {
    expect(splitModifiers("  front lever ")).toEqual({
      rest: "front lever",
      band: false,
      weighted: false,
      styles: [],
    });
  });
});

describe("modifierLabel", () => {
  it("names the band, the styles, or both", () => {
    expect(modifierLabel({ band: true, weighted: false, styles: [] })).toBe("With a band");
    expect(modifierLabel({ band: false, weighted: false, styles: ["explosive"] })).toBe(
      "Explosive"
    );
    expect(modifierLabel({ band: true, weighted: false, styles: ["slow", "paused"] })).toBe(
      "Slow, paused, with a band"
    );
    expect(modifierLabel({ band: false, weighted: true, styles: [] })).toBe("Weighted");
    expect(modifierLabel({ band: true, weighted: true, styles: ["slow"] })).toBe(
      "Slow, weighted, with a band"
    );
  });
});

describe("modifierMatches", () => {
  const lib = [
    ex("1", "Pull-up", "vertical_pull"),
    ex("2", "Wide pull-up", "vertical_pull"),
    ex("3", "Explosive pull-up", "vertical_pull"),
    ex("4", "Band pull-apart", "horizontal_pull"),
    ex("5", "Push-up", "horizontal_push"),
    ex("6", "Archived pull-up", "vertical_pull", true),
  ];

  it("finds the exercises the query names without its modifiers, the closest first", () => {
    const { modifiers, items } = modifierMatches(lib, "banded pull up");
    expect(modifiers).toEqual({ band: true, weighted: false, styles: [] });
    expect(items.map(e => e.name)).toEqual(["Pull-up", "Explosive pull-up", "Wide pull-up"]);
  });

  it("skips what already matches the whole query or names that modifier", () => {
    expect(modifierMatches(lib, "explosive pull up").items.map(e => e.name)).toEqual([
      "Pull-up",
      "Wide pull-up",
    ]);
    expect(modifierMatches(lib, "banded pull apart").items).toEqual([]);
  });

  it("is empty without a modifier or anything left to search", () => {
    expect(modifierMatches(lib, "pull up")).toEqual({ modifiers: null, items: [] });
    expect(modifierMatches(lib, "banded")).toEqual({ modifiers: null, items: [] });
  });

  it("offers only bodyweight exercises as weighted, since the others already carry a weight", () => {
    const withBarbell = [
      ...lib,
      { ...ex("7", "Barbell pull-up row", "horizontal_pull"), loadStyle: "external" as const },
    ];
    const { modifiers, items } = modifierMatches(withBarbell, "weighted pull up");
    expect(modifiers).toEqual({ band: false, weighted: true, styles: [] });
    expect(items.map(e => e.name)).toEqual(["Pull-up", "Explosive pull-up", "Wide pull-up"]);
  });
});

describe("searchWithModifiers", () => {
  const lib = [
    ex("1", "Shoulder press", "vertical_push"),
    ex("2", "Band pull-apart", "horizontal_pull"),
  ];

  it("searches without the modifier words when the whole query finds nothing", () => {
    expect(searchWithModifiers(lib, "band shoulder press").map(e => e.name)).toEqual([
      "Shoulder press",
    ]);
    expect(searchWithModifiers(lib, "weighted shoulder press").map(e => e.name)).toEqual([
      "Shoulder press",
    ]);
  });

  it("keeps what the whole query finds", () => {
    expect(searchWithModifiers(lib, "band pull apart").map(e => e.name)).toEqual([
      "Band pull-apart",
    ]);
    expect(searchWithModifiers(lib, "band").map(e => e.name)).toEqual(["Band pull-apart"]);
  });
});
