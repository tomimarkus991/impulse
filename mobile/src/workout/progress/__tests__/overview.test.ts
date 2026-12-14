import { describe, expect, it } from "@jest/globals";
import { format } from "date-fns";
import { groupYears, heatmap, historyDays, illnessByYear, weekCounts, weeksSince, weekStreaks, yearLayout, yearSummaries } from "../overview";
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

describe("heatmap illness", () => {
  const now = new Date("2026-12-09T10:00:00");
  it("marks sick and injured days, a long injury to its end, injured over sick", () => {
    const weeks = heatmap([], [], now, 2, [
      { startedAt: "2026-11-30T06:00:00.000Z", status: "injured", finishedAt: "2026-12-02T20:59:59.000Z" },
      { startedAt: "2026-12-01T08:00:00.000Z", status: "sick" },
      { startedAt: "2026-12-06T08:00:00.000Z", status: "sick" },
    ]);
    // 30 Nov to 6 Dec: three days injured (the sick 1 Dec stays injured), then sick on Sunday
    expect(weeks[0].map(d => d.ill)).toEqual([2, 2, 2, 0, 0, 0, 1]);
    expect(weeks[1].every(d => d.ill === 0)).toBe(true);
  });
});

describe("weeksSince", () => {
  const now = new Date("2026-12-09T10:00:00");
  it("covers every week back to the first workout, at least the minimum", () => {
    expect(weeksSince("2025-12-08T08:00:00.000Z", now)).toBe(53);
    expect(weeksSince("2026-11-30T08:00:00.000Z", now)).toBe(26);
    expect(weeksSince(null, now)).toBe(26);
  });
});

describe("weekCounts", () => {
  it("is workouts per week, oldest first, this week last", () => {
    const now = new Date("2026-12-09T10:00:00");
    expect(weekCounts(["2026-11-24", "2026-11-26", "2026-12-08"].map(at), now, 3)).toEqual([2, 0, 1]);
  });
});

describe("weekStreaks", () => {
  const now = new Date("2026-12-09T10:00:00");
  it("counts weeks in a row with 2+ workouts, from last week while this one isn't full yet", () => {
    const starts = ["2026-11-16", "2026-11-18", "2026-11-23", "2026-11-25", "2026-11-30", "2026-12-02", "2026-12-08"].map(at);
    expect(weekStreaks(starts, now)).toMatchObject({ current: 3, longest: 3 });
  });
  it("finds the longest streak in the past and breaks on a thin week", () => {
    const starts = ["2026-01-05", "2026-01-06", "2026-01-12", "2026-01-13", "2026-01-19", "2026-02-02", "2026-02-03"].map(at);
    expect(weekStreaks(starts, now)).toMatchObject({ current: 0, longest: 2 });
  });
});

describe("weekStreaks longest run", () => {
  it("gives the longest run's first and last weeks, the latest when two tie", () => {
    const now = new Date("2026-12-09T10:00:00");
    const starts = ["2026-01-05", "2026-01-06", "2026-01-12", "2026-01-13", "2026-02-02", "2026-02-03", "2026-02-09", "2026-02-10"].map(at);
    const s = weekStreaks(starts, now);
    expect([s.longest, format(s.longestFrom!, "yyyy-MM-dd"), format(s.longestTo!, "yyyy-MM-dd")]).toEqual([2, "2026-02-02", "2026-02-09"]);
  });
});

describe("weekStreaks with illness", () => {
  const now = new Date("2026-12-09T10:00:00");
  const starts = ["2026-11-09", "2026-11-11", "2026-11-30", "2026-12-02"].map(at);
  it("pauses over a sick or injured week instead of breaking, without counting it", () => {
    const hurt = [{ startedAt: "2026-11-16T06:00:00.000Z", status: "injured" as const, finishedAt: "2026-11-26T20:59:59.000Z" }];
    const s = weekStreaks(starts, now, 2, hurt);
    expect([s.current, s.longest, format(s.longestFrom!, "yyyy-MM-dd")]).toEqual([2, 2, "2026-11-09"]);
  });
  it("breaks on an empty week with nothing logged", () => {
    expect(weekStreaks(starts, now, 2, []).current).toBe(1);
  });
});

