process.env.TZ = "Europe/Tallinn";

import { describe, expect, it } from "@jest/globals";
import type { GoalSpec } from "../../achievements/types";
import type { ProgressSet } from "../progress/types";
import { amountText, comingPill, gainPills, goalRows, type GoalInput } from "../goalProgress";

const local = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h);
// 2026-12-28 is a Monday
const now = local(2026, 12, 30);

let n = 1;
const set = (exerciseId: string, at: Date, seg: Partial<ProgressSet["segments"][number]>): ProgressSet => ({
  setId: `s${n}`,
  workoutId: `w${n++}`,
  exerciseId,
  startedAt: at.toISOString(),
  completedAt: at.toISOString(),
  source: "app",
  segments: [{ kind: "full", side: "both", reps: null, seconds: null, loadKg: null, bands: [], ...seg }],
});
const loadGoal: GoalSpec = { metric: "load", value: 20, minReps: 5, time: false, external: false };
const goal = (spec: GoalSpec, createdAt = local(2026, 9, 1)): GoalInput => ({
  kind: "goal",
  id: "g1",
  exerciseId: "pu",
  spec,
  createdAt: createdAt.toISOString(),
});
const names = new Map([["pu", { name: "Weighted pull-up", external: false }]]);
const bands = new Map();

describe("amountText", () => {
  it("words each metric the way the badge does", () => {
    expect(amountText(loadGoal, 15)).toBe("+15 kg × 5");
    expect(amountText({ ...loadGoal, external: true, minReps: 1 }, 60)).toBe("60 kg");
    expect(amountText({ metric: "reps", value: 12, minReps: null, time: false, external: false }, 8)).toBe("8 reps");
    expect(amountText({ metric: "hold", value: 30, minReps: null, time: true, external: false }, 20)).toBe("20 s");
    expect(amountText({ metric: "no_band", value: 0, minReps: 12, time: false, external: false }, 8)).toBe("8 reps, no band");
    expect(amountText({ metric: "no_band", value: 0, minReps: 30, time: true, external: false }, 20)).toBe("20 s, no band");
  });
});

