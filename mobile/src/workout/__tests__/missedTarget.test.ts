import { describe, expect, it } from "@jest/globals";
import type { SegmentDraft, SetDraft } from "../types";
import { missedTarget, missedTargetText } from "../missedTarget";

const seg = (o: Partial<SegmentDraft>): SegmentDraft => ({
  kind: "full",
  side: "both",
  reps: null,
  seconds: null,
  loadKg: null,
  bands: [],
  ...o,
});
const set = (reps: number, loadKg: number | null = null): SetDraft => ({
  warmup: false,
  segments: [seg({ reps, loadKg })],
});
const timed = (seconds: number, loadKg: number | null = null): SetDraft => ({
  warmup: false,
  segments: [seg({ seconds, loadKg })],
});
const names = new Map<string, string>();

describe("missedTarget", () => {
  it("reaching the goal's top reaches a target planned past it", () => {
    expect(missedTarget(set(15), set(12), "reps", 12)).toBeNull();
    expect(missedTarget(set(15), set(13), "reps", 12)).toBeNull();
    expect(missedTarget(set(15), set(11), "reps", 12)).toEqual({ reps: 1, kg: 0, seconds: 0 });
    expect(missedTarget(timed(45), timed(30), "time", 30)).toBeNull();
    // Without a top it still compares with the row
    expect(missedTarget(set(15), set(12), "reps")).toEqual({ reps: 3, kg: 0, seconds: 0 });
  });

  it("a set inside the goal range isn't a miss, even below last time's number", () => {
    // Goal 8–12, last time 12, today 10: inside the goal
    expect(missedTarget(set(12), set(10), "reps", 12, 8)).toBeNull();
    expect(missedTarget(timed(40), timed(35), "time", 45, 30)).toBeNull();
    // Below the goal's bottom it still is
    expect(missedTarget(set(12), set(7), "reps", 12, 8)).toEqual({ reps: 5, kg: 0, seconds: 0 });
    // Inside the goal, less kg is still a miss
    expect(missedTarget(set(12, 20), set(10, 15), "reps", 12, 8)).toEqual({
      reps: 0,
      kg: 5,
      seconds: 0,
    });
  });

  it("a reps goal doesn't cap a timed reps set's seconds", () => {
    expect(missedTarget(timed(60), timed(40), "reps", 12)).toEqual({ reps: 0, kg: 0, seconds: 20 });
  });

  it("the text names the capped target", () => {
    expect(missedTargetText(set(15), set(10), "reps", "bodyweight", names, 12)).toBe(
      "Target was 12 reps · −2 reps"
    );
  });

  it("is null when the set hit or beat the target", () => {
    expect(missedTarget(set(12, 6), set(12, 6), "reps")).toBeNull();
    expect(missedTarget(set(12, 6), set(14, 8), "reps")).toBeNull();
  });

  it("counts the reps short", () => {
    expect(missedTarget(set(12, 6), set(9, 6), "reps")).toEqual({ reps: 3, kg: 0, seconds: 0 });
  });

  it("counts the kg short", () => {
    expect(missedTarget(set(12, 6), set(12, 4), "reps")).toEqual({ reps: 0, kg: 2, seconds: 0 });
  });

  it("counts fewer reps as a miss even when heavier", () => {
    expect(missedTarget(set(12, 6), set(10, 8), "reps")).toEqual({ reps: 2, kg: 0, seconds: 0 });
  });

  it("counts both", () => {
    expect(missedTarget(set(12, 6), set(10, 4), "reps")).toEqual({ reps: 2, kg: 2, seconds: 0 });
  });

  it("adds a per-side set's reps over both sides", () => {
    const target: SetDraft = {
      warmup: false,
      segments: [seg({ side: "left", reps: 10 }), seg({ side: "right", reps: 10 })],
    };
    const done: SetDraft = {
      warmup: false,
      segments: [seg({ side: "left", reps: 10 }), seg({ side: "right", reps: 7 })],
    };
    expect(missedTarget(target, done, "reps")).toEqual({ reps: 3, kg: 0, seconds: 0 });
  });

  it("rounds kg so float steps don't show as a miss", () => {
    expect(missedTarget(set(5, 0.3), set(5, 0.1 + 0.2), "reps")).toBeNull();
    expect(missedTarget(set(5, 7.5), set(5, 5), "reps")?.kg).toBe(2.5);
  });

  it("compares a timed set's seconds", () => {
    expect(missedTarget(timed(40), timed(30), "time")).toEqual({ reps: 0, kg: 0, seconds: 10 });
    expect(missedTarget(timed(40), timed(45), "time")).toBeNull();
  });

  it("compares a reps exercise done on the timer by its seconds", () => {
    expect(missedTarget(timed(30), timed(20), "reps")).toEqual({ reps: 0, kg: 0, seconds: 10 });
  });

  it("leaves runs and rides out", () => {
    const run = (m: number): SetDraft => ({ warmup: false, segments: [seg({ distanceM: m })] });
    expect(missedTarget(run(5000), run(3000), "distance")).toBeNull();
  });
});

describe("missedTargetText", () => {
  it("says what was missed after the target", () => {
    expect(missedTargetText(set(12, 6), set(12, 4), "reps", "external", names)).toBe(
      "Target was 12 × 6 kg · −2 kg"
    );
    expect(missedTargetText(set(12, 6), set(9, 6), "reps", "external", names)).toBe(
      "Target was 12 × 6 kg · −3 reps"
    );
    expect(missedTargetText(set(12, 6), set(9, 4), "reps", "external", names)).toBe(
      "Target was 12 × 6 kg · missed both"
    );
  });

  it("says missed time in minutes once it reaches one", () => {
    expect(missedTargetText(timed(240), timed(60), "time", "bodyweight", names)).toBe(
      "Target was 4 min · −3 min"
    );
    expect(missedTargetText(timed(120), timed(30), "time", "bodyweight", names)).toBe(
      "Target was 2 min · −1:30"
    );
    expect(missedTargetText(timed(40), timed(30), "time", "bodyweight", names)).toBe(
      "Target was 40 s · −10 s"
    );
  });

  it("names one rep in the singular and reads well without a load", () => {
    expect(missedTargetText(set(8), set(7), "reps", "bodyweight", names)).toBe(
      "Target was 8 reps · −1 rep"
    );
  });

  it("keeps a bodyweight exercise's added kg", () => {
    expect(missedTargetText(set(8, 10), set(8, 5), "reps", "bodyweight", names)).toBe(
      "Target was 8 × +10 kg · −5 kg"
    );
  });

  it("says seconds for a timed set", () => {
    expect(missedTargetText(timed(40), timed(30), "time", "bodyweight", names)).toBe(
      "Target was 40 s · −10 s"
    );
  });

  it("is null when nothing was missed", () => {
    expect(missedTargetText(set(8), set(8), "reps", "bodyweight", names)).toBeNull();
  });
});
