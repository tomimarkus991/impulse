import { describe, expect, it } from "@jest/globals";
import type { SetDraft } from "../../types";
import { openDrafts, todayValues, type TodaySets } from "../todayEstimate";

const reps = (n: number, loadKg: number | null = null): SetDraft => ({
  warmup: false,
  segments: [{ kind: "full", side: "both", reps: n, seconds: null, loadKg, bands: [] }],
});
const logged = (warmup = false, skipped = false) => ({ warmup, skipped });
const we = (sets: { warmup: boolean; skipped?: boolean }[], over: object = {}) => ({
  status: "pending",
  timed: false,
  targetMin: 6,
  targetMax: 8,
  exercise: { kind: "reps", perSide: false },
  sets,
  ...over,
});
const today = (l: SetDraft[], open: SetDraft[]): TodaySets => ({
  workoutId: "w",
  startedAt: "2026-12-25T09:00:00.000Z",
  bodyweightKg: 80,
  logged: l,
  open,
});
const ex = { loadStyle: "bodyweight" as const, settings: [] };

describe("openDrafts", () => {
  it("gives each open row its planned draft, after the logged ones", () => {
    const out = openDrafts(we([logged()]), [reps(12), reps(10), reps(9)]);
    expect(out.map(d => d.segments[0].reps)).toEqual([10, 9]);
  });

  it("leaves logged warm-ups out of the count", () => {
    const out = openDrafts(we([logged(true), logged()]), [reps(12), reps(10)]);
    expect(out.map(d => d.segments[0].reps)).toEqual([10]);
  });

  it("uses the default draft for a row with no plan", () => {
    const out = openDrafts(we([]), [null]);
    expect(out).toHaveLength(1);
  });

  it("has none for a skipped exercise or a run", () => {
    expect(openDrafts(we([], { status: "skipped" }), [reps(5)])).toEqual([]);
    expect(openDrafts(we([], { exercise: { kind: "distance", perSide: false } }), [null])).toEqual(
      []
    );
  });
});

describe("todayValues", () => {
  const t = today([reps(12)], [reps(10), reps(10), reps(9)]);

  it("adds up Total reps and counts Volume sets", () => {
    expect(todayValues(t, "e", "total", ex, new Map())).toEqual({ done: 12, estimate: 41 });
    expect(todayValues(t, "e", "volume", ex, new Map())).toEqual({ done: 1, estimate: 4 });
  });

  it("takes the best set for Reps and Added load", () => {
    expect(todayValues(t, "e", "reps", ex, new Map())).toEqual({ done: 12, estimate: 12 });
    const kg = today([reps(8, 5)], [reps(6, 10)]);
    expect(todayValues(kg, "e", "load", ex, new Map())).toEqual({ done: 5, estimate: 10 });
  });

  it("has no done value before the first set", () => {
    expect(todayValues(today([], [reps(8)]), "e", "total", ex, new Map())).toEqual({
      done: null,
      estimate: 8,
    });
  });
});
