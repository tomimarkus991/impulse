import { describe, expect, it } from "@jest/globals";
import type { SetDraft } from "../types";
import { parseWarmupPlan, warmupBox, warmupSets, type WarmupInput } from "../warmup";

const set = (
  reps: number,
  loadKg: number | null,
  bands: SetDraft["segments"][0]["bands"] = []
) => ({
  warmup: false,
  segments: [{ kind: "full" as const, side: "both" as const, reps, seconds: null, loadKg, bands }],
});

const input = (over: Partial<WarmupInput>): WarmupInput => ({
  exerciseId: "bench",
  pattern: "horizontal_push",
  loadStyle: "external",
  first: set(5, 80),
  earlier: [],
  bodyweightKg: 80,
  bands: [],
  ...over,
});

/** "kg × reps" per set, "BW" for no kg, "band:<id>" for a band */
const show = (sets: SetDraft[]) =>
  sets.map(s => {
    const g = s.segments[0];
    const what = g.bands.length ? `band:${g.bands[0].equipmentId}` : (g.loadKg ?? "BW");
    return `${what} × ${g.reps}`;
  });

describe("warmupSets", () => {
  it("ramps three sets before heavy work as the first exercise", () => {
    expect(show(warmupSets(input({})))).toEqual(["32.5 × 5", "47.5 × 3", "65 × 2"]);
  });

  it("marks every set as a warm-up", () => {
    expect(warmupSets(input({})).every(s => s.warmup)).toBe(true);
  });

  it("keeps the full ramp after legs only", () => {
    expect(
      show(warmupSets(input({ earlier: [{ exerciseId: "squat", pattern: "legs" }] })))
    ).toEqual(["32.5 × 5", "47.5 × 3", "65 × 2"]);
  });

  it("drops the lightest set after other upper-body work", () => {
    const earlier = [{ exerciseId: "pullup", pattern: "vertical_pull" }];
    expect(show(warmupSets(input({ earlier })))).toEqual(["47.5 × 3", "65 × 2"]);
  });

  it("gives two sets for 6–8 reps", () => {
    const earlier = [{ exerciseId: "bench", pattern: "horizontal_push" }];
    expect(
      show(
        warmupSets(
          input({ exerciseId: "ohp", pattern: "vertical_push", first: set(8, 40), earlier })
        )
      )
    ).toEqual(["20 × 5", "32.5 × 3"]);
  });

  it("keeps only the top set after the same pattern", () => {
    const earlier = [{ exerciseId: "bench", pattern: "horizontal_push" }];
    expect(show(warmupSets(input({ exerciseId: "incline", first: set(8, 60), earlier })))).toEqual([
      "47.5 × 3",
    ]);
  });

  it("gives isolation work one set, even after other exercises", () => {
    const earlier = [{ exerciseId: "bench", pattern: "horizontal_push" }];
    expect(
      show(warmupSets(input({ exerciseId: "curl", pattern: "arms", first: set(12, 20), earlier })))
    ).toEqual(["15 × 4"]);
  });

  it("gives one light set for 13 reps or more", () => {
    expect(show(warmupSets(input({ first: set(15, 10) })))).toEqual(["5 × 6"]);
  });

  it("gives nothing once the exercise itself was done today", () => {
    expect(
      warmupSets(input({ earlier: [{ exerciseId: "bench", pattern: "horizontal_push" }] }))
    ).toEqual([]);
  });

  it("gives nothing without kg, or for a timed set", () => {
    expect(warmupSets(input({ first: set(5, null) }))).toEqual([]);
    expect(warmupSets(input({ first: null }))).toEqual([]);
  });

  it("never asks for more reps than the working set", () => {
    expect(show(warmupSets(input({ first: set(3, 100) })))).toEqual(["40 × 3", "60 × 3", "80 × 2"]);
  });

  describe("weighted bodyweight", () => {
    const dip = { exerciseId: "dip", pattern: "vertical_push", loadStyle: "bodyweight" as const };

    it("turns steps at or below bodyweight into one bodyweight set", () => {
      expect(show(warmupSets(input({ ...dip, first: set(6, 20) })))).toEqual(["BW × 3"]);
    });

    it("ramps the added kg on the whole load", () => {
      expect(show(warmupSets(input({ ...dip, first: set(5, 40) })))).toEqual(["BW × 3", "15 × 2"]);
    });

    it("falls back to bodyweight and half the kg without a bodyweight", () => {
      expect(show(warmupSets(input({ ...dip, first: set(5, 40), bodyweightKg: null })))).toEqual([
        "BW × 5",
        "20 × 3",
      ]);
    });
  });

  describe("plain pull-ups", () => {
    const pull = {
      exerciseId: "pullup",
      pattern: "vertical_pull",
      loadStyle: "bodyweight" as const,
    };
    const bands = [
      { id: "heavy", assistKg: 25, assistKgMax: 35 },
      { id: "light", assistKg: 10, assistKgMax: 20 },
    ];

    it("ramps through a heavy and a light band for 5 reps or fewer", () => {
      expect(show(warmupSets(input({ ...pull, first: set(5, null), bands })))).toEqual([
        "band:heavy × 5",
        "band:light × 3",
      ]);
    });

    it("uses one light band for 6–8 reps", () => {
      expect(show(warmupSets(input({ ...pull, first: set(7, null), bands })))).toEqual([
        "band:light × 3",
      ]);
    });

    it("does one set of 4 when both steps pick the same band", () => {
      expect(show(warmupSets(input({ ...pull, first: set(5, null), bands: [bands[0]] })))).toEqual([
        "band:heavy × 4",
      ]);
    });

    it("gives nothing without bands, a bodyweight, or for 9+ reps", () => {
      expect(warmupSets(input({ ...pull, first: set(5, null) }))).toEqual([]);
      expect(
        warmupSets(input({ ...pull, first: set(5, null), bands, bodyweightKg: null }))
      ).toEqual([]);
      expect(warmupSets(input({ ...pull, first: set(10, null), bands }))).toEqual([]);
    });

    it("gives nothing when the working set already uses a band", () => {
      const banded = set(5, null, [{ equipmentId: "light", wraps: 1 }]);
      expect(warmupSets(input({ ...pull, first: banded, bands }))).toEqual([]);
    });
  });
});

describe("parseWarmupPlan", () => {
  it("reads null as untouched and [] as dismissed", () => {
    expect(parseWarmupPlan(null)).toBeNull();
    expect(parseWarmupPlan("[]")).toEqual([]);
    expect(parseWarmupPlan("oops")).toBeNull();
  });
});

describe("warmupBox", () => {
  const a = set(5, 32.5);
  const b = set(3, 47.5);

  it("suggests until ＋ or ✕", () => {
    expect(warmupBox(null, [], () => [a])).toEqual({ kind: "suggest", sets: [a] });
    expect(warmupBox(null, [], () => [])).toBeNull();
  });

  it("is gone after ✕", () => {
    expect(warmupBox([], [], () => [a])).toBeNull();
  });

  it("lists the planned sets not logged yet", () => {
    expect(warmupBox([a, b], [{ warmup: true }], () => [])).toEqual({
      kind: "planned",
      sets: [b],
      total: 2,
    });
    expect(warmupBox([a, b], [{ warmup: true }, { warmup: true }], () => [])).toBeNull();
  });

  it("is gone once a working set is logged", () => {
    expect(warmupBox(null, [{ warmup: false }], () => [a])).toBeNull();
    expect(warmupBox([a, b], [{ warmup: false }], () => [])).toBeNull();
  });
});
