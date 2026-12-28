process.env.TZ = "Europe/Tallinn";
import { describe, expect, it } from "@jest/globals";
import type { SelectExercise, SelectGoal } from "../../db/types";
import type { ProgressSet } from "../../workout/progress/types";
import type { SegmentDraft } from "../../workout/types";
import {
  bestFor,
  countsForGoal,
  uncountedBest,
  goalBadges,
  goalLabel,
  goalMetricsFor,
  goalFromInput,
  goalSpec,
  goalStart,
  goalLevel,
  goalValue,
} from "../goals";
import type { GoalSpec } from "../types";

const seg = (p: Partial<SegmentDraft>): SegmentDraft => ({
  kind: "full",
  side: "both",
  reps: null,
  seconds: null,
  loadKg: null,
  bands: [],
  ...p,
});
const spec = (p: Partial<GoalSpec>): GoalSpec => ({
  metric: "reps",
  value: 10,
  minReps: null,
  time: false,
  external: false,
  ...p,
});
const band = [{ equipmentId: "b1", wraps: 1 as const }];
const bands = new Map([["b1", { id: "b1", name: "Red", assistKg: 20, strength: "medium" }]]);
const value = (g: Partial<GoalSpec>, segs: Partial<SegmentDraft>[]) =>
  goalValue(spec(g), segs.map(seg), bands);

describe("goalValue", () => {
  it("reads the most kg done for at least the goal's reps", () => {
    const g = { metric: "load" as const, value: 30, minReps: 3 };
    expect(
      value(g, [
        { reps: 5, loadKg: 20 },
        { reps: 1, loadKg: 30 },
      ])
    ).toBe(20);
    expect(value(g, [{ reps: 5, loadKg: 25, kind: "partial" }])).toBeNull();
    expect(value(g, [{ reps: 2, loadKg: 25 }])).toBeNull();
  });

  it("reads a per-side load set's weaker side", () => {
    const g = { metric: "load" as const, value: 10, minReps: 1 };
    expect(
      value(g, [
        { side: "left", reps: 3, loadKg: 12 },
        { side: "right", reps: 3, loadKg: 8 },
      ])
    ).toBe(8);
    expect(value(g, [{ side: "left", reps: 3, loadKg: 12 }])).toBeNull();
  });

  it("reads reps and holds without band or kg", () => {
    expect(value({ metric: "reps" }, [{ reps: 12 }, { reps: 15, loadKg: 10 }])).toBe(12);
    expect(value({ metric: "reps" }, [{ reps: 15, bands: band }])).toBeNull();
    expect(
      value({ metric: "hold", time: true }, [{ seconds: 25 }, { seconds: 40, bands: band }])
    ).toBe(25);
  });

  it("reads the most band-free reps for no band, kg allowed", () => {
    const g = { metric: "no_band" as const, value: 0, minReps: 8 };
    expect(
      value(g, [
        { reps: 6, loadKg: 5 },
        { reps: 10, bands: band },
      ])
    ).toBe(6);
    expect(value(g, [{ reps: 10, bands: band }])).toBeNull();
    expect(value({ ...g, time: true }, [{ seconds: 20 }])).toBe(20);
  });

  it("reads a per-side no-band set's weaker side", () => {
    const g = { metric: "no_band" as const, value: 0, minReps: 5 };
    expect(
      value(g, [
        { side: "left", reps: 6 },
        { side: "right", reps: 4 },
      ])
    ).toBe(4);
  });
});

describe("bestFor", () => {
  it("is the best value over the sets, null with none", () => {
    const set = (segs: Partial<SegmentDraft>[]) =>
      ({ segments: segs.map(seg) }) as unknown as ProgressSet;
    const g = spec({ metric: "reps" });
    expect(bestFor(g, [set([{ reps: 8 }]), set([{ reps: 11 }])], bands)).toBe(11);
    expect(bestFor(g, [], bands)).toBeNull();
  });
});

