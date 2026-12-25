import { describe, expect, it } from "@jest/globals";
import {
  cardDone,
  cardDrills,
  drillPool,
  nextDrill,
  poolOf,
  type DrillCandidate,
} from "../drillSwap";
import type { SpotWarmup } from "../spotWarmups";

const spot: SpotWarmup = {
  key: "lower_back",
  label: "Lower back",
  spots: ["muscle:lower_back", "joint:lower_back"],
  drills: [
    { exerciseId: "catcow", target: 8 },
    { exerciseId: "missing", target: 30 },
  ],
};

const ex = (id: string, over: Partial<DrillCandidate> = {}): DrillCandidate => ({
  id,
  name: id,
  kind: "time",
  pattern: "mobility",
  primary: ["lower_back"],
  areas: ["lower_back"],
  equipment: "none",
  ...over,
});

const library = [
  ex("catcow", { kind: "reps" }),
  ex("zHug"),
  ex("aTilt", { kind: "reps", equipment: "body only" }),
  ex("roller", { equipment: "foam roll" }),
  ex("hamstring", { primary: ["hamstrings"] }),
  ex("deadlift", { pattern: "legs" }),
  ex("old", { archived: true }),
];

describe("drillPool", () => {
  it("leaves out Head Bridge and Plow", () => {
    const hard = [
      ex("04298257-ec46-4fb2-a06c-9ed1aa7f05a5"),
      ex("a4c233dd-583a-49c7-b5b1-54ca85eb5b71"),
    ];
    expect(drillPool(spot, [...library, ...hard]).map(d => d.exerciseId)).not.toEqual(
      expect.arrayContaining([hard[0].id])
    );
    expect(drillPool(spot, hard)).toEqual([]);
  });
  it("puts the spot's own drills first, then gear-free mobility for the spot by name", () => {
    expect(drillPool(spot, library)).toEqual([
      { exerciseId: "catcow", target: 8 },
      { exerciseId: "aTilt", target: 8 },
      { exerciseId: "zHug", target: 30 },
    ]);
  });

  it("matches a joint-only spot by its one area", () => {
    const knee: SpotWarmup = { key: "knee", label: "Knee", spots: ["joint:knee"], drills: [] };
    const lib = [ex("k1", { areas: ["knee"] }), ex("k2", { areas: ["knee", "ankle"] })];
    expect(drillPool(knee, lib).map(d => d.exerciseId)).toEqual(["k1"]);
  });
});

describe("nextDrill", () => {
  const pool = drillPool(spot, library);
  it("passes over drills in the workout and skipped ones", () => {
    expect(nextDrill(pool, ["catcow"], [])?.exerciseId).toBe("aTilt");
    expect(nextDrill(pool, ["aTilt"], ["catcow"])?.exerciseId).toBe("zHug");
  });
  it("is null when none is left", () => {
    expect(nextDrill(pool, ["zHug"], ["catcow", "aTilt"])).toBeNull();
  });
});

describe("poolOf", () => {
  it("finds the spot whose pool has the exercise", () => {
    const pools = [{ spot, drills: drillPool(spot, library) }];
    expect(poolOf("zHug", pools)?.spot.key).toBe("lower_back");
    expect(poolOf("deadlift", pools)).toBeUndefined();
  });
});

describe("cardDrills", () => {
  const pool = [
    { exerciseId: "a", target: 8 },
    { exerciseId: "b", target: 30 },
    { exerciseId: "c", target: 8 },
    { exerciseId: "d", target: 30 },
  ];
  const own = pool.slice(0, 2);

  it("shows the spot's own drills when none were skipped", () => {
    expect(cardDrills(own, pool, [], [])).toEqual(own);
  });

  it("puts the next free drill in a skipped drill's place", () => {
    expect(cardDrills(own, pool, [], ["a"]).map(d => d.exerciseId)).toEqual(["c", "b"]);
  });

  it("passes over drills already in the workout or skipped", () => {
    expect(cardDrills(own, pool, ["c"], ["a"]).map(d => d.exerciseId)).toEqual(["d", "b"]);
  });

  it("keeps a skipped drill when nothing is left to take its place", () => {
    expect(cardDrills(own, pool, ["c", "d"], ["a"]).map(d => d.exerciseId)).toEqual(["a", "b"]);
  });
});

describe("cardDone", () => {
  const pool = ["a", "b", "c", "d"].map(exerciseId => ({ exerciseId, target: 8 }));
  const left = (...ids: string[]) => ids.map(exerciseId => ({ exerciseId, target: 8 }));

  it("stays while one of its own drills is neither in nor skipped", () => {
    expect(cardDone(left("a", "b"), pool, [], ["a"])).toBe(false);
  });

  it("stays when every own drill was swapped away but nothing was added", () => {
    expect(cardDone(left("a", "b"), pool, [], ["a", "b"])).toBe(false);
  });

  it("goes once the swapped-in drills are added", () => {
    // b is in, so soreSpots already left it out; a was swapped for c
    expect(cardDone(left("a"), pool, ["c", "b"], ["a"])).toBe(true);
  });
});
