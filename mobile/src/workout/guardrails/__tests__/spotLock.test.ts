import { describe, expect, it } from "@jest/globals";
import { drillDone, planSpotDrills, spotLocks, warmupSkipPlan, type LockRow } from "../spotLock";
import type { GuardrailAction, WeGuardrail } from "../types";

const g = (extra: Partial<WeGuardrail> = {}): WeGuardrail => ({
  actionIds: ["s"],
  plannedSetsBefore: 3,
  loadPct: null,
  noBump: true,
  added: false,
  skipped: false,
  undone: false,
  ...extra,
});

const traps = { kind: "muscle" as const, part: "traps", side: null };

const ease: GuardrailAction = {
  id: "s",
  key: "pain:traps",
  kind: "fix",
  fix: { kind: "easeSpot", exerciseIds: ["shrug"], spot: traps, step: 2 },
  level: 1,
  createdAt: "2026-12-01T10:00:00.000Z",
  until: null,
  appliedWorkoutId: "w",
  undoneAt: null,
};

const row = (id: string, extra: Partial<LockRow> = {}): LockRow => ({
  id,
  status: "planned",
  plannedSets: 1,
  sets: [],
  guardrail: null,
  ...extra,
});

const drill = (id: string, extra: Partial<LockRow> = {}) =>
  row(id, { status: "added", guardrail: g({ drill: true, added: true, addedBy: "s" }), ...extra });
const eased = (id: string, extra: Partial<WeGuardrail> = {}) =>
  row(id, { plannedSets: 3, guardrail: g({ easeStep: 1, ...extra }) });

describe("planSpotDrills", () => {
  const warm = (id: string, exerciseId: string, extra: Partial<WeGuardrail> | null = null) => ({
    id,
    exerciseId,
    section: "warmup",
    plannedSets: 1,
    guardrail: extra ? g(extra) : null,
  });

  it("adds every drill when none is in the warm-up", () => {
    expect(planSpotDrills([warm("w0", "jog")], ["a", "b"], "s")).toEqual({
      marks: [],
      inserts: ["a", "b"],
    });
  });

  it("marks a drill the user added already as required instead of adding it twice", () => {
    const plan = planSpotDrills([warm("w0", "a")], ["a", "b"], "s");
    expect(plan.inserts).toEqual(["b"]);
    expect(plan.marks).toEqual([
      {
        weId: "w0",
        guardrail: {
          actionIds: ["s"],
          plannedSetsBefore: 1,
          loadPct: null,
          noBump: false,
          added: false,
          skipped: false,
          undone: false,
          drill: true,
        },
      },
    ]);
  });

  it("leaves a drill already required by the action as it is", () => {
    const plan = planSpotDrills([warm("w0", "a", { drill: true })], ["a"], "s");
    expect(plan).toEqual({ marks: [], inserts: [] });
  });

  it("never adds a drill that is already in another section, nor requires it there", () => {
    const main = { ...warm("m0", "a"), section: "main" };
    expect(planSpotDrills([main], ["a", "b"], "s")).toEqual({ marks: [], inserts: ["b"] });
  });
});

describe("drillDone", () => {
  it("is done once its planned sets are confirmed; skipped sets don't count", () => {
    expect(drillDone(drill("d"))).toBe(false);
    expect(drillDone(drill("d", { sets: [{ skipped: true }] }))).toBe(false);
    expect(drillDone(drill("d", { sets: [{ skipped: false }] }))).toBe(true);
    expect(drillDone(drill("d", { plannedSets: 2, sets: [{ skipped: false }] }))).toBe(false);
  });
});

describe("spotLocks", () => {
  it("locks the eased exercises while a drill isn't done, with the spot", () => {
    const rows = [drill("d1", { sets: [{ skipped: false }] }), drill("d2"), eased("e1")];
    expect([...spotLocks(rows, [ease])]).toEqual([
      ["e1", { actionId: "s", spot: "traps", drills: ["d2"] }],
    ]);
  });

  it("unlocks once every drill is done", () => {
    const rows = [drill("d1", { sets: [{ skipped: false }] }), eased("e1")];
    expect(spotLocks(rows, [ease]).size).toBe(0);
  });

  it("leaves exercises the fix didn't ease open", () => {
    const rows = [drill("d1"), row("other", { guardrail: g({ loadPct: 0.6 }) }), row("plain")];
    expect(spotLocks(rows, [ease]).size).toBe(0);
  });

  it("opens an undone or skipped exercise, and one whose warm-up was skipped", () => {
    const rows = [
      drill("d1"),
      eased("e1", { undone: true }),
      { ...eased("e2"), status: "skipped" },
      eased("e3", { drillsSkipped: true }),
    ];
    expect(spotLocks(rows, [ease]).size).toBe(0);
  });

  it("locks nothing without a required drill, or once Undo took the drills back", () => {
    expect(spotLocks([eased("e1")], [ease]).size).toBe(0);
    const undone = drill("d1", { guardrail: g({ drill: true, undone: true }) });
    expect(spotLocks([undone, eased("e1")], [ease]).size).toBe(0);
  });

  it("locks nothing for an undone action or one that isn't an ease back in", () => {
    const rows = [drill("d1"), eased("e1")];
    expect(spotLocks(rows, [{ ...ease, undoneAt: "2026-12-02" }]).size).toBe(0);
    expect(spotLocks(rows, [{ ...ease, fix: { kind: "lighter" } }]).size).toBe(0);
    expect(spotLocks(rows, []).size).toBe(0);
  });
});

describe("warmupSkipPlan", () => {
  it("skips the drills left, the rest sets of a started one, and opens every eased exercise", () => {
    const rows = [
      drill("done", { sets: [{ skipped: false }] }),
      drill("none"),
      drill("half", { plannedSets: 2, sets: [{ skipped: false }] }),
      eased("e1"),
      eased("e2"),
      eased("e3", { undone: true }),
    ];
    const plan = warmupSkipPlan(rows, "s");
    expect(plan.skipExercises).toEqual([
      {
        weId: "none",
        guardrail: { ...rows[1].guardrail, skipped: true, statusBefore: "added" },
      },
    ]);
    expect(plan.skipSets).toEqual([{ weId: "half", count: 1 }]);
    expect(plan.open.map(o => [o.weId, o.guardrail.drillsSkipped])).toEqual([
      ["e1", true],
      ["e2", true],
    ]);
  });

  it("skips a drill whole when only skipped sets of it are in", () => {
    const rows = [drill("d", { plannedSets: 2, sets: [{ skipped: true }] }), eased("e1")];
    const plan = warmupSkipPlan(rows, "s");
    expect(plan.skipExercises.map(s => s.weId)).toEqual(["d"]);
    expect(plan.skipSets).toEqual([]);
  });

  it("leaves a drill the user skipped as it is", () => {
    const rows = [drill("d", { status: "skipped" }), eased("e1")];
    const plan = warmupSkipPlan(rows, "s");
    expect(plan.skipExercises).toEqual([]);
    expect(plan.open.map(o => o.weId)).toEqual(["e1"]);
  });
});