describe("goalLevel", () => {
  it.each([
    [110, "beginner"],
    [125, "intermediate"],
    [150, "advanced"],
    [151, "expert"],
  ])("a goal of %d over a best of 100 is %s", (target, level) => {
    expect(goalLevel(spec({ metric: "load", value: target, minReps: 1 }), 100)).toBe(level);
  });

  it("is Expert with no best yet", () => {
    expect(goalLevel(spec({ value: 5 }), null)).toBe("expert");
    expect(goalLevel(spec({ value: 5 }), 0)).toBe("expert");
  });

  it("is always Advanced for no band", () => {
    expect(goalLevel(spec({ metric: "no_band", value: 0, minReps: 2 }), 1)).toBe("advanced");
    expect(goalLevel(spec({ metric: "no_band", value: 0, minReps: 2 }), null)).toBe("advanced");
  });
});

describe("goalMetricsFor", () => {
  it("offers what fits the exercise", () => {
    expect(goalMetricsFor({ kind: "reps", loadStyle: "bodyweight" })).toEqual([
      "load",
      "reps",
      "no_band",
    ]);
    expect(goalMetricsFor({ kind: "reps", loadStyle: "external" })).toEqual(["load"]);
    expect(goalMetricsFor({ kind: "time", loadStyle: "bodyweight" })).toEqual(["hold", "no_band"]);
    expect(goalMetricsFor({ kind: "time", loadStyle: "external" })).toEqual([]);
    expect(goalMetricsFor({ kind: "distance", loadStyle: "bodyweight" })).toEqual([]);
  });
});

describe("goalLabel", () => {
  it("shows best and target in the goal's unit", () => {
    expect(goalLabel(spec({ metric: "load", value: 30, minReps: 3 }), 20)).toBe("+20 / +30 kg");
    expect(goalLabel(spec({ metric: "load", value: 100, external: true }), null)).toBe(
      "0 / 100 kg"
    );
    expect(goalLabel(spec({ metric: "hold", value: 30, time: true }), 20)).toBe("20 / 30 s");
    expect(goalLabel(spec({ metric: "no_band", value: 0, minReps: 8 }), 6)).toBe("6 / 8");
  });
});

const pull = {
  id: "pu",
  name: "Pull-up",
  pattern: "vertical_pull",
  kind: "reps",
  loadStyle: "bodyweight",
  archived: false,
} as SelectExercise;
const goalRow = (p: Partial<SelectGoal>): SelectGoal => ({
  id: "g1",
  exerciseId: "pu",
  metric: "load",
  value: 30,
  minReps: 3,
  tier: "iron",
  createdAt: "2026-12-07T10:00:00.000Z",
  archivedAt: null,
  ...p,
});

describe("goalBadges", () => {
  it("makes a strength badge per goal with its exercise's art", () => {
    const [b] = goalBadges([goalRow({})], [pull]);
    expect(b).toMatchObject({
      id: "goal-g1",
      kind: "strength",
      name: "Pull-up +30 kg × 3",
      level: "intermediate",
      mark: { glyph: "vertical_pull", main: "+30 kg", sub: "Pull-up × 3" },
      source: {
        type: "goal",
        goalId: "g1",
        exerciseId: "pu",
        metric: "load",
        value: 30,
        minReps: 3,
        time: false,
        external: false,
        createdAt: "2026-12-07T10:00:00.000Z",
      },
    });
    expect(b.group).toBeUndefined();
  });

  it("names each metric", () => {
    const names = goalBadges(
      [
        goalRow({ id: "a", metric: "reps", value: 12, minReps: null }),
        goalRow({ id: "b", metric: "no_band", value: 0, minReps: 8 }),
        goalRow({ id: "c", metric: "load", value: 20, minReps: 1 }),
      ],
      [pull]
    ).map(b => b.name);
    expect(names).toEqual(["Pull-up × 12", "Pull-up × 8, no band", "Pull-up +20 kg"]);
  });

  it("marks a goal with its target and exercise", () => {
    const marks = goalBadges(
      [
        goalRow({ id: "a", metric: "reps", value: 12, minReps: null }),
        goalRow({ id: "b", metric: "no_band", value: 0, minReps: 12 }),
      ],
      [pull]
    ).map(b => b.mark);
    expect(marks[0]).toEqual({ glyph: "vertical_pull", main: "12", sub: "Pull-up" });
    expect(marks[1]).toEqual({ glyph: "vertical_pull", main: "12", sub: "Pull-up, no band" });
  });

  it("skips a goal whose exercise is gone, and reads a stored tier as a level", () => {
    const badges = goalBadges(
      [
        goalRow({ exerciseId: "nope" }),
        goalRow({ id: "g2", tier: "mythic" }),
        goalRow({ id: "g3", tier: "gold" }),
        goalRow({ id: "g4", tier: "advanced" }),
      ],
      [pull]
    );
    expect(badges.map(b => [b.id, b.level])).toEqual([
      ["goal-g2", "intermediate"],
      ["goal-g3", "expert"],
      ["goal-g4", "advanced"],
    ]);
  });

  it("goalSpec reads the exercise's kind and load style", () => {
    expect(
      goalSpec(goalRow({ metric: "hold", value: 30, minReps: null }), {
        kind: "time",
        loadStyle: "external",
      })
    ).toEqual({ metric: "hold", value: 30, minReps: null, time: true, external: true });
  });
});

