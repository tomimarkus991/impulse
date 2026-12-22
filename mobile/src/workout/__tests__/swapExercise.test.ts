import { describe, expect, it } from "@jest/globals";
import type { SelectWorkoutExercise } from "../../db/types";
import { parsePlannedDrafts, withPlannedDraft } from "../plannedDrafts";
import { planSwap, swapCopy } from "../swapExercise";
import type { SetDraft } from "../types";

const draft = (reps: number): SetDraft => ({
  warmup: false,
  segments: [{ kind: "full", side: "both", reps, seconds: null, loadKg: null, bands: [] }],
});

const we = (over: Partial<SelectWorkoutExercise> = {}): SelectWorkoutExercise => ({
  id: "we",
  workoutId: "w",
  exerciseId: "rows",
  position: 1,
  section: "main",
  supersetGroup: "A",
  plannedSets: 4,
  targetMin: 6,
  targetMax: 10,
  restSec: 90,
  targetLoadKg: 20,
  targetSetLoadsKg: null,
  targetBands: null,
  plannedDrafts: null,
  status: "planned",
  note: "slow",
  bumpUndone: false,
  warmupPlan: null,
  guardrail: null,
  timed: false,
  rewarm: false,
  ...over,
});
const work = { warmup: false };
const skipped = { warmup: false, skipped: true };
const warmup = { warmup: true };

const place = { workoutId: "w", section: "main", supersetGroup: "A" };
const swapped = {
  exerciseId: "facepull",
  targetMin: 8,
  targetMax: 12,
  restSec: 180,
  targetLoadKg: null,
  targetSetLoadsKg: null,
  targetBands: null,
  plannedDrafts: null,
  status: "added",
  note: null,
  bumpUndone: false,
  warmupPlan: null,
  guardrail: null,
  timed: false,
  rewarm: false,
};

describe("planSwap", () => {
  it("keeps the done sets and puts the swapped-in exercise right after them", () => {
    const plan = planSwap({ ...we(), sets: [warmup, work] }, [], {
      exerciseId: "facepull",
      kind: "reps",
      sets: 3,
      left: 3,
    });
    expect(plan.update).toEqual({ plannedSets: 1, plannedDrafts: null });
    expect(plan.added).toEqual([{ ...place, ...swapped, position: 2, plannedSets: 3 }]);
  });

  it("follows the done sets with the original's last sets, keeping its targets", () => {
    const plan = planSwap({ ...we(), sets: [work, skipped] }, [], {
      exerciseId: "facepull",
      kind: "reps",
      sets: 1,
      left: 2,
    });
    expect(plan.update).toEqual({ plannedSets: 2, plannedDrafts: null });
    expect(plan.added).toEqual([
      { ...place, ...swapped, position: 2, plannedSets: 1 },
      {
        workoutId: "w",
        exerciseId: "rows",
        position: 3,
        section: "main",
        supersetGroup: "A",
        plannedSets: 1,
        targetMin: 6,
        targetMax: 10,
        restSec: 90,
        targetLoadKg: 20,
        targetSetLoadsKg: null,
        targetBands: null,
        plannedDrafts: null,
        status: "added",
        note: null,
        bumpUndone: false,
        warmupPlan: null,
        guardrail: null,
        timed: false,
        rewarm: false,
      },
    ]);
  });

  it("turns the card itself into the swapped-in exercise when nothing is done", () => {
    // A warm-up alone isn't a done set: it goes along with the swap
    const plan = planSwap({ ...we(), sets: [warmup] }, [], {
      exerciseId: "facepull",
      kind: "reps",
      sets: 4,
      left: 4,
    });
    expect(plan.update).toEqual({ ...swapped, plannedSets: 4 });
    expect(plan.added).toEqual([]);
    expect(plan.shifts).toEqual([]);
  });

  it("keeps the original's status on its later sets when nothing is done", () => {
    const plan = planSwap({ ...we(), sets: [] }, [], {
      exerciseId: "facepull",
      kind: "reps",
      sets: 1,
      left: 4,
    });
    expect(plan.update).toEqual({ ...swapped, plannedSets: 1 });
    expect(plan.added).toHaveLength(1);
    expect(plan.added[0]).toMatchObject({
      exerciseId: "rows",
      position: 2,
      plannedSets: 3,
      status: "planned",
      targetLoadKg: 20,
    });
  });

  it("gives holds and runs no target", () => {
    const plan = planSwap({ ...we(), sets: [work] }, [], {
      exerciseId: "plank",
      kind: "time",
      sets: 3,
      left: 3,
    });
    expect(plan.added[0]).toMatchObject({ targetMin: null, targetMax: null, restSec: 180 });
  });

  it("moves later exercises of the same section down by the cards added", () => {
    const others = [
      { id: "before", position: 0, section: "main" },
      { id: "we", position: 1, section: "main" },
      { id: "after", position: 2, section: "main" },
      { id: "cooldown", position: 3, section: "cooldown" },
    ];
    const swap = { exerciseId: "facepull", kind: "reps" as const, sets: 1, left: 3 };
    expect(planSwap({ ...we(), sets: [work] }, others, swap).shifts).toEqual([
      { id: "after", position: 4 },
    ]);
    expect(planSwap({ ...we(), sets: [work] }, others, { ...swap, sets: 3 }).shifts).toEqual([
      { id: "after", position: 3 },
    ]);
  });

  it("moves the drafts and kg of the original's later rows to its last card", () => {
    const text = [0, 1, 2, 3].reduce<string | null>(
      (t, i) => withPlannedDraft(t, i, draft(i)),
      null
    );
    const plan = planSwap(
      {
        ...we({ plannedDrafts: text, targetSetLoadsKg: "[20,22.5,25,27.5]" }),
        sets: [work],
      },
      [],
      { exerciseId: "facepull", kind: "reps", sets: 1, left: 3 }
    );
    expect(parsePlannedDrafts(plan.update.plannedDrafts ?? null)).toEqual([draft(0)]);
    expect(plan.added[0].plannedDrafts).toBeNull();
    expect(parsePlannedDrafts(plan.added[1].plannedDrafts)).toEqual([draft(2), draft(3)]);
    expect(plan.added[1].targetSetLoadsKg).toBe("[25,27.5]");
  });
});

