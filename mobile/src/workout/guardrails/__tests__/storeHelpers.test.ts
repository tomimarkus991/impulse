import { describe, expect, it } from "@jest/globals";
import {
  actionsToApply,
  addPositions,
  hasLiveFix,
  inWorkoutOrder,
  lastSetCounts,
  painExercises,
  supersededEaseIns,
  toPainRow,
  replanWorkout,
  routineCounts,
  undoStep,
} from "../storeHelpers";
import type { PlanExercise } from "../applyFix";
import type { GuardrailAction, WeGuardrail } from "../types";

const NOW = new Date(2025, 11, 10, 12);
const act = (id: string, extra: Partial<GuardrailAction> = {}): GuardrailAction => ({
  id,
  key: id,
  kind: "fix",
  fix: { kind: "lighter" },
  level: 1,
  createdAt: "2025-12-01T00:00:00.000Z",
  until: null,
  appliedWorkoutId: null,
  undoneAt: null,
  ...extra,
});
const g = (extra: Partial<WeGuardrail> = {}): WeGuardrail => ({
  actionIds: ["a"],
  plannedSetsBefore: 4,
  loadPct: null,
  noBump: false,
  added: false,
  skipped: false,
  undone: false,
  ...extra,
});

describe("inWorkoutOrder", () => {
  it("sorts by section, then position", () => {
    const rows = [
      { id: "acc", section: "accessory", position: 0 },
      { id: "m2", section: "main", position: 2 },
      { id: "wu", section: "warmup", position: 5 },
      { id: "m1", section: "main", position: 1 },
    ];
    expect(inWorkoutOrder(rows).map(r => r.id)).toEqual(["wu", "m1", "m2", "acc"]);
  });
});

describe("lastSetCounts", () => {
  it("takes each exercise's latest workout", () => {
    const m = lastSetCounts([
      { exerciseId: "a", startedAt: "2025-12-01T10:00:00.000Z", n: 3 },
      { exerciseId: "a", startedAt: "2025-12-05T10:00:00.000Z", n: 5 },
      { exerciseId: "a", startedAt: "2025-12-03T10:00:00.000Z", n: 2 },
      { exerciseId: "b", startedAt: "2025-12-02T10:00:00.000Z", n: 4 },
    ]);
    expect(m).toEqual(
      new Map([
        ["a", 5],
        ["b", 4],
      ])
    );
  });
});

describe("addPositions", () => {
  it("goes after the last main exercise", () => {
    const rows = [
      { section: "warmup", position: 9 },
      { section: "main", position: 3 },
      { section: "main", position: 1 },
    ];
    expect(addPositions(rows, 2)).toEqual([4, 5]);
  });

  it("starts at 0 with no main exercise", () => {
    expect(addPositions([], 1)).toEqual([0]);
  });
});

describe("painExercises", () => {
  it("gives a set's card exercise and its warm-up step, else the skipped card", () => {
    expect(
      painExercises({ setExerciseId: "pike", setCardExerciseId: "hspu", skipCardExerciseId: null })
    ).toEqual({ exerciseId: "hspu", stepExerciseId: "pike" });
    expect(
      painExercises({ setExerciseId: null, setCardExerciseId: "hspu", skipCardExerciseId: null })
    ).toEqual({ exerciseId: "hspu", stepExerciseId: null });
    expect(
      painExercises({ setExerciseId: null, setCardExerciseId: null, skipCardExerciseId: "skip" })
    ).toEqual({ exerciseId: "skip", stepExerciseId: null });
    expect(
      painExercises({ setExerciseId: null, setCardExerciseId: null, skipCardExerciseId: null })
    ).toEqual({ exerciseId: null, stepExerciseId: null });
  });
});

