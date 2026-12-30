import { describe, expect, it } from "@jest/globals";
import { nextBump, nextTimeLines, type NextTimeExercise } from "../nextTime";

const wall = { id: "wall_hspu", name: "Wall HSPU", archived: false, progressions: null };

const ex = (over: Partial<NextTimeExercise> = {}): NextTimeExercise => ({
  weId: "we1",
  name: "Pike push-up",
  exerciseId: "pike",
  section: "main",
  kind: "reps",
  bump: null,
  suggestion: null,
  ...over,
});
const bump = { text: "+2.5 kg", reason: "Every set hit 8" };
const step = {
  kind: "step" as const,
  steps: [wall],
  targetMax: 12,
  seenAt: "2026-12-18T09:00:00.000Z",
};

describe("nextTimeLines", () => {
  it("gives a bump line for a bump", () => {
    expect(nextTimeLines({ exercises: [ex({ bump })], guarded: new Set() })).toEqual([
      {
        kind: "bump",
        weId: "we1",
        name: "Pike push-up",
        text: "+2.5 kg",
        reason: "Every set hit 8",
      },
    ]);
  });

  it("shows only the step when an exercise has a step and a bump", () => {
    expect(
      nextTimeLines({ exercises: [ex({ bump, suggestion: step })], guarded: new Set() })
    ).toEqual([
      {
        kind: "step",
        weId: "we1",
        name: "Pike push-up",
        exerciseId: "pike",
        section: "main",
        steps: [{ id: "wall_hspu", name: "Wall HSPU" }],
        reason: "Every set hit 12 twice",
      },
    ]);
  });

  it("gives a weight line for added weight", () => {
    const weight = { kind: "weight" as const, kg: 2.5, targetMax: 12, seenAt: step.seenAt };
    expect(nextTimeLines({ exercises: [ex({ suggestion: weight })], guarded: new Set() })).toEqual([
      {
        kind: "weight",
        weId: "we1",
        name: "Pike push-up",
        exerciseId: "pike",
        section: "main",
        kg: 2.5,
        reason: "Every set hit 12 twice",
      },
    ]);
  });

  it("after one workout clearly past the top, says so", () => {
    const once = { ...step, once: "past" as const };
    const [line] = nextTimeLines({ exercises: [ex({ suggestion: once })], guarded: new Set() });
    expect(line).toMatchObject({ kind: "step", reason: "Every set went past 12" });
  });

  it("after today alone at the top, says today", () => {
    const today = { ...step, once: "today" as const };
    const [line] = nextTimeLines({ exercises: [ex({ suggestion: today })], guarded: new Set() });
    expect(line).toMatchObject({ kind: "step", reason: "Every set hit 12 today" });
  });

  it("drops a guarded exercise's step but keeps its bump", () => {
    expect(
      nextTimeLines({ exercises: [ex({ bump, suggestion: step })], guarded: new Set(["pike"]) })
    ).toMatchObject([{ kind: "bump", text: "+2.5 kg" }]);
  });

  it("gives no line without a bump or a suggestion", () => {
    expect(nextTimeLines({ exercises: [ex()], guarded: new Set() })).toEqual([]);
  });

  it("follows the exercises' order", () => {
    const lines = nextTimeLines({
      exercises: [
        ex({ weId: "a", bump }),
        ex({ weId: "b" }),
        ex({ weId: "c", exerciseId: "other", suggestion: step }),
      ],
      guarded: new Set(),
    });
    expect(lines.map(l => l.weId)).toEqual(["a", "c"]);
  });
});

describe("nextBump", () => {
  it("names each way the next workout steps up, and the top every set hit", () => {
    expect(nextBump(["kg"], "reps", 2.5, 5, 8)).toEqual({
      text: "+2.5 kg",
      reason: "Every set hit 8",
    });
    expect(nextBump(["band", "kg"], "reps", 1, 5, 10)).toEqual({
      text: "next band, +1 kg",
      reason: "Every set hit 10",
    });
    expect(nextBump(["time"], "time", 1, 5, 45)).toEqual({
      text: "+5 s",
      reason: "Every set hit 45 s",
    });
  });
});

describe("tendon plan lines", () => {
  it("shows the plan's line, ahead of a bump", () => {
    const plan = { tone: "waiting" as const, change: "stays at 6 kg", reason: "Plan · …" };
    expect(
      nextTimeLines({
        exercises: [ex({ plan, bump: { text: "+1 kg", reason: "Every set hit 12" } })],
        guarded: new Set(),
      })
    ).toEqual([{ kind: "plan", weId: ex().weId, name: ex().name, ...plan }]);
  });
});

describe("nextTimeLines: a held load (roadmap 35)", () => {
  it("gives a held line", () => {
    expect(
      nextTimeLines({ exercises: [ex({ held: "Set 3 had nothing left" })], guarded: new Set() })
    ).toEqual([
      { kind: "held", weId: "we1", name: "Pike push-up", reason: "Set 3 had nothing left" },
    ]);
  });
  it("a step still wins over a held load", () => {
    const lines = nextTimeLines({
      exercises: [ex({ held: "Set 3 had nothing left", suggestion: step })],
      guarded: new Set(),
    });
    expect(lines.map(l => l.kind)).toEqual(["step"]);
  });
});
