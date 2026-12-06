import { describe, expect, it } from "@jest/globals";
import {
  bulkPatch,
  copySetup,
  MIXED,
  shared,
  capNote,
  cappedSets,
  shiftKg,
  stepBulkRest,
  takesKgShift,
  stepBulkTargets,
  targetUnit,
  type BulkItem,
  type BulkTargets,
} from "../bulkEdit";
import { MAX_TARGET } from "../formatTarget";

const item = (over: Partial<BulkItem> = {}): BulkItem => ({
  section: "main",
  sets: 3,
  targetMin: 8,
  targetMax: 12,
  restSec: 180,
  loadKg: null,
  setLoadsKg: null,
  bands: null,
  ...over,
});

describe("shared", () => {
  it("gives the one value every item has", () => {
    expect(shared([3, 3, 3])).toBe(3);
    expect(shared([null, null])).toBe(null);
  });

  it("gives MIXED when they disagree", () => {
    expect(shared([3, 4])).toBe(MIXED);
    expect(shared([null, 8])).toBe(MIXED);
  });
});

describe("targetUnit", () => {
  it("names the unit when every item has the same kind", () => {
    expect(targetUnit(["reps", "reps"])).toBe("reps");
    expect(targetUnit(["time"])).toBe("seconds");
    expect(targetUnit(["duration"])).toBe("minutes");
  });

  it("is null for mixed kinds or a distance, so the targets can't be edited", () => {
    expect(targetUnit(["reps", "time"])).toBe(null);
    expect(targetUnit(["distance"])).toBe(null);
    expect(targetUnit(["reps", "distance"])).toBe(null);
  });
});

describe("stepBulkTargets", () => {
  const values = { sets: [3, 4], min: [8, 6], max: [12, 12] };
  const start: BulkTargets = { sets: MIXED, min: MIXED, max: 12 };

  it("steps a shared field and marks it touched", () => {
    const next = stepBulkTargets(start, new Set(), values, "max", 1, 1);
    expect(next.shown).toEqual({ sets: MIXED, min: MIXED, max: 13 });
    expect([...next.touched]).toEqual(["max"]);
  });

  it("steps a Mixed field from the smallest selected value", () => {
    expect(stepBulkTargets(start, new Set(), values, "sets", 1, 1).shown.sets).toBe(4);
    expect(stepBulkTargets(start, new Set(), values, "min", -1, 1).shown.min).toBe(5);
  });

  it("doesn't push Max when Min steps past it, so each item keeps its own Max", () => {
    // A 8–10, B 10–15: Min → 11 must not write 11 as every item's Max
    const vals = { sets: [3, 3], min: [8, 10], max: [10, 15] };
    const next = stepBulkTargets({ sets: 3, min: 10, max: MIXED }, new Set(), vals, "min", 1, 1);
    expect(next.shown).toEqual({ sets: 3, min: 11, max: MIXED });
    expect([...next.touched]).toEqual(["min"]);
  });

  it("doesn't push a shared bound along either", () => {
    const up = stepBulkTargets({ sets: 3, min: 12, max: 12 }, new Set(), values, "min", 1, 1);
    expect(up.shown).toEqual({ sets: 3, min: 13, max: 12 });
    expect([...up.touched]).toEqual(["min"]);
    const down = stepBulkTargets({ sets: 3, min: 8, max: 8 }, new Set(), values, "max", -1, 1);
    expect(down.shown).toEqual({ sets: 3, min: 8, max: 7 });
    expect([...down.touched]).toEqual(["max"]);
  });

  it("leaves a Mixed bound Mixed when the step doesn't move it", () => {
    const next = stepBulkTargets({ sets: 3, min: 6, max: MIXED }, new Set(), values, "min", 1, 1);
    expect(next.shown.max).toBe(MIXED);
    expect([...next.touched]).toEqual(["min"]);
  });
});

describe("stepBulkRest", () => {
  it("steps by 15 s and empties below 15 s", () => {
    expect(stepBulkRest(90, [90], 1)).toBe(105);
    expect(stepBulkRest(15, [15], -1)).toBe(null);
    expect(stepBulkRest(null, [null], 1)).toBe(15);
  });

  it("starts a Mixed rest from the smallest selected rest", () => {
    expect(stepBulkRest(MIXED, [120, 60, null], 1)).toBe(75);
    expect(stepBulkRest(MIXED, [null, null], 1)).toBe(15);
  });
});

describe("shiftKg", () => {
  it("adds to the one kg", () => {
    expect(shiftKg(item({ loadKg: 20 }), 2.5, 200)).toEqual({ loadKg: 22.5, setLoadsKg: null });
  });

  it("adds to every set's kg when the item has per-set loads", () => {
    expect(shiftKg(item({ loadKg: 10, setLoadsKg: "[10,12.5,15]" }), 1, 200)).toEqual({
      loadKg: 11,
      setLoadsKg: "[11,13.5,16]",
    });
  });

  it("clamps at 0, which empties the kg, and at the most kg", () => {
    expect(shiftKg(item({ loadKg: 2 }), -5, 200)).toEqual({ loadKg: null, setLoadsKg: null });
    expect(shiftKg(item({ loadKg: 58 }), 5, 60)).toEqual({ loadKg: 60, setLoadsKg: null });
    expect(shiftKg(item({ sets: 2, loadKg: 2, setLoadsKg: "[2,4]" }), -3, 200)).toEqual({
      loadKg: null,
      setLoadsKg: "[null,1]",
    });
  });

  it("gives kg to an exercise that has none, starting from 0", () => {
    expect(shiftKg(item(), 2, 200)).toEqual({ loadKg: 2, setLoadsKg: null });
    expect(shiftKg(item({ setLoadsKg: "[null,5,null]" }), 2, 200)).toEqual({
      loadKg: 2,
      setLoadsKg: "[2,7,2]",
    });
  });

  it("leaves a set that has a band and no kg alone", () => {
    const dip = item({ loadKg: null, setLoadsKg: "[null,10,6]", bands: '[["a"],[],[]]' });
    expect(shiftKg(dip, 2, 60)).toEqual({ loadKg: null, setLoadsKg: "[null,12,8]" });
    expect(shiftKg(item({ bands: '[["a"]]' }), 2, 60)).toBe(null);
  });

  it("is null for a zero shift, an empty kg going down, and a kg already at the cap", () => {
    expect(shiftKg(item({ loadKg: 10 }), 0, 200)).toBe(null);
    expect(shiftKg(item(), -2, 200)).toBe(null);
    expect(shiftKg(item({ loadKg: 60 }), 2, 60)).toBe(null);
  });
});