describe("toPainRow", () => {
  it("copies the columns with the exercise", () => {
    expect(
      toPainRow(
        {
          date: "2025-12-01",
          kind: "joint",
          part: "elbow",
          side: "left",
          score: 4,
          reason: null,
          workoutId: "w1",
        },
        { exerciseId: "ex", stepExerciseId: "step" },
        { status: "ongoing", cause: "lifting" }
      )
    ).toEqual({
      date: "2025-12-01",
      kind: "joint",
      part: "elbow",
      side: "left",
      score: 4,
      reason: null,
      workoutId: "w1",
      exerciseId: "ex",
      stepExerciseId: "step",
      ongoing: true,
      cause: "lifting",
    });
  });
  it("carries a massage log's id, type and intensity", () => {
    const r = toPainRow(
      {
        date: "2025-12-01",
        kind: "muscle",
        part: "traps",
        side: null,
        score: 0,
        reason: "massage",
        workoutId: null,
      },
      { exerciseId: null, stepExerciseId: null },
      {
        id: "bl1",
        kind: "massage",
        status: "gone",
        cause: null,
        massageType: "deep_tissue",
        intensity: 4,
      }
    );
    expect(r.logId).toBe("bl1");
    expect(r.massage).toEqual({ type: "deep_tissue", intensity: 4 });
  });
  it("has no massage for a pain log", () => {
    const r = toPainRow(
      {
        date: "2025-12-01",
        kind: "joint",
        part: "elbow",
        side: null,
        score: 4,
        reason: null,
        workoutId: null,
      },
      { exerciseId: null, stepExerciseId: null },
      {
        id: "bl2",
        kind: "pain",
        status: "ongoing",
        cause: null,
        massageType: null,
        intensity: null,
      }
    );
    expect(r.massage).toBeUndefined();
  });
  it("is not ongoing without a log", () => {
    const r = toPainRow(
      {
        date: "2025-12-01",
        kind: "joint",
        part: "elbow",
        side: null,
        score: 4,
        reason: null,
        workoutId: null,
      },
      { exerciseId: null, stepExerciseId: null },
      null
    );
    expect([r.ongoing, r.cause]).toEqual([false, null]);
  });
  it("carries a gone log's goneOn, and none for an ongoing one", () => {
    const row = {
      date: "2025-12-01",
      kind: "joint",
      part: "elbow",
      side: "left",
      score: 4,
      reason: null,
      workoutId: null,
    };
    const ids = { exerciseId: null, stepExerciseId: null };
    const gone = toPainRow(row, ids, { status: "gone", cause: null, goneOn: "2025-12-09" });
    expect([gone.gone, gone.goneOn]).toEqual([true, "2025-12-09"]);
    expect(toPainRow(row, ids, { status: "gone", cause: null, goneOn: null }).goneOn).toBeNull();
    expect(
      toPainRow(row, ids, { status: "ongoing", cause: null, goneOn: null }).goneOn
    ).toBeUndefined();
  });
});

