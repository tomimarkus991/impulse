process.env.TZ = "Europe/Tallinn";

import { describe, expect, it } from "@jest/globals";
import type { GoalSpec } from "../../achievements/types";
import type { ProgressSet } from "../progress/types";
import { amountText, goalRows, type GoalInput } from "../goalProgress";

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
    const sets = [set("pu", local(2026, 11, 2), { reps: 5, loadKg: 12.5 })];
    const [row] = goalRows([plan], names, sets, bands, now);
    expect([row.now, row.target, row.best?.text]).toEqual(["+10 kg", "+25 kg", "+12.5 kg"]);
    expect(row.fraction).toBeCloseTo(0.4);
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