describe("goalFromInput", () => {
  const bw = { kind: "reps", loadStyle: "bodyweight" };
  it("keeps kg and the reps at that load for Added kg", () => {
    expect(goalFromInput(bw, "load", 22.5, 3)).toMatchObject({ value: 22.5, minReps: 3 });
  });
  it("stores a No band number in minReps with value 0", () => {
    expect(goalFromInput(bw, "no_band", 8, 1)).toMatchObject({ value: 0, minReps: 8 });
  });
  it("rounds reps and seconds and has no minReps", () => {
    expect(goalFromInput(bw, "reps", 12.4, 3)).toMatchObject({ value: 12, minReps: null });
  });
});

describe("goalStart", () => {
  it("is one step above the best, on the step grid", () => {
    expect(goalStart(20, 2.5)).toBe(22.5);
    expect(goalStart(21, 2.5)).toBe(22.5);
    expect(goalStart(null, 5)).toBe(5);
    expect(goalStart(0.3, 0.1)).toBe(0.4);
  });
});

describe("countsForGoal", () => {
  const made = "2026-12-20T10:00:00.000Z";
  it("counts a set confirmed after the goal was made", () => {
    expect(
      countsForGoal({ source: "app", startedAt: "2026-12-20T09:00:00.000Z", completedAt: "2026-12-20T10:05:00.000Z" }, made)
    ).toBe(true);
  });
  it("skips a set confirmed before it", () => {
    expect(
      countsForGoal({ source: "app", startedAt: "2026-12-20T09:00:00.000Z", completedAt: "2026-12-20T09:30:00.000Z" }, made)
    ).toBe(false);
  });
  it("counts a logged result by day, since it is saved at noon", () => {
    expect(countsForGoal({ source: "log", startedAt: "2026-12-20T08:00:00.000Z" }, made)).toBe(true);
    expect(countsForGoal({ source: "log", startedAt: "2026-12-19T10:00:00.000Z" }, made)).toBe(false);
  });
});

describe("uncountedBest", () => {
  const made = "2026-12-18T19:35:00.000Z";
  const g = spec({ metric: "load", value: 24, minReps: 1, external: true });
  const at = (iso: string, loadKg: number) =>
    ({ source: "app", startedAt: iso, completedAt: iso, segments: [seg({ reps: 5, loadKg })] }) as unknown as ProgressSet;
  it("gives the best from before the goal when nothing since beats it", () => {
    expect(uncountedBest(g, made, [at("2026-12-15T19:50:00.000Z", 23)], bands)).toBe(23);
    expect(uncountedBest(g, made, [at("2026-12-15T19:50:00.000Z", 23), at("2026-12-20T10:00:00.000Z", 22)], bands)).toBe(23);
  });
  it("is null once a set since the goal matches it, or with no sets", () => {
    expect(uncountedBest(g, made, [at("2026-12-15T19:50:00.000Z", 23), at("2026-12-20T10:00:00.000Z", 23)], bands)).toBeNull();
    expect(uncountedBest(g, made, [], bands)).toBeNull();
  });
});
