import { describe, expect, it } from "@jest/globals";
import { historySessions } from "../chart";
import { vsPrevious } from "../historyCompare";
import type { ProgressSet } from "../types";
import type { SegmentDraft } from "../../types";

const seg = (p: Partial<SegmentDraft>): SegmentDraft => ({
  kind: "full", side: "both", reps: null, seconds: null, loadKg: null, bands: [], ...p,
});
let n = 0;
const set = (
  workoutId: string,
  day: string,
  p: Partial<SegmentDraft>,
  extra: Partial<ProgressSet> = {}
): ProgressSet => ({
  setId: `s${n++}`, workoutId, exerciseId: "pike", startedAt: `${day}T08:00:00.000Z`,
  source: "app", segments: [seg(p)], ...extra,
});

describe("vsPrevious", () => {
  it("colours each set against the same set number in the session before", () => {
    const s = historySessions([
      set("a", "2026-12-14", { reps: 11 }),
      set("a", "2026-12-14", { reps: 7 }, { restSec: 120 }),
      set("b", "2026-12-18", { reps: 12 }),
      set("b", "2026-12-18", { reps: 6 }, { restSec: 150 }),
      set("b", "2026-12-18", { reps: 12 }, { restSec: 150 }),
    ]);
    const vs = vsPrevious(s, "reps");
    expect(vs.get("b")!.map(v => [v.reps, v.restTrend, v.restLast])).toEqual([
      ["better", null, null],
      ["worse", "worse", 120],
      [null, null, null],
    ]);
    // The oldest session has nothing before it
    expect(vs.get("a")!.map(v => v.reps)).toEqual([null, null]);
    expect(vs.get("a")![1].rest).toBe(120);
  });

  it("calls fewer reps on more kg a trade, and colours the kg", () => {
    const s = historySessions([
      set("a", "2026-12-01", { reps: 8, loadKg: 10 }),
      set("b", "2026-12-08", { reps: 6, loadKg: 15 }),
    ]);
    expect(vs(s).get("b")![0]).toMatchObject({ reps: "traded", load: "better" });
  });

  it("skips log results, both as a session and as the one compared against", () => {
    const s = historySessions([
      set("a", "2026-12-01", { reps: 8 }),
      set("log", "2026-12-04", { reps: 20 }, { source: "log" }),
      set("b", "2026-12-08", { reps: 9 }),
    ]);
    const v = vs(s);
    expect(v.get("b")![0].reps).toBe("better");
    expect(v.get("log")![0].reps).toBeNull();
  });

  it("leaves a set done another way (Slow, Paused) uncoloured", () => {
    const s = historySessions([
      set("a", "2026-12-01", { reps: 8 }),
      set("b", "2026-12-08", { reps: 5 }, { tags: JSON.stringify(["slow"]) }),
    ]);
    expect(vs(s).get("b")![0]).toMatchObject({ reps: null, load: null });
  });

  it("drops rests under 10 s", () => {
    const s = historySessions([set("a", "2026-12-01", { reps: 8 }, { restSec: 5 })]);
    expect(vs(s).get("a")![0].rest).toBeNull();
  });
});

const vs = (s: ReturnType<typeof historySessions>) => vsPrevious(s, "reps");