describe("weekStreaks with a trip", () => {
  const now = new Date("2026-12-09T10:00:00");
  const starts = ["2026-11-09", "2026-11-11", "2026-11-30", "2026-12-02"].map(at);
  it("pauses over the weeks a trip touches, without counting them", () => {
    // Away Sat 21 – Mon 23 Nov: the weeks of 16 and 23 Nov have no workouts
    const away = new Set(["2026-11-21", "2026-11-22", "2026-11-23"]);
    const s = weekStreaks(starts, now, 2, [], away);
    expect([s.current, s.longest, format(s.longestFrom!, "yyyy-MM-dd")]).toEqual([2, 2, "2026-11-09"]);
  });
  it("still breaks on an empty week the trip doesn't reach", () => {
    expect(weekStreaks(starts, now, 2, [], new Set(["2026-11-21"])).current).toBe(1);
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

describe("year rows", () => {
  const now = new Date("2026-02-04T10:00:00");
  const starts = ["2025-12-30", "2026-01-05", "2026-01-06", "2026-02-02"].map(at);
  const days = historyDays([ps("2026-01-05"), ps("2026-01-05"), ps("2026-01-06")], starts, now, [
    { startedAt: "2026-01-20T08:00:00.000Z", status: "sick" },
    { startedAt: "2026-01-22T08:00:00.000Z", status: "injured" },
    { startedAt: "2026-01-23T08:00:00.000Z", status: "injured" },
  ]);
  it("runs from the first workout to today", () => {
    expect([format(days[0].date, "yyyy-MM-dd"), format(days[days.length - 1].date, "yyyy-MM-dd")]).toEqual(["2025-12-30", "2026-02-04"]);
  });
  it("sums each year and month, newest first", () => {
    const [y26, y25] = yearSummaries(days);
    expect([y26.year, y26.days, y26.sets, y26.off]).toEqual([2026, 3, 3, 3]);
    expect(y26.months.slice(0, 3)).toEqual([
      { train: 2, sick: 1, injured: 2, has: true },
      { train: 1, sick: 0, injured: 0, has: true },
      { train: 0, sick: 0, injured: 0, has: false },
    ]);
    expect([y25.year, y25.days, y25.months[11].train, y25.months[0].has]).toEqual([2025, 1, 1, false]);
  });
  it("lays a year out in week columns with a gap before each month", () => {
    const { columns, labels } = yearLayout(days, 2026, 10, 4);
    // 29 Dec - 4 Jan: only Jan 1-4 in 2026
    expect(columns[0].cells.map(c => c && c.date.getDate())).toEqual([null, null, null, 1, 2, 3, 4]);
    expect(labels).toEqual([{ x: 0, text: "Jan" }, { x: 54, text: "Feb" }]);
    // The week of 26 Jan splits: 26-31 Jan stay under January, Sunday 1 Feb moves past the gap
    expect(columns.map(c => c.x)).toEqual([0, 10, 20, 30, 40, 54, 64]);
    expect(columns[4].cells.map(c => c && c.date.getDate())).toEqual([26, 27, 28, 29, 30, 31, null]);
    expect(columns[5].cells.map(c => c && c.date.getDate())).toEqual([null, null, null, null, null, null, 1]);
    expect(columns[5].monday).toEqual(columns[4].monday);
  });
});

describe("groupYears", () => {
  const y = (year: number) => ({ year, days: 100, sets: 0, off: 0, months: [] });
  it("keeps the two latest years apart and folds every older one together", () => {
    const groups = groupYears([y(2026), y(2025), y(2024), y(2023), y(2021)]);
    expect(groups.map(g => (g.kind === "year" ? g.summary.year : g.years.map(x => x.year)))).toEqual([2026, 2025, [2024, 2023, 2021]]);
  });
  it("has nothing to fold with two years or fewer", () => {
    expect(groupYears([y(2026), y(2025)]).every(g => g.kind === "year")).toBe(true);
  });
});
