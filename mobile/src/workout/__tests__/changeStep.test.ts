import { describe, expect, it } from "@jest/globals";
import type { SelectWorkoutExercise } from "../../db/types";
import { splitForStep } from "../changeStep";
import { parsePlannedDrafts, withPlannedDraft } from "../plannedDrafts";
import type { SetDraft } from "../types";

const draft = (reps: number): SetDraft => ({
  warmup: false,
  segments: [{ kind: "full", side: "both", reps, seconds: null, loadKg: null, bands: [] }],
});

const we = (over: Partial<SelectWorkoutExercise> = {}): SelectWorkoutExercise => ({
  id: "we",
  workoutId: "w",
  exerciseId: "rings",
  position: 1,
  section: "main",
  supersetGroup: "A",
  plannedSets: 4,
  targetMin: 8,
  targetMax: 10,
  restSec: 90,
  targetLoadKg: 5,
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

describe("splitForStep", () => {
  it("swaps the whole card when no work set is logged yet", () => {
    expect(splitForStep({ ...we(), sets: [] }, [], "plain")).toBeNull();
    // A warm-up alone isn't a done set: it goes along with the swap
    expect(splitForStep({ ...we(), sets: [warmup] }, [], "plain")).toBeNull();
  });

  it("keeps the done sets on the card and puts the rest on the new step right after it", () => {
    const split = splitForStep({ ...we(), sets: [warmup, work, skipped] }, [], "plain")!;
    expect(split.keep).toEqual({ plannedSets: 2, plannedDrafts: null });
    expect(split.added).toEqual({
      workoutId: "w",
      exerciseId: "plain",
      position: 2,
      section: "main",
      supersetGroup: "A",
      plannedSets: 2,
      targetMin: 8,
      targetMax: 10,
      restSec: 90,
      targetLoadKg: 5,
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
    });
  });

  it("makes room by moving later exercises of the same section down one", () => {
    const others = [
      { id: "before", position: 0, section: "main" },
      { id: "we", position: 1, section: "main" },
      { id: "after", position: 2, section: "main" },
      { id: "later", position: 5, section: "main" },
      { id: "cooldown", position: 3, section: "cooldown" },
    ];
    expect(splitForStep({ ...we(), sets: [work] }, others, "plain")!.shifts).toEqual([
      { id: "after", position: 3 },
      { id: "later", position: 6 },
    ]);
  });

  it("moves the drafts of rows not logged yet to the new card", () => {
    const text = [0, 1, 2].reduce<string | null>((t, i) => withPlannedDraft(t, i, draft(i)), null);
    const split = splitForStep(
      { ...we({ plannedDrafts: text }), sets: [work, work] },
      [],
      "plain"
    )!;
    expect(parsePlannedDrafts(split.keep.plannedDrafts)).toEqual([draft(0), draft(1)]);
    expect(parsePlannedDrafts(split.added.plannedDrafts)).toEqual([draft(2)]);
  });

  it("drops the draft list where nothing is left in it", () => {
    const text = withPlannedDraft(null, 3, draft(3));
    const split = splitForStep({ ...we({ plannedDrafts: text }), sets: [work] }, [], "plain")!;
    expect(split.keep.plannedDrafts).toBeNull();
    expect(parsePlannedDrafts(split.added.plannedDrafts)).toEqual([null, null, draft(3)]);
  });

  it("gives the new card the kg and bands of the rows it takes over", () => {
    const split = splitForStep(
      {
        ...we({
          targetLoadKg: 10,
          targetSetLoadsKg: "[10,12.5,15,15]",
          targetBands: '[["red"],["red"],["green"],[]]',
        }),
        sets: [work, work],
      },
      [],
      "plain"
    )!;
    expect(split.added.targetLoadKg).toBe(15);
    expect(split.added.targetSetLoadsKg).toBeNull();
    expect(split.added.targetBands).toBe('[["green"],[]]');
  });

  it("plans no sets on the new card once the plan is already done", () => {
    const split = splitForStep({ ...we({ plannedSets: 2 }), sets: [work, work, work] }, [], "x")!;
    expect(split.keep.plannedSets).toBe(3);
    expect(split.added.plannedSets).toBe(0);
  });
});
