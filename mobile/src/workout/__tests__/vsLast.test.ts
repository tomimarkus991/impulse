import { describe, expect, it } from "@jest/globals";
import type { StyleTag } from "../setTags";
import type { HistoryEntry, SetDraft } from "../types";
import {
  compareRest,
  compareSet,
  compareSides,
  kgDropText,
  lastWorkSets,
  restsBefore,
  sameStyle,
  workStyles,
} from "../vsLast";
import { untimedHistory } from "../timedRows";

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

  it("is orange for more reps when the kg went down, and red for the kg", () => {
    expect(compareSet(set(10, 7.5), set(8, 10), "reps")).toEqual({
      reps: "traded",
      load: "worse",
    });
    expect(compareSet(set(10, null), set(8, 10), "reps")).toEqual({
      reps: "traded",
      load: "worse",
    });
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

  it("compares a timed hold's kg", () => {
    expect(compareSet(set(0, 10), set(0, 5), "time")).toMatchObject({ reps: null, load: "better" });
  });

  const hold = (seconds: number, band: string | null = null): SetDraft => ({
    warmup: false,
    segments: [
      {
        kind: "full",
        side: "both",
        reps: null,
        seconds,
        loadKg: null,
        bands: band ? [{ equipmentId: band, wraps: 1 }] : [],
      },
    ],
  });
  const bands = new Map([
    ["red", { id: "red", name: "Red", assistKg: 15, strength: "medium" }],
    ["black", { id: "black", name: "Black", assistKg: 25, strength: "heavy" }],
  ]);

  it("is green for a longer hold, red for a shorter one", () => {
    expect(compareSet(hold(25), hold(20), "time").time).toBe("better");
    expect(compareSet(hold(15), hold(20), "time").time).toBe("worse");
    expect(compareSet(hold(20), hold(20), "time").time).toBeNull();
  });

  it("is green for less band help, and a longer hold without the band is green too", () => {
    const t = compareSet(hold(25), hold(20, "red"), "time", bands);
    expect(t.band).toBe("better");
    expect(t.time).toBe("better");
    expect(compareSet(hold(20, "red"), hold(20, "black"), "time", bands).band).toBe("better");
  });

  it("calls a shorter hold with less band a trade, and a longer one with more band too", () => {
    expect(compareSet(hold(15), hold(20, "red"), "time", bands).time).toBe("traded");
    const more = compareSet(hold(25, "black"), hold(20, "red"), "time", bands);
    expect(more).toMatchObject({ time: "traded", band: "worse" });
  });

  it("counts a hold done on the timer by a reps exercise in seconds", () => {
    expect(compareSet(hold(25), hold(20), "reps", undefined, true).time).toBe("better");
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

describe("kgDropText", () => {
  it("says how many kg came off", () => {
    expect(kgDropText(set(8, null), set(8, 10))).toBe("−10 kg");
    expect(kgDropText(set(8, 0), set(8, 12.5))).toBe("−12.5 kg");
    expect(kgDropText(set(8, 7.5), set(8, 10))).toBe("−2.5 kg");
  });

  it("has nothing when the kg didn't go down or there is no last time", () => {
    expect(kgDropText(set(8, 10), set(8, 10))).toBeNull();
    expect(kgDropText(set(8, 12), set(8, 10))).toBeNull();
    expect(kgDropText(set(8, null), set(8, null))).toBeNull();
    expect(kgDropText(set(8, null), undefined)).toBeNull();
  });

  it("doesn't show float noise", () => {
    expect(kgDropText(set(8, 0.1), set(8, 0.3))).toBe("−0.2 kg");
  });
});

describe("sameStyle", () => {
  it("is the same for the same style tags in any order", () => {
    expect(sameStyle([], [])).toBe(true);
    expect(sameStyle(["slow", "paused"], ["paused", "slow"])).toBe(true);
  });

  it("differs when a style tag was added, dropped or swapped", () => {
    expect(sameStyle(["slow"], [])).toBe(false);
    expect(sameStyle([], ["kipping"])).toBe(false);
    expect(sameStyle(["explosive"], ["slowEccentric"])).toBe(false);
    expect(sameStyle(["slow", "paused"], ["slow"])).toBe(false);
  });

  it("ignores how the set felt", () => {
    expect(sameStyle(["hard", "slow"], ["slow", "easy", "pain"])).toBe(true);
  });

  it("takes a set with no style known as plain", () => {
    expect(sameStyle([], undefined)).toBe(true);
    expect(sameStyle(["slow"], undefined)).toBe(false);
  });
});

describe("lastWorkSets", () => {
  const warm: SetDraft = { ...set(5), warmup: true };
  const timerSet: SetDraft = {
    warmup: false,
    segments: [{ kind: "full", side: "both", reps: null, seconds: 30, loadKg: null, bands: [] }],
  };
  const entry = (sets: SetDraft[], styles?: StyleTag[][]): HistoryEntry => ({
    workoutExerciseId: "we1",
    presetId: null,
    startedAt: "2026-12-01T10:00:00Z",
    sets,
    styles,
  });

  it("gives each work set last time's style, so a row prefilled from it keeps it", () => {
    expect(lastWorkSets(entry([warm, set(8), set(6)], [["explosive"], []]))).toEqual([
      { ...set(8), style: ["explosive"] },
      set(6),
    ]);
  });

  it("keeps each style on its own set when the timer's seconds-only sets are left out", () => {
    const work = lastWorkSets(entry([timerSet, set(8), set(6)], [[], ["slow"], ["paused"]]));
    expect(untimedHistory(work, "reps").map(s => s.style)).toEqual([["slow"], ["paused"]]);
  });

  it("is the plain work sets without styles (older fixtures) or without an entry", () => {
    expect(lastWorkSets(entry([warm, set(8)]))).toEqual([set(8)]);
    expect(lastWorkSets(null)).toEqual([]);
  });
});

describe("workStyles", () => {
  it("gives each work set its style tags, without warm-ups or how it felt", () => {
    expect(
      workStyles([
        { warmup: true, tags: '["slow"]' },
        { warmup: false, tags: '["hard","explosive"]' },
        { warmup: false, tags: "[]" },
        { warmup: false, tags: '["paused","pain:elbow","slowEccentric"]' },
      ])
    ).toEqual([["explosive"], [], ["slowEccentric", "paused"]]);
  });
});

const sides = (left: number, right: number, leftKg = 6.5, rightKg = leftKg): SetDraft => ({
  warmup: false,
  segments: [
    { kind: "full", side: "left", reps: left, seconds: null, loadKg: leftKg, bands: [] },
    { kind: "full", side: "right", reps: right, seconds: null, loadKg: rightKg, bands: [] },
  ],
});

describe("compareSides", () => {
  it("rates each side against the same side last time", () => {
    expect(compareSides(sides(15, 12), sides(12, 12), "reps")).toEqual({
      left: "better",
      right: null,
    });
    expect(compareSides(sides(15, 13), sides(12, 12), "reps")).toEqual({
      left: "better",
      right: "better",
    });
    expect(compareSides(sides(12, 10), sides(12, 12), "reps")).toEqual({
      left: null,
      right: "worse",
    });
  });

  it("calls fewer reps on a heavier side a trade", () => {
    expect(compareSides(sides(10, 12, 8, 6.5), sides(12, 12), "reps")).toEqual({
      left: "traded",
      right: null,
    });
  });

  it("has nothing to say without a per-side set on both days", () => {
    expect(compareSides(sides(15, 12), set(24, 6.5), "reps")).toEqual({ left: null, right: null });
    expect(compareSides(sides(15, 12), undefined, "reps")).toEqual({ left: null, right: null });
    expect(compareSides(sides(15, 12), sides(12, 12), "time")).toEqual({ left: null, right: null });
  });
});