describe("undoStep", () => {
  it("removes an added exercise", () => {
    expect(undoStep(g({ added: true }))).toEqual({ kind: "remove" });
  });
  it("unskips a skipped one", () => {
    const skipped = g({ skipped: true, plannedSetsBefore: 3 });
    expect(undoStep(skipped)).toEqual({
      kind: "unskip",
      plannedSets: 3,
      status: "planned",
      guardrail: { ...skipped, undone: true },
    });
  });
  it("unskips back to the status it had, e.g. added by hand mid-workout", () => {
    expect(undoStep(g({ skipped: true, statusBefore: "added" }))).toMatchObject({
      kind: "unskip",
      status: "added",
    });
  });
  it("unskips an added-back exercise a pain fix skipped, and keeps its add-back", () => {
    const both = g({ added: true, addedBy: "add", actionIds: ["add", "pain"], skipped: true });
    const unskip = (actionIds: string[]) => ({
      kind: "unskip",
      plannedSets: 4,
      status: "added",
      guardrail: { ...both, actionIds, skipped: false },
    });
    expect(undoStep(both)).toEqual(unskip(["add", "pain"]));
    expect(undoStep(both, "pain")).toEqual(unskip(["add"]));
    expect(undoStep(both, "add")).toEqual({ kind: "remove" });
  });
  it("restores the sets before", () => {
    expect(undoStep(g({ plannedSetsBefore: 0 }))).toEqual({ kind: "restore", plannedSets: 0 });
  });
  it("removes an added exercise on its own add-back's workout-wide undo", () => {
    expect(undoStep(g({ added: true, addedBy: "add", actionIds: ["add", "ease"] }), "add")).toEqual(
      { kind: "remove" }
    );
    // Rows from before addedBy: the first action added it
    expect(undoStep(g({ added: true, actionIds: ["add", "ease"] }), "add")).toEqual({
      kind: "remove",
    });
  });
  it("keeps an added exercise when another fix on it is undone", () => {
    const added = g({
      added: true,
      addedBy: "add",
      actionIds: ["add", "ease"],
      plannedSetsBefore: 3,
      loadPct: 0.6,
      noBump: true,
    });
    expect(undoStep(added, "ease")).toEqual({
      kind: "strip",
      plannedSets: 3,
      guardrail: { ...added, actionIds: ["add"], loadPct: null, noBump: false },
    });
    expect(undoStep(g({ added: true, actionIds: ["add", "ease"] }), "ease")?.kind).toBe("strip");
  });
  it("gives back the exercise an easier step stood in for", () => {
    expect(undoStep(g({ swappedFrom: "dip", easeStep: 1 }))).toEqual({
      kind: "restore",
      plannedSets: 4,
      exerciseId: "dip",
    });
  });
  it("does nothing when none or already undone", () => {
    expect(undoStep(null)).toBeNull();
    expect(undoStep(g({ undone: true }))).toBeNull();
  });
});

describe("supersededEaseIns", () => {
  const actions = [
    act("old", { fix: { kind: "easeIn", step: 1 }, appliedWorkoutId: "w0" }),
    act("done", { fix: { kind: "easeIn", step: 2 }, appliedWorkoutId: "w0" }),
    act("undone", { fix: { kind: "easeIn", step: 0 }, undoneAt: "2025-12-02T00:00:00.000Z" }),
    act("deload", { fix: { kind: "deload", until: "2025-12-20T00:00:00.000Z" } }),
  ];
  it("returns the live ease-ins for a new ease-in", () => {
    expect(supersededEaseIns({ kind: "easeIn", step: 0 }, actions, NOW)).toEqual(["old"]);
  });
  it("returns none for another fix", () => {
    expect(supersededEaseIns({ kind: "lighter" }, actions, NOW)).toEqual([]);
  });
});

describe("actionsToApply", () => {
  const actions = [
    act("queued"),
    act("here", { fix: { kind: "easeIn", step: 1 }, appliedWorkoutId: "w1" }),
    act("before", { fix: { kind: "easeIn", step: 1 }, appliedWorkoutId: "w0" }),
    act("dismiss", { kind: "dismiss", fix: null }),
  ];
  it("leaves out actions already written into this workout and dead ones", () => {
    expect(actionsToApply(actions, "w1", NOW).map(a => a.id)).toEqual(["queued", "before"]);
  });
  it("keeps only the one asked for", () => {
    expect(actionsToApply(actions, "w1", NOW, "queued").map(a => a.id)).toEqual(["queued"]);
  });
});

