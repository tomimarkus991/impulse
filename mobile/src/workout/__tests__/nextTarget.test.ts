import { describe, expect, it } from "@jest/globals";
import {
  maxTestTarget,
  nextLine,
  nextSetTarget,
  PLAN_RULE,
  planGhostRows,
  planRange,
  warmupTarget,
  workRowOf,
} from "../nextTarget";
import type { SetDraft } from "../types";

const set = (reps: number, kg: number | null = null): SetDraft =>
  ({
    warmup: false,
    segments: [{ kind: "full", side: "both", reps, loadKg: kg, seconds: null }],
  }) as unknown as SetDraft;

const base = {
  kind: "reps" as const,
  targetMin: 8,
  targetMax: 12,
  addedKg: true,
  plan: false,
  setNo: 2,
  setCount: 3,
  last: null,
};

describe("nextSetTarget", () => {
  it("aims a plan at the goal's bottom to two above, stopping short", () => {
    expect(nextSetTarget({ ...base, plan: true, ghost: set(10, 10), last: set(9) })).toEqual({
      head: "Next · Set 2 of 3 · +10 kg",
      aim: "8–10 reps",
      rule: PLAN_RULE,
      history: "Last time set 2: 9",
    });
  });

  it("writes a hold's open aim with the + on the number (13s+)", () => {
    const hold = {
      warmup: false,
      segments: [{ kind: "full", side: "both", reps: null, loadKg: null, seconds: 13 }],
    } as unknown as SetDraft;
    expect(
      nextSetTarget({ ...base, kind: "time", targetMin: 10, targetMax: 999, ghost: hold })?.aim
    ).toBe("13s+");
  });

  it("aims at an eased row as it is, with last time under it", () => {
    expect(nextSetTarget({ ...base, ghost: set(5), last: set(9) })).toMatchObject({
      aim: "5 reps",
      history: "Last time set 2: 9",
    });
  });

  it("leaves out last time when the row is already prefilled with it", () => {
    expect(nextSetTarget({ ...base, ghost: set(9), last: set(9) })?.history).toBeNull();
  });

  it("keeps a plan's aim under the goal's top", () => {
    expect(nextSetTarget({ ...base, plan: true, targetMax: 9, ghost: set(9) })?.aim).toBe(
      "8–9 reps"
    );
  });

  it("matches or beats the planned reps without a plan, capped at the goal's top", () => {
    expect(nextSetTarget({ ...base, ghost: set(10, 12) })).toMatchObject({
      head: "Next · Set 2 of 3 · +12 kg",
      aim: "10+ reps",
      rule: null,
      history: null,
    });
    expect(nextSetTarget({ ...base, ghost: set(12) })?.aim).toBe("12 reps");
  });

  it("falls back to the goal without a planned value, and to nothing without either", () => {
    expect(nextSetTarget({ ...base, ghost: null })?.aim).toBe("8–12 reps");
    expect(nextSetTarget({ ...base, targetMin: null, targetMax: null, ghost: null })).toBeNull();
  });

  it("names a weighted exercise's kg without a plus, and skips other kinds", () => {
    expect(nextSetTarget({ ...base, addedKg: false, ghost: set(10, 40) })?.head).toBe(
      "Next · Set 2 of 3 · 40 kg"
    );
    expect(nextSetTarget({ ...base, kind: "distance", ghost: set(10) })).toBeNull();
  });
});

describe("warmupTarget", () => {
  it("is the warm-up's place, its set and the easy rule", () => {
    expect(warmupTarget(2, 3, "3 reps · +5 kg")).toEqual({
      head: "Next · Warm-up 2 of 3",
      aim: "3 reps · +5 kg",
      rule: "Easy, just get the feel",
      history: null,
    });
  });

  it("names a bare count as reps", () => {
    expect(warmupTarget(1, 1, "4").aim).toBe("4 reps");
    expect(warmupTarget(1, 2, "3 · +5 kg").aim).toBe("3 reps · +5 kg");
    expect(warmupTarget(1, 1, "30 s", "time").aim).toBe("30 s");
  });
});

describe("workRowOf", () => {
  it("numbers work rows after the warm-ups and repeats the last planned set past the plan", () => {
    const ghosts = [set(10), set(9)];
    const sets = [{ warmup: true }, { warmup: false }];
    expect(workRowOf(sets, ghosts, 0)).toBeNull();
    expect(workRowOf(sets, ghosts, 2)).toEqual({ setNo: 2, setCount: 2, ghost: set(9) });
  });
});

describe("nextLine", () => {
  it("puts the name, the place, the aim and the kg on one line", () => {
    const t = nextSetTarget({ ...base, plan: true, ghost: set(9, 10) })!;
    expect(nextLine("Pull-up", t)).toBe("Next: Pull-up · Set 2 of 3 · 8–10 reps · +10 kg");
    expect(nextLine("Pull-up", warmupTarget(2, 3, "3 reps · +5 kg"))).toBe(
      "Next: Pull-up · Warm-up 2 of 3 · 3 reps · +5 kg"
    );
  });
});

describe("below the goal", () => {
  it("raises last time's number to the goal's bottom", () => {
    expect(nextSetTarget({ ...base, ghost: set(5) })?.aim).toBe("8+ reps");
  });

  it("keeps a number already inside the goal", () => {
    expect(nextSetTarget({ ...base, ghost: set(9) })?.aim).toBe("9+ reps");
  });
});

describe("planRange", () => {
  it("runs from the goal's bottom two up, capped at the top", () => {
    expect(planRange(8, 12)?.text).toBe("8–10");
    expect(planRange(8, 9)?.text).toBe("8–9");
    expect(planRange(8, 8)?.text).toBe("8");
    expect(planRange(null, 12)).toBeNull();
  });
});

describe("planGhostRows", () => {
  it("moves each work set's reps into the plan's range", () => {
    const rows = planGhostRows([set(10), set(9), set(7), set(12), null], "reps", 8, 12);
    expect(rows.map(r => r?.segments[0].reps ?? null)).toEqual([10, 9, 8, 10, null]);
  });

  it("leaves warm-ups, other kinds and goal-less exercises alone", () => {
    const warm = { ...set(4), warmup: true };
    expect(planGhostRows([warm], "reps", 8, 12)[0]).toBe(warm);
    const t = set(5);
    expect(planGhostRows([t], "time", 8, 12)[0]).toBe(t);
    expect(planGhostRows([t], "reps", null, null)[0]).toBe(t);
  });
});

describe("maxTestTarget", () => {
  it("turns the next-set box into the max test", () => {
    expect(
      maxTestTarget({
        head: "Next · Set 1 of 3 · +12.5 kg",
        aim: "8–10 reps",
        rule: PLAN_RULE,
        history: "Last time set 1: 9",
      })
    ).toEqual({
      head: "Max test · Set 1 of 3 · +12.5 kg",
      aim: "Max reps",
      rule: null,
      history:
        "As many clean reps, stop 1 before failing. The plan setup comes back after this set.",
    });
  });
});
