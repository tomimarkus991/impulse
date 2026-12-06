import { describe, expect, it } from "@jest/globals";
import type { LibraryInfo } from "../../db/seed/library";
import type { SelectExercise } from "../../db/types";
import {
  activeFilterCount,
  countBy,
  equipmentGroup,
  isToFilm,
  matchesFilter,
  NO_FILTER,
  type ExerciseFilter,
} from "../exerciseFilter";

const ex = (id: string, over: Partial<SelectExercise> = {}) =>
  ({
    id,
    name: id,
    pattern: "vertical_pull",
    archived: false,
    kind: "reps",
    perSide: false,
    loadStyle: "bodyweight",
    areas: "[]",
    image: null,
    ...over,
  }) as SelectExercise;

const info = (over: Partial<LibraryInfo> = {}): LibraryInfo => ({
  muscles: { primary: ["lats"], secondary: ["biceps"] },
  gluteParts: [],
  equipment: "body only",
  level: "beginner",
  instructions: [],
  mistakes: [],
  benefits: [],
  ...over,
});

const LIB: Record<string, LibraryInfo> = {
  pullup: info(),
  curl: info({ muscles: { primary: ["biceps"], secondary: [] }, equipment: "dumbbell" }),
  hspu: info({ muscles: { primary: ["shoulders"], secondary: [] }, level: "expert" }),
};
const lookup = (e: SelectExercise) => LIB[e.id] ?? null;
const f = (over: Partial<ExerciseFilter>) => ({ ...NO_FILTER, ...over });
const ids = (list: SelectExercise[], filter: ExerciseFilter) =>
  list.filter(e => matchesFilter(e, filter, lookup)).map(e => e.id);

const pullup = ex("pullup", { areas: '["shoulder","elbow"]' });
const curl = ex("curl", { pattern: "arms", loadStyle: "external", areas: '["elbow"]' });
const hspu = ex("hspu", { pattern: "vertical_push", areas: '["wrist","shoulder"]' });
const mine = ex("mine", { pattern: "core", kind: "time", perSide: true });
const old = ex("old", { archived: true });
const all = [pullup, curl, hspu, mine, old];

describe("matchesFilter", () => {
  it("shows everything but archived with no filter", () => {
    expect(ids(all, NO_FILTER)).toEqual(["pullup", "curl", "hspu", "mine"]);
    expect(ids(all, f({ showArchived: true }))).toContain("old");
  });

  it("matches any of the chosen patterns", () => {
    expect(ids(all, f({ patterns: ["arms", "core"] }))).toEqual(["curl", "mine"]);
  });

  it("matches main muscles only", () => {
    expect(ids(all, f({ muscles: ["biceps"] }))).toEqual(["curl"]);
  });

  describe("glute parts", () => {
    const glutes = (primary: boolean, gluteParts: LibraryInfo["gluteParts"]) =>
      info({
        muscles: {
          primary: primary ? ["glutes"] : ["quads"],
          secondary: primary ? [] : ["glutes"],
        },
        gluteParts,
      });
    const lib: Record<string, LibraryInfo> = {
      thrust: glutes(true, ["max"]),
      abduction: glutes(true, ["side"]),
      lunge: glutes(false, ["max", "side"]),
      curl: LIB.curl,
    };
    const list = Object.keys(lib).map(id => ex(id));
    const pick = (filter: ExerciseFilter) =>
      list.filter(e => matchesFilter(e, filter, x => lib[x.id] ?? null)).map(e => e.id);

    it("leaves glutes alone with no part picked: main muscle only", () => {
      expect(pick(f({ muscles: ["glutes"] }))).toEqual(["thrust", "abduction"]);
    });

    it("narrows glutes to the picked part, never adding to them", () => {
      expect(pick(f({ muscles: ["glutes"], gluteParts: ["side"] }))).toEqual(["abduction"]);
      expect(pick(f({ muscles: ["glutes"], gluteParts: ["max", "side"] }))).toEqual([
        "thrust",
        "abduction",
      ]);
    });

    it("keeps the other picked muscles", () => {
      expect(pick(f({ muscles: ["glutes", "biceps"], gluteParts: ["max"] }))).toEqual([
        "thrust",
        "curl",
      ]);
    });

    it("ignores parts without glutes picked", () => {
      expect(pick(f({ muscles: ["biceps"], gluteParts: ["max"] }))).toEqual(["curl"]);
    });
  });

  it("groups equipment names", () => {
    expect(ids(all, f({ equipment: ["dumbbell"] }))).toEqual(["curl"]);
    expect(equipmentGroup("e-z curl bar")).toBe("barbell");
    expect(equipmentGroup("foam roll")).toBe("other");
    expect(equipmentGroup(null)).toBeNull();
  });

  it("leaves out exercises the library doesn't know when a library filter is on", () => {
    expect(ids(all, f({ level: "beginner" }))).toEqual(["pullup", "curl"]);
  });

  it("hides exercises that stress an avoided joint", () => {
    expect(ids(all, f({ avoid: ["wrist", "elbow"] }))).toEqual(["mine"]);
  });

  it("keeps only the user's own exercises", () => {
    // A library id (Push-up) next to ones made in the app
    const pushUp = ex("b251c0be-5b58-488e-855c-dd8c68fd417c");
    expect(ids([...all, pushUp], f({ mineOnly: true }))).not.toContain(pushUp.id);
    expect(ids([...all, pushUp], f({ mineOnly: true }))).toContain("mine");
    expect(activeFilterCount(f({ mineOnly: true }))).toBe(1);
  });

  it("keeps only the library's warm-up exercises", () => {
    // Arm Circles is tagged warm-up in the library; Pull-up isn't
    const armCircles = ex("cf5eb98b-f290-531b-b705-4f0198b78153");
    const pullUp = ex("9b41d6e8-b97a-4ce0-8553-d35f21b20e7e");
    expect(ids([...all, armCircles, pullUp], f({ warmupOnly: true }))).toEqual([armCircles.id]);
    expect(activeFilterCount(f({ warmupOnly: true }))).toBe(1);
  });

  it("combines different filters", () => {
    expect(ids(all, f({ kind: "time", perSideOnly: true }))).toEqual(["mine"]);
    expect(ids(all, f({ load: "external", patterns: ["vertical_pull"] }))).toEqual([]);
  });
});

