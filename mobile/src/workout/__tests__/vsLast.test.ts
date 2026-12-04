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
  it("gives each work set the gap since the set before it", () => {
    const at = (warmup: boolean, sec: number) => ({
      warmup,
      completedAt: new Date(Date.UTC(2026, 0, 1, 10, 0, sec)).toISOString(),
    });
    expect(restsBefore([at(true, 0), at(false, 60), at(false, 240), at(false, 420)])).toEqual([
      null,
      180,
      180,
    ]);
  });

  it("has no rest for a skipped set or the set after it", () => {
    const at = (sec: number, skipped = false) => ({
      warmup: false,
      skipped,
      completedAt: new Date(Date.UTC(2026, 0, 1, 10, 0, sec)).toISOString(),
    });
    expect(restsBefore([at(0), at(60, true), at(240), at(420)])).toEqual([null, null, null, 180]);
  });
});