describe("goalRows", () => {
  it("takes now from the last 28 days and shows an older, higher best ever with its date", () => {
    const sets = [
      set("pu", local(2026, 10, 5), { reps: 5, loadKg: 15 }),
      set("pu", local(2026, 12, 14), { reps: 5, loadKg: 10 }),
    ];
    const [row] = goalRows([goal(loadGoal)], names, sets, bands, now);
    expect(row.now).toBe("+10 kg × 5");
    expect(row.target).toBe("+20 kg × 5");
    expect(row.best).toEqual({ text: "+15 kg × 5", value: 15, date: "5 Oct 2026" });
    expect(row.fraction).toBeCloseTo(0.5);
  });

  it("hides best ever once now has reached it", () => {
    const sets = [
      set("pu", local(2026, 10, 5), { reps: 5, loadKg: 15 }),
      set("pu", local(2026, 12, 20), { reps: 5, loadKg: 15 }),
    ];
    expect(goalRows([goal(loadGoal)], names, sets, bands, now)[0].best).toBeNull();
  });

  it("says none when nothing was logged in 28 days, and keeps best ever", () => {
    const sets = [set("pu", local(2026, 10, 5), { reps: 5, loadKg: 15 })];
    const [row] = goalRows([goal(loadGoal)], names, sets, bands, now);
    expect(row.now).toBeNull();
    expect(row.fraction).toBe(0);
    expect(row.best?.text).toBe("+15 kg × 5");
  });

  it("marks the four Monday weeks ending with this one", () => {
    const sets = [
      set("pu", local(2026, 12, 7), { reps: 5, loadKg: 10 }), // 3 weeks back
      set("pu", local(2026, 12, 27), { reps: 5, loadKg: 10 }), // Sunday, last week
      set("pu", local(2026, 12, 28), { reps: 5, loadKg: 10 }), // Monday, this week
    ];
    expect(goalRows([goal(loadGoal)], names, sets, bands, now)[0].weeks).toEqual([true, false, true, true]);
  });

  it("shows a goal reached in the last 7 days, and drops one reached earlier", () => {
    const recent = [set("pu", local(2026, 12, 27), { reps: 5, loadKg: 20 })];
    const [row] = goalRows([goal(loadGoal)], names, recent, bands, now);
    expect(row.reachedAt).toBe("27 Dec 2026");
    const old = [set("pu", local(2026, 12, 20), { reps: 5, loadKg: 20 })];
    expect(goalRows([goal(loadGoal)], names, old, bands, now)).toEqual([]);
  });

  it("only counts sets after the goal was made toward reaching it", () => {
    const sets = [set("pu", local(2026, 12, 27), { reps: 5, loadKg: 20 })];
    const [row] = goalRows([goal(loadGoal, local(2026, 12, 29))], names, sets, bands, now);
    expect(row.reachedAt).toBeNull();
  });

  it("reads a plan's now from its step and its target from targetKg", () => {
    const plan: GoalInput = {
      kind: "plan",
      id: "p1",
      exerciseId: "pu",
      loadKg: 10,
      targetKg: 25,
      archivedAt: null,
      events: [],
    };
    const sets = [{ ...set("pu", local(2026, 11, 2), { reps: 5, loadKg: 12.5 }), bodyweightKg: 75 }];
    const [row] = goalRows([plan], names, sets, bands, now);
    expect([row.now, row.target, row.best?.text]).toEqual(["+10 kg", "+25 kg", "+12.5 kg × 5"]);
    expect(row.fraction).toBeCloseTo(0.4);
  });

  it("takes a plan's best ever by estimated max, as the Plan sheet does", () => {
    const plan: GoalInput = {
      kind: "plan", id: "p1", exerciseId: "pu", loadKg: 10, targetKg: 25, archivedAt: null, events: [],
    };
    const sets = [
      { ...set("pu", local(2025, 8, 20), { reps: 1, loadKg: 30 }), bodyweightKg: 75 },
      { ...set("pu", local(2025, 9, 10), { reps: 6, loadKg: 25 }), bodyweightKg: 75 },
    ];
    const [row] = goalRows([plan], names, sets, bands, now);
    expect(row.best).toEqual({ text: "+25 kg × 6", value: 25, date: "10 Sep 2025" });
  });

  it("keeps a reached plan for 7 days and leaves out a stopped one", () => {
    const base = { kind: "plan" as const, exerciseId: "pu", loadKg: 25, targetKg: 25 };
    const reached: GoalInput = {
      ...base,
      id: "p1",
      archivedAt: local(2026, 12, 29).toISOString(),
      events: [{ id: "e1", date: "2026-12-29", kind: "reached", loadKg: 25 }],
    };
    const stopped: GoalInput = {
      ...base,
      id: "p2",
      loadKg: 15,
      archivedAt: local(2026, 12, 29).toISOString(),
      events: [{ id: "e2", date: "2026-12-29", kind: "stopped", loadKg: null }],
    };
    const rows = goalRows([reached, stopped], names, [], bands, now);
    expect(rows.map(r => [r.key, r.reachedAt])).toEqual([["plan-p1", "29 Dec 2026"]]);
  });

  it("puts reached first, then the closest to done, then by name", () => {
    const names2 = new Map([
      ["a", { name: "B lift", external: true }],
      ["b", { name: "A lift", external: true }],
      ["c", { name: "C lift", external: true }],
    ]);
    const spec: GoalSpec = { metric: "load", value: 100, minReps: 1, time: false, external: true };
    const g = (id: string, exerciseId: string): GoalInput => ({
      kind: "goal", id, exerciseId, spec, createdAt: local(2026, 9, 1).toISOString(),
    });
    const sets = [
      set("a", local(2026, 12, 20), { reps: 1, loadKg: 50 }),
      set("b", local(2026, 12, 20), { reps: 1, loadKg: 50 }),
      set("c", local(2026, 12, 29), { reps: 1, loadKg: 100 }),
    ];
    expect(goalRows([g("1", "a"), g("2", "b"), g("3", "c")], names2, sets, bands, now).map(r => r.name)).toEqual([
      "C lift",
      "A lift",
      "B lift",
    ]);
  });
});

describe("comingPill", () => {
  const rows = (fractions: number[]) =>
    goalRows(
      fractions.map((f, i) => ({
        kind: "plan" as const, id: `p${i}`, exerciseId: `e${i}`, loadKg: f * 10, targetKg: 10, archivedAt: null, events: [],
      })),
      new Map(fractions.map((_, i) => [`e${i}`, { name: `Lift ${i}`, external: true }])),
      [],
      bands,
      now
    );

  it("names the goal closest to done among the routine's exercises, and counts the rest", () => {
    const pill = comingPill(rows([0.2, 0.8, 0.5]), new Set(["e0", "e1", "e2"]));
    expect(pill).toEqual({ kind: "next", name: "Lift 1", value: "8 → 10 kg", more: 2 });
  });
  it("is null when the routine has no goal's exercise", () => {
    expect(comingPill(rows([0.2]), new Set(["other"]))).toBeNull();
  });
});