describe("to film first", () => {
  // Only "first" is priority 1; "later" waits; "shot" has its photo; "mine" has no priority
  const priority = (id: string) => ({ first: 1, later: 2, shot: 1, coreFirst: 1 })[id] ?? null;
  const hasPhoto = (e: SelectExercise) => e.image != null;
  const toFilm = (e: SelectExercise) => isToFilm(e, priority, hasPhoto);
  const first = ex("first");
  const later = ex("later");
  const shot = ex("shot", { image: "shot.jpg" });
  const list = [first, later, shot, mine];

  it("is a priority 1 exercise without its photo", () => {
    expect(list.filter(toFilm).map(e => e.id)).toEqual(["first"]);
  });

  it("keeps only the exercises to film first", () => {
    const pick = (filter: ExerciseFilter) =>
      list.filter(e => matchesFilter(e, filter, lookup, undefined, toFilm)).map(e => e.id);
    expect(pick(f({ toFilmOnly: true }))).toEqual(["first"]);
    expect(pick(f({ toFilmOnly: true, patterns: ["core"] }))).toEqual([]);
  });

  it("is ignored without the filming tools", () => {
    expect(ids(list, f({ toFilmOnly: true }))).toEqual(["first", "later", "shot", "mine"]);
  });

  it("counts against the rest of the filter", () => {
    const counts = countBy(
      [...list, ex("coreFirst", { pattern: "core" })],
      f({ toFilmOnly: true, patterns: ["vertical_pull"] }),
      lookup,
      "toFilmOnly",
      e => (toFilm(e) ? "yes" : null),
      toFilm
    );
    expect(counts.get("yes")).toBe(1);
  });

  it("counts as one active filter", () => {
    expect(activeFilterCount(f({ toFilmOnly: true }))).toBe(1);
  });
});

describe("countBy", () => {
  it("counts each option with the other filters kept and its own ignored", () => {
    const counts = countBy(
      all,
      f({ patterns: ["arms"], load: "bodyweight" }),
      lookup,
      "patterns",
      e => e.pattern
    );
    expect(Object.fromEntries(counts)).toEqual({ vertical_pull: 1, vertical_push: 1, core: 1 });
  });

  it("counts each logged-as kind for the tiles, keeping the other filters", () => {
    const list = [
      ex("a"),
      ex("b", { kind: "time" }),
      ex("c", { kind: "time" }),
      ex("d", { kind: "distance", loadStyle: "external" }),
    ];
    const counts = countBy(
      list,
      f({ kind: "reps", load: "bodyweight" }),
      () => null,
      "kind",
      e => e.kind
    );
    expect(Object.fromEntries(counts)).toEqual({ reps: 1, time: 2 });
  });
});

describe("activeFilterCount", () => {
  it("counts each chosen option, not show archived", () => {
    expect(
      activeFilterCount(f({ muscles: ["lats", "biceps"], kind: "reps", showArchived: true }))
    ).toBe(3);
  });
});
