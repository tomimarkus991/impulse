import { describe, expect, it } from "@jest/globals";
import { startTarget } from "../startTarget";

describe("startTarget", () => {
  it("starts a rep exercise at 8–12 reps", () => {
    expect(startTarget("reps")).toEqual({ targetMin: 8, targetMax: 12 });
  });

  it("starts holds, timed work and runs without a target", () => {
    for (const kind of ["time", "duration", "distance"] as const) {
      expect(startTarget(kind)).toEqual({ targetMin: null, targetMax: null });
    }
  });
});
