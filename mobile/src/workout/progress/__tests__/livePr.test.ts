import { describe, expect, it } from "@jest/globals";
import { livePr, livePrText } from "../livePr";
import type { ProgressSet } from "../types";

const set = (workoutId: string, startedAt: string, reps: number, i = 0): ProgressSet => ({
  setId: `${workoutId}-${i}`,
  workoutId,
  exerciseId: "hspu",
  startedAt,
  source: "app",
  segments: [{ kind: "full", side: "both", reps, seconds: null, loadKg: null, bands: [] }],
});
const history = [set("w1", "2026-12-04T10:00:00Z", 7), set("w1", "2026-12-04T10:00:00Z", 5, 1)];

describe("livePr", () => {
  it("8 reps beats last best 7: a reps PR with the old best", () => {
    const e = livePr(history, [set("today", "2026-12-24T10:00:00Z", 8)], new Map(), []);
    expect(e?.kind).toBe("reps");
    expect(e?.setId).toBe("today-0");
    expect(livePrText(e!, "Wall HSPU", new Map(), [], new Date("2026-12-24T12:00:00Z"))).toEqual({
      title: "New best · 8 reps",
      detail: "Wall HSPU · was 7 reps · 4 Dec",
    });
  });
  it("matching the best isn't a PR", () => {
    expect(livePr(history, [set("today", "2026-12-24T10:00:00Z", 7)], new Map(), [])).toBeNull();
  });
  it("a first time isn't a PR", () => {
    expect(livePr([], [set("today", "2026-12-24T10:00:00Z", 8)], new Map(), [])).toBeNull();
  });
  it("other exercises' history doesn't count", () => {
    const other = { ...set("w2", "2026-12-10T10:00:00Z", 20), exerciseId: "dip" };
    expect(
      livePr([...history, other], [set("today", "2026-12-24T10:00:00Z", 8)], new Map(), [])?.kind
    ).toBe("reps");
  });
});