describe("takesKgShift", () => {
  it("takes any exercise with a set that isn't band-only, but never a distance", () => {
    expect(takesKgShift(item(), "reps")).toBe(true);
    expect(takesKgShift(item({ bands: '[["a"]]' }), "reps")).toBe(false);
    expect(takesKgShift(item({ loadKg: 10 }), "distance")).toBe(false);
  });
});

describe("cappedSets", () => {
  it("lists the sets an increase holds at the max", () => {
    expect(cappedSets(item({ setLoadsKg: "[60,37,43]", loadKg: 60 }), 2, 60)).toEqual([1]);
    expect(cappedSets(item({ loadKg: 59 }), 2, 60)).toEqual([1, 2, 3]);
    expect(cappedSets(item({ loadKg: 59 }), -2, 60)).toEqual([]);
  });
});

describe("capNote", () => {
  it("names the sets, or the whole exercise when every set stops", () => {
    expect(capNote("Wall HSPU", [1], 3, 60)).toBe("Wall HSPU set 1 stops at the 60 kg max");
    expect(capNote("Dip", [1, 2], 3, 60)).toBe("Dip sets 1 and 2 stop at the 60 kg max");
    expect(capNote("Dip", [1, 2, 3], 3, 60)).toBe("Dip stops at the 60 kg max");
  });
});

describe("bulkPatch", () => {
  it("applies only the touched fields", () => {
    expect(bulkPatch(item(), "reps", { sets: 5 })).toEqual({ sets: 5 });
    expect(bulkPatch(item(), "reps", {})).toEqual({});
  });

  it("skips rest for a warm-up", () => {
    expect(bulkPatch(item({ section: "warmup", restSec: null }), "reps", { restSec: 90 })).toEqual(
      {}
    );
    expect(bulkPatch(item(), "reps", { restSec: 90 })).toEqual({ restSec: 90 });
  });

  it("skips rest for a run", () => {
    expect(bulkPatch(item({ restSec: null }), "distance", { restSec: 90 })).toEqual({});
  });

  it("skips targets for a distance", () => {
    expect(bulkPatch(item(), "distance", { targetMin: 5, sets: 2 })).toEqual({ sets: 2 });
  });

  it("keeps min at or under the item's own max", () => {
    expect(bulkPatch(item({ targetMax: 10 }), "reps", { targetMin: 12 })).toEqual({
      targetMin: 12,
      targetMax: 12,
    });
    expect(bulkPatch(item({ targetMin: 10 }), "reps", { targetMax: 6 })).toEqual({
      targetMin: 6,
      targetMax: 6,
    });
    expect(bulkPatch(item({ targetMax: MAX_TARGET }), "reps", { targetMin: 15 })).toEqual({
      targetMin: 15,
    });
  });

  it("fixes each item's bounds on its own when only Min is written", () => {
    const fields = { targetMin: 11 };
    const a = bulkPatch(item({ targetMin: 8, targetMax: 10 }), "reps", fields);
    const b = bulkPatch(item({ targetMin: 10, targetMax: 15 }), "reps", fields);
    expect(a).toEqual({ targetMin: 11, targetMax: 11 });
    expect(b).toEqual({ targetMin: 11 });
  });

  it("shifts kg, skipping a distance and a band-only item", () => {
    expect(bulkPatch(item({ loadKg: 20 }), "reps", { kgDelta: -2 }, 200)).toEqual({
      loadKg: 18,
      setLoadsKg: null,
    });
    expect(bulkPatch(item({ loadKg: 20 }), "distance", { kgDelta: 2 }, 200)).toEqual({});
    expect(bulkPatch(item({ bands: '[["a"]]' }), "reps", { kgDelta: 2 }, 200)).toEqual({});
  });
});

describe("copySetup", () => {
  const source = item({ sets: 4, targetMin: 5, targetMax: MAX_TARGET, restSec: 120 });

  it("copies sets, targets and rest", () => {
    expect(copySetup(source, "reps", item(), "reps")).toEqual({
      sets: 4,
      targetMin: 5,
      targetMax: MAX_TARGET,
      restSec: 120,
    });
  });

  it("skips targets for a different kind and rest for a warm-up", () => {
    expect(copySetup(source, "reps", item({ section: "warmup" }), "time")).toEqual({ sets: 4 });
  });

  it("skips rest to or from a run", () => {
    expect(copySetup(source, "reps", item({ restSec: null }), "distance")).toEqual({ sets: 4 });
    const run = item({ sets: 1, restSec: null });
    expect(copySetup(run, "distance", item(), "reps")).toEqual({ sets: 1 });
  });

  it("doesn't copy a warm-up source's missing rest over a work exercise's rest", () => {
    const warm = item({ section: "warmup", restSec: null, sets: 1 });
    expect(copySetup(warm, "reps", item(), "reps")).toEqual({
      sets: 1,
      targetMin: 8,
      targetMax: 12,
    });
  });
});
