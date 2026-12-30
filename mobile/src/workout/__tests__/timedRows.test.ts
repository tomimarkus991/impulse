import { describe, expect, it } from "@jest/globals";
import {
  drillSeconds,
  fromTimedTarget,
  repsToSeconds,
  rowKind,
  stepTimedSeconds,
  timedHistory,
  toTimedTarget,
  untimedHistory,
} from "../timedRows";
import type { SetDraft } from "../types";

const seg = (o: Partial<SetDraft["segments"][number]>) => ({
  kind: "full" as const, side: "both" as const, reps: null, seconds: null, loadKg: null, bands: [], ...o,
});

describe("timed rows", () => {
  it("a timed row's kind is time", () => {
    expect(rowKind("reps", true)).toBe("time");
    expect(rowKind("duration", true)).toBe("time");
    expect(rowKind("reps", false)).toBe("reps");
  });

  it("3 s per rep, to the nearest 5 s, at least 5 s", () => {
    expect(repsToSeconds(8)).toBe(25);
    expect(repsToSeconds(20)).toBe(60);
    expect(repsToSeconds(1)).toBe(5);
  });

  it("converts a target once when the row becomes timed", () => {
    expect(toTimedTarget("reps", 8, 12)).toEqual({ targetMin: 25, targetMax: 35 });
    expect(toTimedTarget("time", 40, 40)).toEqual({ targetMin: 40, targetMax: 40 });
    expect(toTimedTarget("duration", 2, 2)).toEqual({ targetMin: 120, targetMax: 120 });
    expect(toTimedTarget("reps", null, null)).toEqual({ targetMin: 30, targetMax: 30 });
    expect(toTimedTarget("reps", 5, 999)).toEqual({ targetMin: 30, targetMax: 30 });
    expect(toTimedTarget("distance", 1000, 1000)).toEqual({ targetMin: 30, targetMax: 30 });
    expect(toTimedTarget("reps", null, 10)).toEqual({ targetMin: 30, targetMax: 30 });
  });

  it("a per-side row's target is each side, so its seconds cover both: 10 each side → 60 s", () => {
    expect(toTimedTarget("reps", 10, 10, true)).toEqual({ targetMin: 60, targetMax: 60 });
    expect(toTimedTarget("reps", 8, 12, true)).toEqual({ targetMin: 50, targetMax: 70 });
    expect(toTimedTarget("time", 30, 30, true)).toEqual({ targetMin: 60, targetMax: 60 });
    expect(toTimedTarget("reps", 10, 10, false)).toEqual({ targetMin: 30, targetMax: 30 });
    // Each end agrees with a ready drill's
    expect(toTimedTarget("reps", 10, 10, true).targetMax).toBe(drillSeconds(10, "reps", true));
  });

  it("converts back when the row leaves Warm-up", () => {
    expect(fromTimedTarget("reps", 25, 35)).toEqual({ targetMin: 8, targetMax: 12 });
    expect(fromTimedTarget("reps", 1, 1)).toEqual({ targetMin: 1, targetMax: 1 });
    expect(fromTimedTarget("time", 40, 40)).toEqual({ targetMin: 40, targetMax: 40 });
    expect(fromTimedTarget("duration", 120, 150)).toEqual({ targetMin: 2, targetMax: 3 });
    expect(fromTimedTarget("reps", null, null)).toEqual({ targetMin: null, targetMax: null });
  });

  it("a ready drill's seconds", () => {
    expect(drillSeconds(10, "reps")).toBe(30);
    expect(drillSeconds(30, "time")).toBe(30);
    expect(drillSeconds(2, "duration")).toBe(120);
  });

  it("a per-side drill's seconds cover both sides: 30 s each side is 60 s", () => {
    expect(drillSeconds(30, "time", true)).toBe(60);
    expect(drillSeconds(10, "reps", true)).toBe(60);
    expect(drillSeconds(30, "time", false)).toBe(30);
  });

  it("last time's reps-only sets give way to the target's row, keeping the count", () => {
    const blank: SetDraft = { warmup: false, segments: [seg({ seconds: 60 })] };
    const reps: SetDraft = { warmup: false, segments: [seg({ reps: 20 })] };
    const timed: SetDraft = { warmup: false, segments: [seg({ seconds: 55 })] };
    expect(timedHistory([reps, timed], blank)).toEqual([blank, timed]);
  });

  it("an untimed reps row skips the timer's seconds-only sets of the same exercise", () => {
    const reps: SetDraft = { warmup: false, segments: [seg({ reps: 8 })] };
    const timed: SetDraft = { warmup: false, segments: [seg({ seconds: 55 })] };
    expect(untimedHistory([timed, reps], "reps")).toEqual([reps]);
    // A hold's sets are seconds-only by nature
    expect(untimedHistory([timed], "time")).toEqual([timed]);
  });
});

describe("stepTimedSeconds", () => {
  it("steps a plain timed row by 5 s, 5 s at the least", () => {
    expect(stepTimedSeconds(40, 1, false)).toBe(45);
    expect(stepTimedSeconds(5, -1, false)).toBe(5);
  });
  it("steps a per-side row by 5 s each side, keeping the total both sides", () => {
    // 60 s both sides is 30 s each side: + makes 35 each side, 70 in all
    expect(stepTimedSeconds(60, 1, true)).toBe(70);
    expect(stepTimedSeconds(60, -1, true)).toBe(50);
    expect(stepTimedSeconds(10, -1, true)).toBe(10);
  });
  it("starts an empty row at the default", () =>
    expect(stepTimedSeconds(null, 1, true)).toBe(30));
});
