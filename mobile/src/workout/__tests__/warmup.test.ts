import { describe, expect, it } from "@jest/globals";
import type { SetDraft } from "../types";
import {
  editWarmupPlan,
  parseWarmupPlan,
  onStep,
  stepWarmupSets,
  warmupBox,
  warmupSets,
  warmupStep,
  warmupSteps,
  type WarmupInput,
} from "../warmup";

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

  it("never goes below the empty bar on a barbell", () => {
    const ohp = { exerciseId: "ohp", pattern: "vertical_push", first: set(5, 40) };
    // 40 % of 40 kg is 15 kg, under the 20 kg bar; a dumbbell press keeps it
    expect(show(warmupSets(input({ ...ohp, onBar: true })))).toEqual([
      "20 × 5",
      "25 × 3",
      "32.5 × 2",
    ]);
    expect(show(warmupSets(input(ohp))).at(0)).toBe("15 × 5");
  });

  it("keeps one empty-bar set when two steps land on the bar", () => {
    const first = set(5, 30);
    expect(show(warmupSets(input({ first, onBar: true })))).toEqual(["20 × 5", "25 × 2"]);
  });

  it("gives no warm-up when the work is the empty bar", () => {
    expect(warmupSets(input({ first: set(5, 20), onBar: true }))).toEqual([]);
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

    it("warms up on a stronger band when the working set already uses one", () => {
      const banded = set(5, null, [{ equipmentId: "light", wraps: 1 }]);
      expect(show(warmupSets(input({ ...pull, first: banded, bands })))).toEqual([
        "band:heavy × 4",
      ]);
    });
  });

  describe("a banded working set", () => {
    // The user's bands: helps of about 4.5, 10 and 20 kg
    const pistol = {
      exerciseId: "elevated-pistol",
      pattern: "legs",
      loadStyle: "bodyweight" as const,
      bodyweightKg: 78,
      bands: [
        { id: "b1", assistKg: 2, assistKgMax: 7 },
        { id: "b2", assistKg: 5, assistKgMax: 15 },
        { id: "b3", assistKg: 10, assistKgMax: 30 },
      ],
    };
    const on = (reps: number, band: string) => set(reps, null, [{ equipmentId: band, wraps: 1 }]);

    it("adds band help: one set of 4 when both steps land on the strongest band", () => {
      expect(show(warmupSets(input({ ...pistol, first: on(6, "b1") })))).toEqual(["band:b3 × 4"]);
    });

    it("ramps through two stronger bands when they differ, merging steps on the same band", () => {
      const bands = [...pistol.bands, { id: "b4", assistKg: 30, assistKgMax: 50 }];
      expect(show(warmupSets(input({ ...pistol, bands, first: on(5, "b1") })))).toEqual([
        "band:b4 × 4",
        "band:b3 × 2",
      ]);
    });

    it("never picks a band that helps less than today's", () => {
      expect(warmupSets(input({ ...pistol, first: on(6, "b3") }))).toEqual([]);
    });

    it("does the next stronger band once without a bodyweight", () => {
      expect(
        show(warmupSets(input({ ...pistol, bodyweightKg: null, first: on(6, "b1") })))
      ).toEqual(["band:b2 × 5"]);
    });

    it("keeps only the last step when the legs already worked today", () => {
      const bands = [...pistol.bands, { id: "b4", assistKg: 30, assistKgMax: 50 }];
      const earlier = [{ exerciseId: "squat", pattern: "legs" }];
      expect(show(warmupSets(input({ ...pistol, bands, earlier, first: on(5, "b1") })))).toEqual([
        "band:b3 × 2",
      ]);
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

  it("has the suggested sets ready to do with no plan saved", () => {
    expect(warmupBox(null, [], () => [a, b])).toEqual({ kind: "planned", sets: [a, b], total: 2 });
    expect(warmupBox(null, [{ warmup: true }], () => [a, b])).toEqual({
      kind: "planned",
      sets: [b],
      total: 2,
    });
    expect(warmupBox(null, [{ warmup: true }, { warmup: true }], () => [a, b])).toBeNull();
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

describe("ladder-step warm-ups", () => {
  const ex = (id: string, pattern = "vertical_push", kind = "reps") => ({
    id,
    kind,
    pattern,
    warmupExerciseId: null as string | null,
    perSide: false,
  });
  const pushUp = ex("push-up", "horizontal_push");
  const pike = ex("pike");
  const lowPike = ex("pike-low");
  const wall = ex("wall-hspu");
  const ladder = { steps: [pushUp, pike, lowPike, wall, ex("free-hspu")], index: 3 };
  const hspu = (over: Partial<WarmupInput> = {}) =>
    input({
      exerciseId: "wall-hspu",
      pattern: "vertical_push",
      loadStyle: "bodyweight",
      first: set(5, null),
      ...over,
    });

  it("offers every easier step of the same kind, easiest first", () => {
    const hold = ex("hold", "vertical_push", "time");
    expect(
      warmupSteps(wall, [{ steps: [hold, pushUp, pike, lowPike, wall], index: 4 }]).map(s => s.id)
    ).toEqual(["push-up", "pike", "pike-low"]);
  });

  it("defaults to the easiest step with the same pattern", () => {
    expect(warmupStep(wall, warmupSteps(wall, [ladder]))?.id).toBe("pike");
  });

  it("keeps the step picked in the box", () => {
    const picked = { ...wall, warmupExerciseId: "pike-low" };
    expect(warmupStep(picked, warmupSteps(picked, [ladder]))?.id).toBe("pike-low");
  });

  it("has no step at the bottom of a ladder", () => {
    expect(warmupStep(pushUp, warmupSteps(pushUp, [{ ...ladder, index: 0 }]))).toBeNull();
  });

  it("plans 8 then 5 reps on the step", () => {
    const sets = stepWarmupSets(hspu(), pike);
    expect(show(sets)).toEqual(["BW × 8", "BW × 5"]);
    expect(sets.every(s => s.warmup && s.asExerciseId === "pike")).toBe(true);
  });

  it("keeps one set when the same pattern already worked today", () => {
    expect(
      show(stepWarmupSets(hspu({ earlier: [{ exerciseId: "x", pattern: "vertical_push" }] }), pike))
    ).toEqual(["BW × 5"]);
  });

  it("holds about 60 % and 40 % of a timed set", () => {
    const first = {
      warmup: false,
      segments: [{ ...set(0, null).segments[0], reps: null, seconds: 20 }],
    };
    expect(stepWarmupSets(hspu({ first }), pike).map(s => s.segments[0].seconds)).toEqual([10, 10]);
    const longer = { ...first, segments: [{ ...first.segments[0], seconds: 40 }] };
    expect(stepWarmupSets(hspu({ first: longer }), pike).map(s => s.segments[0].seconds)).toEqual([
      25, 15,
    ]);
  });

  it("follows the step's sides, not the sides of the exercise it warms up", () => {
    // Elevated pistol squat (left, right) warming up on Bodyweight squat (both legs at once)
    const left = { ...set(6, null).segments[0], side: "left" as const };
    const first = { warmup: false, segments: [left, { ...left, side: "right" as const }] };
    const sides = (sets: SetDraft[]) => sets.map(s => s.segments.map(g => `${g.side} ${g.reps}`));
    expect(sides(stepWarmupSets(hspu({ first }), pike))).toEqual([["both 8"], ["both 5"]]);
    expect(sides(stepWarmupSets(hspu({ first }), { ...pike, perSide: true }))).toEqual([
      ["left 8", "right 8"],
      ["left 5", "right 5"],
    ]);
  });

  it("moves planned sets onto another step in that step's sides", () => {
    const [planned] = stepWarmupSets(hspu(), { ...pike, perSide: true });
    const moved = onStep(planned, lowPike);
    expect(moved.asExerciseId).toBe("pike-low");
    expect(moved.segments.map(g => `${g.side} ${g.reps}`)).toEqual(["both 8"]);
  });

  it("leaves sets with kg or a band to the other rules", () => {
    expect(stepWarmupSets(hspu({ first: set(5, 10) }), pike)).toEqual([]);
    expect(
      stepWarmupSets(hspu({ first: set(5, null, [{ equipmentId: "b", wraps: 1 }]) }), pike)
    ).toEqual([]);
  });
});

describe("editWarmupPlan", () => {
  const w = (kg: number): SetDraft =>
    ({
      warmup: true,
      segments: [{ kind: "full", reps: 3, loadKg: kg, seconds: null, side: null }],
    }) as unknown as SetDraft;

  it("changes one set still to do and keeps the logged ones in front", () => {
    const plan = [w(0), w(5), w(7.5)];
    expect(editWarmupPlan(plan, 1, [w(5), w(7.5)], 0, { ...w(2.5), warmup: false })).toEqual([
      w(0),
      w(2.5),
      w(7.5),
    ]);
  });

  it("deletes a set with null, and plans the suggestion when nothing was saved", () => {
    expect(editWarmupPlan(null, 0, [w(0), w(5), w(7.5)], 1, null)).toEqual([w(0), w(7.5)]);
  });
});
