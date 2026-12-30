import { describe, expect, it } from "@jest/globals";
import { exerciseWeeks, weeklyVolume, weekTotals } from "../weeklyVolume";
import type { ProgressExercise, ProgressSet } from "../types";

const ex = (id: string, pattern: string): ProgressExercise => ({
  id, name: id, pattern, kind: "reps", perSide: false, loadStyle: "bodyweight",
});
const exercises = new Map([
  ["pull", ex("pull", "vertical_pull")], ["row", ex("row", "horizontal_pull")],
  ["dip", ex("dip", "vertical_push")], ["fl", ex("fl", "straight_arm")],
]);
let n = 0;
// Local noon, so the day doesn't move across a time zone
const set = (exerciseId: string, y: number, m: number, d: number, source: ProgressSet["source"] = "app"): ProgressSet => ({
  setId: `s${++n}`, workoutId: `w${n}`, exerciseId,
  startedAt: new Date(y, m - 1, d, 12).toISOString(), source, segments: [],
});
// Wednesday 10 Dec 2025; its week starts Monday 8 Dec
const NOW = new Date(2025, 11, 10, 18);

describe("weeklyVolume", () => {
  it("counts this week's sets per pattern from Monday", () => {
    const v = weeklyVolume([set("pull", 2025, 12, 8), set("pull", 2025, 12, 7)], exercises, NOW);
    expect(v.rows.find(r => r.pattern === "vertical_pull")?.thisWeek).toBe(1);
  });
  it("averages the 4 full weeks before, zero weeks included", () => {
    // 8 sets in the week of 1 Dec, none in the 3 weeks before: (8+0+0+0)/4 = 2
    const sets = Array.from({ length: 8 }, () => set("pull", 2025, 12, 2));
    expect(weeklyVolume(sets, exercises, NOW).rows[0]).toMatchObject({ pattern: "vertical_pull", thisWeek: 0, avg: 2 });
  });
  it("counts an earlier week paged back to, leaving later sets out", () => {
    const v = weeklyVolume([set("pull", 2025, 12, 2), set("pull", 2025, 12, 9)], exercises, new Date(2025, 11, 3, 12));
    expect(v.rows[0]).toMatchObject({ pattern: "vertical_pull", thisWeek: 1, avg: 0 });
  });
  it("splits the 4 weeks before into each week's sets, oldest first", () => {
    const sets = [set("pull", 2025, 11, 10), set("pull", 2025, 11, 16), set("pull", 2025, 11, 26), set("pull", 2025, 12, 1), set("pull", 2025, 12, 7)];
    expect(weeklyVolume(sets, exercises, NOW).rows[0].weeks).toEqual([2, 0, 1, 2]);
  });
  it("ignores weeks older than the 4", () => {
    expect(weeklyVolume([set("pull", 2025, 11, 3)], exercises, NOW).rows).toEqual([]);
  });
  it("leaves straight_arm out of push/pull and log results out of everything", () => {
    const v = weeklyVolume(
      [set("dip", 2025, 12, 9), set("pull", 2025, 12, 9), set("row", 2025, 12, 9),
       set("fl", 2025, 12, 9), set("pull", 2025, 12, 9, "log")],
      exercises, NOW
    );
    expect(v.push).toBe(1);
    expect(v.pull).toBe(2);
    expect(v.rows.find(r => r.pattern === "vertical_pull")?.thisWeek).toBe(1);
  });
  it("counts push and pull for the week shown, so paging back moves them", () => {
    const sets = [set("dip", 2025, 11, 26), set("pull", 2025, 12, 9)];
    expect(weeklyVolume(sets, exercises, new Date(2025, 10, 26, 12), [])).toMatchObject({ push: 1, pull: 0 });
    expect(weeklyVolume(sets, exercises, NOW, [])).toMatchObject({ push: 0, pull: 1 });
  });
  it("counts an accessory set as half, this week and in the weeks before", () => {
    const acc = (d: number) => ({ ...set("pull", 2025, 12, d), section: "accessory" as const });
    const v = weeklyVolume(
      [set("pull", 2025, 12, 9), acc(9), acc(9), acc(9), { ...set("pull", 2025, 12, 9), section: "main" as const }, acc(2)],
      exercises,
      NOW
    );
    expect(v.rows[0]).toMatchObject({ thisWeek: 3.5, weeks: [0, 0, 0, 0.5] });
    expect(v.pull).toBe(3.5);
  });
  it("lists patterns in PATTERNS order", () => {
    const v = weeklyVolume([set("dip", 2025, 12, 9), set("pull", 2025, 12, 9)], exercises, NOW);
    expect(v.rows.map(r => r.pattern)).toEqual(["vertical_pull", "vertical_push"]);
  });
});

describe("exerciseWeeks", () => {
  it("counts one exercise's working sets per Monday week, without log results", () => {
    const weeks = exerciseWeeks([set("pull", 2025, 12, 8), set("pull", 2025, 12, 10), set("pull", 2025, 12, 9, "log")]);
    expect(weeks).toEqual([{ weekStart: new Date(2025, 11, 8).toISOString(), count: 2 }]);
  });

  it("fills the weeks between with 0, so the line drops instead of skipping them", () => {
    const weeks = exerciseWeeks([set("pull", 2025, 11, 17), set("pull", 2025, 12, 10)]);
    expect(weeks).toEqual([
      { weekStart: new Date(2025, 10, 17).toISOString(), count: 1 },
      { weekStart: new Date(2025, 10, 24).toISOString(), count: 0 },
      { weekStart: new Date(2025, 11, 1).toISOString(), count: 0 },
      { weekStart: new Date(2025, 11, 8).toISOString(), count: 1 },
    ]);
  });
});

describe("weeklyVolume timer credits", () => {
  it("counts a timer run as its credit under its pattern, and it moves the average", () => {
    const credit = (y: number, m: number, d: number) => ({
      startedAt: new Date(y, m - 1, d, 12).toISOString(), pattern: "mobility" as const, weight: 0.5,
    });
    const v = weeklyVolume([], exercises, NOW, [credit(2025, 12, 9), credit(2025, 11, 26)]);
    const row = v.rows.find(r => r.pattern === "mobility");
    expect(row?.thisWeek).toBe(0.5);
    expect(row?.avg).toBe(0.125);
  });
});

describe("weekTotals", () => {
  const row = (pattern: string, thisWeek: number) => ({
    pattern,
    thisWeek,
    avg: 0,
    weeks: [0, 0, 0, 0],
  });
  it("counts planned sets the way the rows do, so the header and push / pull add up to the rows", () => {
    const rows = [
      row("vertical_pull", 2),
      row("horizontal_pull", 6),
      row("vertical_push", 9),
      row("straight_arm", 7.5),
    ];
    const planned = new Map([
      ["vertical_pull", 4],
      ["horizontal_pull", 3],
      ["mobility", 1],
    ]);
    const t = weekTotals(rows, planned);
    expect(t).toEqual({ done: 24.5, planned: 8, push: 9, pull: 15 });
    // The rows as the card shows them, each done + planned, sum to done + planned
    expect(t.done + t.planned).toBe(24.5 + 8);
  });
  it("is the done sets alone with nothing planned", () => {
    expect(weekTotals([row("vertical_pull", 2), row("vertical_push", 3)], new Map())).toEqual({
      done: 5,
      planned: 0,
      push: 3,
      pull: 2,
    });
  });
});