describe("planSwap settings", () => {
  it("keeps the strip's settings and styles on the original's rows", () => {
    const text = JSON.stringify([
      { settings: { feet: "chair" } },
      { settings: { feet: "chair" } },
      { style: ["explosive"], settings: { feet: "step" } },
    ]);
    const plan = planSwap({ ...we({ plannedDrafts: text }), sets: [work] }, [], {
      exerciseId: "facepull",
      kind: "reps",
      sets: 1,
      left: 3,
    });
    expect(JSON.parse(plan.update.plannedDrafts!)).toEqual([{ settings: { feet: "chair" } }]);
    expect(JSON.parse(plan.added[1].plannedDrafts!)).toEqual([
      { style: ["explosive"], settings: { feet: "step" } },
    ]);
  });

  it("carries the last entry's settings to rows past the list", () => {
    const text = JSON.stringify([{ settings: { feet: "chair" } }]);
    const plan = planSwap({ ...we({ plannedDrafts: text }), sets: [work] }, [], {
      exerciseId: "facepull",
      kind: "reps",
      sets: 1,
      left: 3,
    });
    expect(JSON.parse(plan.added[1].plannedDrafts!)).toEqual([{ settings: { feet: "chair" } }]);
  });
});

describe("planSwap timed", () => {
  it("keeps a timed row timed with its seconds", () => {
    const timed = we({ timed: true, targetMin: 45, targetMax: 45 });
    const plan = planSwap({ ...timed, sets: [] }, [], {
      exerciseId: "other",
      kind: "reps",
      sets: 4,
      left: 4,
    });
    expect(plan.update).toMatchObject({ timed: true, targetMin: 45, targetMax: 45 });
  });
});

describe("swapCopy", () => {
  it("says what stays done and how many sets are left", () => {
    expect(swapCopy({ done: 1, left: 3, sets: 3, picked: "Face pull", original: "Row" })).toEqual({
      status: "Set 1 of 4 stays done. 3 sets left.",
      then: null,
      button: "Swap 3 sets",
    });
    expect(swapCopy({ done: 2, left: 1, sets: 1, picked: "Face pull", original: "Row" })).toEqual({
      status: "Sets 1–2 of 3 stay done. 1 set left.",
      then: null,
      button: "Swap 1 set",
    });
  });

  it("only counts the sets left when nothing is done", () => {
    expect(swapCopy({ done: 0, left: 4, sets: 2, picked: "Face pull", original: "Row" })).toEqual({
      status: "4 sets left.",
      then: "Then 2 more sets of Row.",
      button: "Swap 2 sets",
    });
    expect(swapCopy({ done: 0, left: 4, sets: 3, picked: "Face pull", original: "Row" }).then).toBe(
      "Then 1 more set of Row."
    );
  });
});