describe("gainPills", () => {
  const w = (id: string, at: Date) => ({ id, startedAt: at.toISOString(), finishedAt: at.toISOString() });

  it("marks a workout that beat the 28 day best before it", () => {
    const sets = [
      { ...set("pu", local(2026, 12, 14), { reps: 5, loadKg: 10 }), workoutId: "a" },
      { ...set("pu", local(2026, 12, 28), { reps: 5, loadKg: 12.5 }), workoutId: "b" },
    ];
    const pills = gainPills([goal(loadGoal)], names, sets, [w("a", local(2026, 12, 14)), w("b", local(2026, 12, 28))], bands);
    expect(pills.get("b")).toEqual({ kind: "gain", name: "Weighted pull-up", value: "+12.5 kg × 5", more: 0 });
    expect(pills.has("a")).toBe(true); // the first set ever is a gain too
    expect(pills.get("a")?.value).toBe("first +10 kg × 5");
  });

  it("gives no pill to a workout that only matched the best", () => {
    const sets = [
      { ...set("pu", local(2026, 12, 14), { reps: 5, loadKg: 10 }), workoutId: "a" },
      { ...set("pu", local(2026, 12, 28), { reps: 5, loadKg: 10 }), workoutId: "b" },
    ];
    const pills = gainPills([goal(loadGoal)], names, sets, [w("a", local(2026, 12, 14)), w("b", local(2026, 12, 28))], bands);
    expect(pills.has("b")).toBe(false);
  });

  it("skips workouts before the goal was made", () => {
    const sets = [{ ...set("pu", local(2026, 12, 14), { reps: 5, loadKg: 10 }), workoutId: "a" }];
    const pills = gainPills([goal(loadGoal, local(2026, 12, 20))], names, sets, [w("a", local(2026, 12, 14))], bands);
    expect(pills.size).toBe(0);
  });

  it("counts a workout's sets after a goal made mid-workout", () => {
    const sets = [
      { ...set("pu", local(2026, 12, 28, 9), { reps: 5, loadKg: 10 }), workoutId: "a" },
      { ...set("pu", local(2026, 12, 28, 11), { reps: 5, loadKg: 12.5 }), workoutId: "a" },
    ];
    const pills = gainPills([goal(loadGoal, local(2026, 12, 28, 10))], names, sets, [w("a", local(2026, 12, 28, 9))], bands);
    expect(pills.get("a")?.value).toBe("first +12.5 kg × 5");
  });

  it("puts a plan's step on that day's workout with the exercise, else the last finished", () => {
    const plan: GoalInput = {
      kind: "plan", id: "p1", exerciseId: "pu", loadKg: 12.5, targetKg: 25, archivedAt: null,
      events: [{ id: "e1", date: "2026-12-28", kind: "stepped", loadKg: 12.5 }],
    };
    const day = local(2026, 12, 28, 9);
    const later = local(2026, 12, 28, 18);
    const withEx = [{ ...set("pu", day, { reps: 5, loadKg: 12.5 }), workoutId: "a" }];
    const both = [w("a", day), w("b", later)];
    expect(gainPills([plan], names, withEx, both, bands).get("a")).toEqual({
      kind: "gain", name: "Weighted pull-up", value: "+12.5 kg", more: 0,
    });
    expect(gainPills([plan], names, [], both, bands).has("b")).toBe(true);
  });

  it("names the biggest gain when one workout moved two goals", () => {
    const names2 = new Map([
      ["x", { name: "X", external: true }],
      ["y", { name: "Y", external: true }],
    ]);
    const spec: GoalSpec = { metric: "load", value: 100, minReps: 1, time: false, external: true };
    const g = (id: string, exerciseId: string): GoalInput => ({
      kind: "goal", id, exerciseId, spec, createdAt: local(2026, 9, 1).toISOString(),
    });
    const sets = [
      { ...set("x", local(2026, 12, 14), { reps: 1, loadKg: 50 }), workoutId: "a" },
      { ...set("y", local(2026, 12, 14), { reps: 1, loadKg: 50 }), workoutId: "a" },
      { ...set("x", local(2026, 12, 28), { reps: 1, loadKg: 55 }), workoutId: "b" },
      { ...set("y", local(2026, 12, 28), { reps: 1, loadKg: 60 }), workoutId: "b" },
    ];
    const pills = gainPills([g("1", "x"), g("2", "y")], names2, sets, [w("a", local(2026, 12, 14)), w("b", local(2026, 12, 28))], bands);
    expect(pills.get("b")).toEqual({ kind: "gain", name: "Y", value: "60 kg", more: 1 });
  });

  it("counts a step that reached the target once, not as stepped and reached", () => {
    const plan: GoalInput = {
      kind: "plan", id: "p1", exerciseId: "pu", loadKg: 25, targetKg: 25, archivedAt: null,
      events: [
        { id: "e0", date: "2026-12-01", kind: "started", loadKg: 22.5 },
        { id: "e1", date: "2026-12-28", kind: "stepped", loadKg: 25 },
        { id: "e2", date: "2026-12-28", kind: "reached", loadKg: 25 },
      ],
    };
    const day = local(2026, 12, 28, 9);
    const sets = [{ ...set("pu", day, { reps: 5, loadKg: 25 }), workoutId: "a" }];
    expect(gainPills([plan], names, sets, [w("a", day)], bands).get("a")).toEqual({
      kind: "gain", name: "Weighted pull-up", value: "+25 kg", more: 0,
    });
  });
});
