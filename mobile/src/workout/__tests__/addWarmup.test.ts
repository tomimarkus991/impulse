import { describe, expect, it } from "@jest/globals";
import {
  bumpAmount,
  bumpKg,
  warmupDefaults,
  warmupWays,
  withBand,
  type AddWarmupContext,
} from "../addWarmup";
import type { SetDraft } from "../types";
import type { WarmupInput } from "../warmup";

const seg = (over: Partial<SetDraft["segments"][0]> = {}): SetDraft["segments"][0] => ({
  kind: "full",
  side: "both",
  reps: 8,
  seconds: null,
  loadKg: null,
  bands: [],
  ...over,
});
const first = (...segments: SetDraft["segments"]): SetDraft => ({ warmup: false, segments });

const ctx = (over: Partial<WarmupInput> = {}, rest: Partial<AddWarmupContext> = {}) => ({
  input: {
    exerciseId: "x",
    pattern: "legs",
    loadStyle: "bodyweight" as const,
    first: first(seg()),
    earlier: [],
    bodyweightKg: 80,
    bands: [],
    ...over,
  },
  kind: "reps" as const,
  perSide: false,
  targetMin: null,
  ...rest,
});

/** "reps|seconds kg band side" per segment */
const show = (sets: SetDraft[]) =>
  sets.map(s =>
    s.segments
      .map(g =>
        [
          g.reps ?? `${g.seconds}s`,
          g.loadKg ? `${g.loadKg}kg` : "",
          g.bands.map(b => b.equipmentId).join(""),
          g.side === "both" ? "" : g.side,
        ]
          .filter(Boolean)
          .join(" ")
      )
      .join(" + ")
  );

const band = (id: string, assistKg: number | null) => ({ id, assistKg, assistKgMax: null });

describe("warmupWays", () => {
  it("offers fewer reps, a band when there are bands, and a step when there is one", () => {
    expect(warmupWays(ctx(), false)).toEqual(["reps"]);
    expect(warmupWays(ctx({ bands: [band("b", 20)] }), true)).toEqual(["reps", "band", "step"]);
  });
  it("offers less weight only when the working set has kg, and no band then", () => {
    const kg = ctx({ first: first(seg({ loadKg: 20 })), bands: [band("b", 20)] });
    expect(warmupWays(kg, false)).toEqual(["reps", "weight"]);
    expect(
      warmupWays(ctx({ loadStyle: "external", first: first(seg({ loadKg: 60 })) }), false)
    ).toEqual(["reps", "weight"]);
  });
});

describe("warmupDefaults", () => {
  it("fewer reps: one set of half the working reps at the same load", () => {
    expect(
      show(warmupDefaults("reps", ctx({ first: first(seg({ reps: 7, loadKg: 10 })) })))
    ).toEqual(["4 10kg"]);
  });
  it("fewer reps keeps the sides of a one-leg exercise", () => {
    const c = ctx(
      { first: first(seg({ side: "left" }), seg({ side: "right" })) },
      { perSide: true }
    );
    expect(show(warmupDefaults("reps", c))).toEqual(["4 left + 4 right"]);
  });
  it("halves a hold, in 5 s steps", () => {
    const c = ctx({ first: first(seg({ reps: null, seconds: 30 })) }, { kind: "time" });
    expect(show(warmupDefaults("reps", c))).toEqual(["15s"]);
  });
  it("starts from the target, or 8 reps / 30 s, with no working set yet", () => {
    expect(show(warmupDefaults("reps", ctx({ first: null }, { targetMin: 12 })))).toEqual(["6"]);
    expect(show(warmupDefaults("reps", ctx({ first: null })))).toEqual(["4"]);
    expect(show(warmupDefaults("reps", ctx({ first: null }, { kind: "time" })))).toEqual(["15s"]);
    const sided = ctx({ first: null }, { perSide: true });
    expect(show(warmupDefaults("reps", sided))).toEqual(["4 left + 4 right"]);
  });
  it("less weight: the warm-up rules' ramp", () => {
    const c = ctx({ loadStyle: "external", first: first(seg({ reps: 5, loadKg: 100 })) });
    expect(show(warmupDefaults("weight", c)).length).toBeGreaterThan(1);
    expect(warmupDefaults("weight", c).every(s => s.segments[0].loadKg! < 100)).toBe(true);
  });
  it("less weight on a weighted hold: the same hold at half the kg", () => {
    const hold = first(seg({ reps: null, seconds: 20, loadKg: 10 }));
    const c = ctx({ loadStyle: "external", first: hold }, { kind: "time" });
    expect(show(warmupDefaults("weight", c))).toEqual(["20s 5kg"]);
  });
  it("a band: the working reps with the most helpful band", () => {
    const c = ctx({ bands: [band("light", 10), band("heavy", 30), band("unrated", null)] });
    expect(show(warmupDefaults("band", c))).toEqual(["8 heavy"]);
  });
  it("an easier step: 8 then 5 reps, in the step's sides", () => {
    const c = ctx(
      { first: first(seg({ side: "left" }), seg({ side: "right" })) },
      { perSide: true }
    );
    const sets = warmupDefaults("step", c, { id: "squat", perSide: false });
    expect(show(sets)).toEqual(["8", "5"]);
    expect(sets.every(s => s.asExerciseId === "squat" && s.warmup)).toBe(true);
  });
  it("an easier step for a hold: about 60 % and 40 % of it", () => {
    const c = ctx({ first: first(seg({ reps: null, seconds: 20 })) }, { kind: "time" });
    expect(show(warmupDefaults("step", c, { id: "s", perSide: false }))).toEqual(["10s", "10s"]);
  });
  it("marks every set a warm-up", () => {
    expect(warmupDefaults("reps", ctx()).every(s => s.warmup)).toBe(true);
  });
});

describe("editing", () => {
  const [one] = warmupDefaults(
    "reps",
    ctx({ first: first(seg({ side: "left" }), seg({ side: "right" })) })
  );
  it("steps reps by 1 on every side, never below 1", () => {
    expect(show([bumpAmount(one, 1)])).toEqual(["5 left + 5 right"]);
    expect(show([bumpAmount(bumpAmount(bumpAmount(bumpAmount(one, -1), -1), -1), -1)])).toEqual([
      "1 left + 1 right",
    ]);
  });
  it("steps seconds by 5, never below 5", () => {
    const [hold] = warmupDefaults(
      "reps",
      ctx({ first: first(seg({ reps: null, seconds: 10 })) }, { kind: "time" })
    );
    expect(show([bumpAmount(hold, -1)])).toEqual(["5s"]);
    expect(show([bumpAmount(hold, 1)])).toEqual(["10s"]);
  });
  it("steps kg by 2.5, down to none", () => {
    const [set] = warmupDefaults("reps", ctx({ first: first(seg({ loadKg: 2.5 })) }));
    expect(show([bumpKg(set, 1)])).toEqual(["4 5kg"]);
    expect(show([bumpKg(bumpKg(set, -1), -1)])).toEqual(["4"]);
  });
  it("puts one band on every side", () => {
    expect(show([withBand(one, "b")])).toEqual(["4 b left + 4 b right"]);
  });
});
