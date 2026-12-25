import { describe, expect, it } from "@jest/globals";
import { nextSetGoal } from "../goalBar";
import type { SetDraft } from "../types";

const set = (reps: number): SetDraft =>
  ({
    warmup: false,
    segments: [{ kind: "full", side: "both", reps, seconds: null, loadKg: null, bands: [] }],
  }) as unknown as SetDraft;
const base = {
  kind: "reps" as const,
  targetMin: 8,
  targetMax: 12,
  kg: null,
  addedKg: true,
  last: null,
};

describe("nextSetGoal", () => {
  it("goal and last time", () => {
    expect(nextSetGoal({ ...base, last: set(4) })).toEqual({
      goal: "Goal 8–12 reps",
      last: "last time 4",
    });
  });
  it("dips: the goal carries the added kg", () => {
    expect(nextSetGoal({ ...base, kg: 11 }).goal).toBe("Goal 8–12 reps · +11 kg");
  });
  it("a weighted exercise's kg has no plus", () => {
    expect(nextSetGoal({ ...base, kg: 40, addedKg: false }).goal).toBe("Goal 8–12 reps · 40 kg");
  });
  it("no goal range: only last time; no history either: nothing", () => {
    expect(nextSetGoal({ ...base, targetMin: null, targetMax: null, last: set(6) })).toEqual({
      goal: null,
      last: "last time 6",
    });
    expect(nextSetGoal({ ...base, targetMin: null, targetMax: null })).toEqual({
      goal: null,
      last: null,
    });
  });
});
