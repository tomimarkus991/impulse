import { describe, expect, it } from "@jest/globals";
import type { SetDraft } from "../types";
import { shiftedRows, shiftedSeconds, TIME_STEPS } from "../timedStep";

const row = (...seconds: number[]): SetDraft =>
  ({
    warmup: false,
    segments: seconds.map((s, i) => ({
      side: seconds.length > 1 ? (i ? "right" : "left") : "both",
      seconds: s,
    })),
  }) as SetDraft;
const secs = (d: SetDraft) => d.segments.map(s => s.seconds);

describe("TIME_STEPS", () => {
  it("offers 5, 10, 15 and 60 s", () => expect(TIME_STEPS).toEqual([5, 10, 15, 60]));
});

describe("shiftedSeconds", () => {
  it("moves the row's seconds by the step, never under 5", () => {
    expect(shiftedSeconds(15, 15, 5)).toBe(20);
    expect(shiftedSeconds(15, 15, -15)).toBe(5);
    // No target yet: from the timer's 30 s
    expect(shiftedSeconds(null, null, 10)).toBe(40);
  });
});

describe("shiftedRows", () => {
  it("moves every row not done yet by the step, keeping their own seconds apart", () => {
    const out = shiftedRows([row(55), row(31), row(31)], 1, 5);
    expect(out.map(r => [r.index, secs(r.draft)])).toEqual([
      [1, [36]],
      [2, [36]],
    ]);
  });
  it("moves each side, never under 5, and skips rows that follow the target", () => {
    const out = shiftedRows([row(20, 20), null, row(8)], 0, -5);
    expect(out.map(r => [r.index, secs(r.draft)])).toEqual([
      [0, [15, 15]],
      [2, [5]],
    ]);
  });
});
