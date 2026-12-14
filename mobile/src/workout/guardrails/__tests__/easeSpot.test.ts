import { describe, expect, it } from "@jest/globals";
import { climbStep, easierStep, easierSteps, painSince } from "../easeSpot";
import type { PainRow } from "../types";

/** A ladder: wall push-up → push-up, bench dip → dip; shrug has none */
const ex = (id: string, kind = "reps", progressions: { of: string; step: number }[] = []) => ({
  id,
  kind,
  archived: false,
  progressions: JSON.stringify(progressions),
});
const ALL = [
  ex("wall_pushup", "reps", [{ of: "pushup", step: 1 }]),
  ex("knee_pushup", "reps", [{ of: "pushup", step: 2 }]),
  ex("pushup"),
  ex("bench_dip", "reps", [{ of: "dip", step: 1 }]),
  ex("dip"),
  ex("hold_dip", "time", [{ of: "dip", step: 2 }]),
  ex("shrug"),
];

describe("easierStep", () => {
  it("is the step just below on the exercise's ladder", () => {
    expect(easierStep(ALL[2], ALL)?.id).toBe("knee_pushup");
    expect(easierStep(ALL[1], ALL)?.id).toBe("wall_pushup");
  });
  it("skips a step of another kind (a hold below a rep exercise)", () => {
    expect(easierStep(ALL[4], ALL)?.id).toBe("bench_dip");
  });
  it("is null at the bottom of a ladder or without one", () => {
    expect(easierStep(ALL[0], ALL)).toBeNull();
    expect(easierStep(ALL[6], ALL)).toBeNull();
  });
  it("maps the ids that have one", () => {
    expect(easierSteps(["pushup", "shrug", "gone"], ALL)).toEqual(
      new Map([["pushup", "knee_pushup"]])
    );
  });
});

const row = (date: string, score: number, extra: Partial<PainRow> = {}): PainRow => ({
  date,
  kind: "muscle",
  part: "traps",
  side: "right",
  score,
  reason: null,
  workoutId: null,
  exerciseId: null,
  ...extra,
});
const TRAPS = { kind: "muscle" as const, part: "traps", side: null };

describe("painSince", () => {
  it("keeps the spot's region's pain from that workout or after its day", () => {
    const rows = [
      row("2026-12-08", 3, { workoutId: "w1" }),
      row("2026-12-08", 4), // same day, no workout: before it, maybe
      row("2026-12-09", 2, { kind: "joint", part: "trapezius_neck", side: null }),
      row("2026-12-09", 5, { part: "biceps" }),
      row("2026-12-09", 5, { reason: "protect" }),
      row("2026-12-07", 6),
    ];
    expect(painSince(rows, TRAPS, { workoutId: "w1", date: "2026-12-08" })).toEqual([
      rows[0],
      rows[2],
    ]);
  });
});

describe("climbStep", () => {
  it("keeps the step without pain", () => {
    expect(climbStep(2, [])).toBe(2);
    expect(climbStep(2, [row("2026-12-09", 0)])).toBe(2);
  });
  it("moves one step back on any pain, never below step 1", () => {
    expect(climbStep(2, [row("2026-12-09", 2)])).toBe(1);
    expect(climbStep(1, [row("2026-12-09", 3)])).toBe(1);
  });
  it("ends the climb on a 6 or more, or a log still there", () => {
    expect(climbStep(2, [row("2026-12-09", 6)])).toBeNull();
    expect(climbStep(2, [row("2026-12-09", 2, { ongoing: true })])).toBeNull();
  });
});
