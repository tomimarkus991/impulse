import { describe, expect, it } from "@jest/globals";
import { fillRows, setsLabel } from "../fillSets";
import type { BandUse } from "../../db/types";
import type { SegmentDraft, SetDraft } from "../types";

const seg = (over: Partial<SegmentDraft> = {}): SegmentDraft => ({
  kind: "full",
  side: "both",
  reps: 6,
  seconds: null,
  loadKg: 10,
  bands: [],
  ...over,
});
const set = (...segments: SegmentDraft[]): SetDraft => ({ warmup: false, segments });

describe("fillRows", () => {
  it("copies only the reps when only the reps changed", () => {
    const before = set(seg());
    const after = set(seg({ reps: 20 }));
    const rows = [set(seg({ loadKg: 12.5 })), set(seg({ loadKg: 15 }))];
    expect(fillRows(before, after, rows)).toEqual([
      set(seg({ reps: 20, loadKg: 12.5 })),
      set(seg({ reps: 20, loadKg: 15 })),
    ]);
  });

  it("copies the kg when the kg changed, and keeps each row's reps", () => {
    const rows = [set(seg({ reps: 8 }))];
    expect(fillRows(set(seg()), set(seg({ loadKg: 20 })), rows)).toEqual([
      set(seg({ reps: 8, loadKg: 20 })),
    ]);
  });

  it("copies bands", () => {
    const band: BandUse[] = [{ equipmentId: "red", wraps: 1 }];
    expect(fillRows(set(seg()), set(seg({ bands: band })), [set(seg())])).toEqual([
      set(seg({ bands: band })),
    ]);
  });

  it("copies a hold's seconds", () => {
    const hold = (s: number) => seg({ reps: null, seconds: s, loadKg: null });
    expect(fillRows(set(hold(30)), set(hold(45)), [set(hold(30))])).toEqual([set(hold(45))]);
  });

  it("takes the whole set where a row has another shape (a drop set, sides)", () => {
    const after = set(seg({ reps: 20 }), seg({ kind: "partial", reps: 4 }));
    const out = fillRows(set(seg()), after, [set(seg())]);
    expect(out).toEqual([after]);
  });

  it("takes the whole set for an empty row or when there was nothing before", () => {
    const after = set(seg({ reps: 20 }));
    expect(fillRows(set(seg()), after, [null])).toEqual([after]);
    expect(fillRows(null, after, [set(seg({ loadKg: 30 }))])).toEqual([after]);
  });

  it("never copies tags, notes or style; a row keeps its own pending tags", () => {
    const after: SetDraft = {
      ...set(seg({ reps: 20 })),
      style: ["explosive"],
      pending: { tags: '["hard"]', note: "x" },
    };
    const row: SetDraft = { ...set(seg()), pending: { tags: "[]", note: "mine" } };
    expect(fillRows(set(seg()), after, [row, null])).toEqual([
      { ...set(seg({ reps: 20 })), pending: { tags: "[]", note: "mine" } },
      set(seg({ reps: 20 })),
    ]);
  });

  it("returns the rows unchanged when nothing changed", () => {
    const rows = [set(seg({ reps: 8 }))];
    expect(fillRows(set(seg()), set(seg()), rows)).toEqual(rows);
  });
});

describe("setsLabel", () => {
  it("names the rows", () => {
    expect(setsLabel([1])).toBe("set 2");
    expect(setsLabel([1, 2, 3])).toBe("sets 2–4");
    expect(setsLabel([1, 3])).toBe("sets 2 and 4");
    expect(setsLabel([1, 2, 4])).toBe("sets 2, 3 and 5");
  });
});
