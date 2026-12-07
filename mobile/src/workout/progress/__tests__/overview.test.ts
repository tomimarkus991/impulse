import { describe, expect, it } from "@jest/globals";
import { heatmap, illnessByYear, weekStreaks } from "../overview";
import type { ProgressSet } from "../types";

const at = (day: string) => `${day}T08:00:00.000Z`;
const ps = (day: string, source: ProgressSet["source"] = "app"): ProgressSet => ({
  setId: Math.random().toString(), workoutId: day, exerciseId: "x", startedAt: at(day), source, segments: [],
});

describe("heatmap", () => {
  const now = new Date("2026-12-09T10:00:00"); // a Wednesday
  it("is weeks of Monday-to-Sunday days ending this week, with each day's sets", () => {
    const weeks = heatmap([ps("2026-12-07"), ps("2026-12-07"), ps("2026-12-08", "log")], [at("2026-12-05")], now, 2);
    expect(weeks).toHaveLength(2);
    expect(weeks[0][0].date.getDay()).toBe(1);
    const mon = weeks[1][0];
    expect([mon.sets, mon.workout]).toEqual([2, true]);
    // A log result isn't a workout
    expect(weeks[1][1].workout).toBe(false);
    // A timer or calendar day: a workout without sets
    expect([weeks[0][5].sets, weeks[0][5].workout]).toEqual([0, true]);
    expect(weeks[1][3].future).toBe(true);
  });
});

describe("weekStreaks", () => {
  const now = new Date("2026-12-09T10:00:00");
  it("counts weeks in a row with 2+ workouts, from last week while this one isn't full yet", () => {
    const starts = ["2026-11-16", "2026-11-18", "2026-11-23", "2026-11-25", "2026-11-30", "2026-12-02", "2026-12-08"].map(at);
    expect(weekStreaks(starts, now)).toEqual({ current: 3, longest: 3 });
  });
  it("finds the longest streak in the past and breaks on a thin week", () => {
    const starts = ["2026-01-05", "2026-01-06", "2026-01-12", "2026-01-13", "2026-01-19", "2026-02-02", "2026-02-03"].map(at);
    expect(weekStreaks(starts, now)).toEqual({ current: 0, longest: 2 });
  });
});

describe("illnessByYear", () => {
  it("adds up days per year, a long injury's whole span in the year it began", () => {
    expect(
      illnessByYear([
        { startedAt: at("2025-09-12"), status: "injured", finishedAt: "2025-10-17T20:59:59.000Z" },
        { startedAt: at("2025-03-01"), status: "sick" },
        { startedAt: at("2026-02-01"), status: "sick" },
      ])
    ).toEqual([{ year: 2026, sick: 1, injured: 0 }, { year: 2025, sick: 1, injured: 36 }]);
  });
});