describe("replanWorkout", () => {
  const we = (id: string, extra: Partial<PlanExercise> = {}): PlanExercise => ({
    id,
    exerciseId: `ex-${id}`,
    pattern: "vertical_pull",
    plannedSets: 4,
    section: "main",
    status: "planned",
    guardrail: null,
    ...extra,
  });
  const none = new Map<string, number>();

  it("drops the old ease-in, keeps the other fixes written here and adds the new ease-in", () => {
    // At start: deload (5 -> 3) then the old ease-in at 80% (3 -> 3)
    const exercises = [
      we("a", {
        plannedSets: 3,
        guardrail: g({
          actionIds: ["d", "old"],
          plannedSetsBefore: 5,
          loadPct: 0.8,
          noBump: true,
        }),
      }),
    ];
    const until = "2025-12-15T00:00:00.000Z";
    const actions = [
      act("d", { fix: { kind: "deload", until }, appliedWorkoutId: "w1" }),
      act("old", {
        fix: { kind: "easeIn", step: 2 },
        appliedWorkoutId: "w1",
        undoneAt: "2025-12-10T11:00:00.000Z",
      }),
      act("new", { fix: { kind: "easeIn", step: 0 } }),
    ];
    const { resets, writes } = replanWorkout(exercises, actions, "w1", "new", none, NOW, new Set());
    expect(resets).toEqual([
      {
        weId: "a",
        plannedSets: 5,
        guardrail: g({
          actionIds: ["d", "old"],
          plannedSetsBefore: 5,
          loadPct: 0.8,
          noBump: true,
          undone: true,
        }),
      },
    ]);
    // 5 -> deload 3 -> 60% 2
    expect(writes.updates).toEqual([
      {
        weId: "a",
        plannedSets: 2,
        guardrail: g({
          actionIds: ["d", "old", "new"],
          plannedSetsBefore: 5,
          loadPct: 0.6,
          noBump: true,
        }),
      },
    ]);
    expect(writes.applied).toEqual([
      { id: "d", fix: { kind: "deload", until } },
      { id: "new", fix: { kind: "easeIn", step: 1 } },
    ]);
  });

  it("leaves an ease back in's required drills as they are", () => {
    const exercises = [
      we("d", {
        section: "warmup",
        plannedSets: 1,
        guardrail: g({ actionIds: ["s"], plannedSetsBefore: 1, drill: true, added: true }),
      }),
    ];
    const actions = [act("new", { fix: { kind: "easeIn", step: 0 } })];
    expect(replanWorkout(exercises, actions, "w1", "new", none, NOW, new Set()).resets).toEqual([]);
  });

  it("keeps an ease-in written here at its step, and leaves user-undone and skipped exercises", () => {
    const exercises = [
      we("a", { plannedSets: 3, guardrail: g({ actionIds: ["e"], loadPct: 0.6, noBump: true }) }),
      we("b", { guardrail: g({ actionIds: ["e"], undone: true }) }),
      we("s", { status: "skipped", guardrail: g({ actionIds: ["p"], skipped: true }) }),
    ];
    const actions = [
      act("e", { fix: { kind: "easeIn", step: 1 }, appliedWorkoutId: "w1" }),
      act("p", {
        fix: {
          kind: "skip",
          exerciseIds: ["ex-s"],
          spot: { kind: "joint", part: "elbow", side: null },
        },
        appliedWorkoutId: "w1",
      }),
      act("l", { fix: { kind: "lighter" } }),
    ];
    const { resets, writes } = replanWorkout(exercises, actions, "w1", "l", none, NOW, new Set());
    expect(resets.map(r => r.weId)).toEqual(["a"]);
    // 4 -> 60% 3 -> 70% 2 (at least one set fewer)
    expect(writes.updates.map(u => [u.weId, u.plannedSets, u.guardrail.loadPct])).toEqual([
      ["a", 2, 0.6],
    ]);
    expect(writes.skips).toEqual([]);
    expect(writes.applied).toEqual([
      { id: "e", fix: { kind: "easeIn", step: 1 } },
      { id: "l", fix: { kind: "lighter" } },
    ]);
  });
});

describe("replanWorkout with a spot eased back in", () => {
  const spot = { kind: "muscle" as const, part: "traps", side: null };
  it("swaps the easier step back for the replan and runs the step this workout got again", () => {
    const exercises: PlanExercise[] = [
      {
        id: "a",
        exerciseId: "bench_dip",
        pattern: "vertical_push",
        plannedSets: 3,
        section: "main",
        status: "planned",
        guardrail: g({
          actionIds: ["s"],
          plannedSetsBefore: 3,
          noBump: true,
          easeStep: 1,
          swappedFrom: "dip",
        }),
      },
    ];
    const actions = [
      act("s", {
        fix: { kind: "easeSpot", exerciseIds: ["dip"], spot, step: 2 },
        appliedWorkoutId: "w1",
      }),
      act("l", { fix: { kind: "lighter" } }),
    ];
    const easier = new Map([["dip", "bench_dip"]]);
    const { resets, writes } = replanWorkout(
      exercises,
      actions,
      "w1",
      "l",
      new Map(),
      NOW,
      new Set(),
      easier
    );
    expect(resets).toMatchObject([{ weId: "a", plannedSets: 3, exerciseId: "dip" }]);
    expect(writes.swaps).toEqual([{ weId: "a", exerciseId: "bench_dip" }]);
    expect(writes.updates).toMatchObject([
      { weId: "a", plannedSets: 2, guardrail: { swappedFrom: "dip", easeStep: 1 } },
    ]);
    expect(writes.applied).toEqual([
      { id: "s", fix: { kind: "easeSpot", exerciseIds: ["dip"], spot, step: 2 } },
      { id: "l", fix: { kind: "lighter" } },
    ]);
  });
});

