import { describe, expect, it } from "@jest/globals";
import type { SetDraft } from "../types";
import { compareRest, compareSet, restsBefore } from "../vsLast";

const set = (reps: number, loadKg: number | null = null): SetDraft => ({
  warmup: false,
  segments: [{ kind: "full", side: "both", reps, seconds: null, loadKg, bands: [] }],
});

describe("compareSet", () => {
  it("is green for more reps at the same kg", () => {
    expect(compareSet(set(9, 10), set(8, 10), "reps")).toEqual({ reps: "better", load: null });
  });

  it("is orange for fewer reps when the kg went up, and green for the kg", () => {
    expect(compareSet(set(7, 12.5), set(8, 10), "reps")).toEqual({
      reps: "traded",
      load: "better",
    });
  });

  it("is red for fewer reps at the same or lighter kg", () => {
    expect(compareSet(set(6, 10), set(8, 10), "reps").reps).toBe("worse");
    expect(compareSet(set(6, 5), set(8, 10), "reps")).toEqual({ reps: "worse", load: "worse" });
  });

  it("has nothing to say without last time or when nothing changed", () => {
    expect(compareSet(set(8, 10), undefined, "reps")).toEqual({ reps: null, load: null });
    expect(compareSet(set(8, 10), set(8, 10), "reps")).toEqual({ reps: null, load: null });
  });

  it("counts both sides of a per-side set", () => {
    const sides = (l: number, r: number): SetDraft => ({
      warmup: false,
      segments: [
        { kind: "full", side: "left", reps: l, seconds: null, loadKg: null, bands: [] },
        { kind: "full", side: "right", reps: r, seconds: null, loadKg: null, bands: [] },
      ],
    });
    expect(compareSet(sides(5, 6), sides(5, 5), "reps").reps).toBe("better");
  });

  it("compares only the kg of a timed hold", () => {
    expect(compareSet(set(0, 10), set(0, 5), "time")).toEqual({ reps: null, load: "better" });
  });
});

describe("compareRest", () => {
  it("is green when shorter, red when longer, nothing within 10 s", () => {
    expect(compareRest(160, 190)).toBe("better");
    expect(compareRest(210, 180)).toBe("worse");
    expect(compareRest(185, 180)).toBeNull();
    expect(compareRest(null, 180)).toBeNull();
  });
});

describe("restsBefore", () => {
  const set = (warmup: boolean, restSec: number | null, skipped = false) => ({
    warmup,
    skipped,
    restSec,
  });

  it("gives each work set the rest stored with it", () => {
    expect(restsBefore([set(true, null), set(false, 90), set(false, 180)])).toEqual([90, 180]);
  });

  it("has no rest for a set stored without one, as older sets are", () => {
    expect(restsBefore([set(false, null), set(false, 120), { warmup: false }])).toEqual([
      null,
      120,
      null,
    ]);
  });

  it("never shows a rest under 10 s", () => {
    expect(restsBefore([set(false, 9), set(false, 10)])).toEqual([null, 10]);
  });

  it("has no rest for a skipped set", () => {
    expect(restsBefore([set(false, 60), set(false, 60, true), set(false, 60)])).toEqual([
      60,
      null,
      60,
    ]);
  });
});
