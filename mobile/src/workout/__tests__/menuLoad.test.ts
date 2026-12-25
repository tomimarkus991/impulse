import { describe, expect, it } from "@jest/globals";
import { nextRowKg, rowsAtKg } from "../menuLoad";
import type { SetDraft } from "../types";

const draft = (loadKg: number | null, bands: string[] = []): SetDraft =>
  ({
    warmup: false,
    segments: [
      {
        kind: "full",
        side: "both",
        reps: 8,
        seconds: null,
        loadKg,
        bands: bands.map(id => ({ equipmentId: id })),
      },
    ],
  }) as unknown as SetDraft;
const logged = (n: number, warmups = 0) => ({
  sets: [
    ...Array.from({ length: warmups }, () => ({ warmup: true })),
    ...Array.from({ length: n }, () => ({ warmup: false })),
  ],
});

describe("nextRowKg", () => {
  it("dips: the routine has no kg, the rows carry last time's 11 kg", () => {
    expect(nextRowKg(logged(0), [draft(11), draft(11), draft(11)])).toBe(11);
  });
  it("reads the row after the logged ones; warm-ups don't shift it", () => {
    expect(nextRowKg(logged(1, 1), [draft(11), draft(12.5)])).toBe(12.5);
  });
  it("null when the next row has no kg or every row is logged", () => {
    expect(nextRowKg(logged(0), [draft(null)])).toBeNull();
    expect(nextRowKg(logged(2), [draft(11), draft(11)])).toBeNull();
  });
});

describe("rowsAtKg", () => {
  it("a lighter kg goes on every open row, logged rows untouched", () => {
    const rows = rowsAtKg(logged(1), [draft(11), draft(11), draft(11)], 5);
    expect(rows.map(r => [r.index, r.draft.segments[0].loadKg])).toEqual([
      [1, 5],
      [2, 5],
    ]);
  });
  it("a band row keeps its bands", () => {
    expect(rowsAtKg(logged(0), [draft(null, ["b1"]), draft(11)], 5).map(r => r.index)).toEqual([1]);
  });
});