describe("hasLiveFix", () => {
  it("finds a queued or running fix for the key, not a spent, undone or other one", () => {
    expect(hasLiveFix("k", [act("a", { key: "k" })], NOW)).toBe(true);
    expect(
      hasLiveFix(
        "k",
        [act("a", { key: "k", fix: { kind: "easeIn", step: 1 }, appliedWorkoutId: "w" })],
        NOW
      )
    ).toBe(true);
    expect(hasLiveFix("k", [act("a", { key: "k", appliedWorkoutId: "w" })], NOW)).toBe(false);
    expect(hasLiveFix("k", [act("a", { key: "k", undoneAt: NOW.toISOString() })], NOW)).toBe(false);
    expect(hasLiveFix("k", [act("a", { key: "other" })], NOW)).toBe(false);
    expect(hasLiveFix("k", [act("a", { key: "k", kind: "dismiss", fix: null })], NOW)).toBe(false);
  });
});

describe("routineCounts", () => {
  const json = (extra: Partial<WeGuardrail>) => JSON.stringify(g(extra));
  it("compares with the sets before a fix that still applies", () => {
    expect(routineCounts({ status: "planned", plannedSets: 2, guardrail: json({}) })).toEqual({
      plannedSets: 4,
      guardrailSkip: false,
    });
  });
  it("keeps today's sets without a fix, or after its Undo", () => {
    expect(routineCounts({ status: "planned", plannedSets: 2, guardrail: null })).toEqual({
      plannedSets: 2,
      guardrailSkip: false,
    });
    expect(
      routineCounts({ status: "planned", plannedSets: 4, guardrail: json({ undone: true }) })
    ).toEqual({ plannedSets: 4, guardrailSkip: false });
  });
  it("compares with the sets before a lighter version of the workout", () => {
    const version = { kind: "minimum" as const, plannedSetsBefore: 3 };
    expect(
      routineCounts({
        status: "planned",
        plannedSets: 1,
        guardrail: json({ undone: true, plannedSetsBefore: 3, version }),
      })
    ).toEqual({ plannedSets: 3, guardrailSkip: false });
    // Beside a fix that still applies: the sets before the fix
    expect(
      routineCounts({ status: "planned", plannedSets: 1, guardrail: json({ version }) })
    ).toEqual({ plannedSets: 4, guardrailSkip: false });
  });
  it("marks an exercise a guardrail skipped, but not one the user skipped after its Undo", () => {
    expect(
      routineCounts({ status: "skipped", plannedSets: 4, guardrail: json({ skipped: true }) })
        .guardrailSkip
    ).toBe(true);
    expect(
      routineCounts({
        status: "skipped",
        plannedSets: 4,
        guardrail: json({ skipped: true, undone: true }),
      }).guardrailSkip
    ).toBe(false);
  });
  it("names the routine exercise an easier step was swapped in for", () => {
    const swapped = json({ swappedFrom: "pistol", easeStep: 1 });
    expect(
      routineCounts({ status: "planned", plannedSets: 1, guardrail: swapped }).routineExerciseId
    ).toBe("pistol");
    expect(
      routineCounts({ status: "planned", plannedSets: 1, guardrail: null }).routineExerciseId
    ).toBeUndefined();
  });
});
