import { describe, expect, it } from "@jest/globals";
import {
  bodySpots,
  causeCounts,
  chartStart,
  spotLogs,
  spotPoints,
  type BodyRow,
} from "../bodySpots";

const now = new Date(2026, 11, 9, 12);
const ELBOW = "joint:elbow:left";
const NECK = "joint:trapezius_neck:none";

const row = (extra: Partial<BodyRow> = {}): BodyRow => ({
  date: "2026-12-09",
  kind: "joint",
  part: "elbow",
  side: "left",
  score: 3,
  reason: null,
  setId: null,
  workoutExerciseId: null,
  logId: null,
  logStatus: null,
  logLasted: null,
  logGoneOn: null,
  cause: null,
  workoutId: null,
  workoutTitle: null,
  ...extra,
});
const neck = (extra: Partial<BodyRow> = {}) =>
  row({ part: "trapezius_neck", side: null, ...extra });
const set = (extra: Partial<BodyRow> = {}) =>
  row({ setId: "s1", workoutId: "w1", workoutTitle: "Pull", ...extra });
const log = (extra: Partial<BodyRow> = {}) =>
  row({ reason: "pain", logId: "l1", logStatus: "gone", ...extra });

describe("bodySpots", () => {
  it("keeps the last 8 weeks only", () => {
    expect(bodySpots([set({ date: "2026-10-14" }), set({ date: "2026-10-13" })], now)).toEqual([
      { key: ELBOW, label: "Left elbow", ongoing: false, last: "2026-10-14" },
    ]);
    expect(bodySpots([set({ date: "2026-10-13" })], now)).toEqual([]);
  });

  it("keeps a spot whose log is still ongoing, however old", () => {
    expect(bodySpots([log({ date: "2026-09-01", logStatus: "ongoing" })], now)).toEqual([
      { key: ELBOW, label: "Left elbow", ongoing: true, last: "2026-09-01" },
    ]);
    expect(bodySpots([log({ date: "2026-09-01" })], now)).toEqual([]);
  });

  it("leaves out protect, and off without a log, but keeps a feels-off log", () => {
    expect(bodySpots([row({ reason: "protect", workoutExerciseId: "we1" })], now)).toEqual([]);
    expect(bodySpots([row({ reason: "off", workoutExerciseId: "we1" })], now)).toEqual([]);
    expect(bodySpots([log({ reason: "off", score: 0 })], now)).toHaveLength(1);
  });

  it("keeps pain from any source", () => {
    const injured = neck({ workoutId: "w2" });
    expect(bodySpots([set(), injured, neck({ date: "2026-12-01" })], now)).toHaveLength(2);
  });

  it("puts ongoing spots first, then newest first", () => {
    const rows = [
      set({ date: "2026-12-08" }),
      log({ part: "trapezius_neck", side: null, date: "2026-12-01", logStatus: "ongoing" }),
      row({ part: "wrist", side: "right", date: "2026-12-05" }),
    ];
    expect(bodySpots(rows, now).map(s => [s.label, s.ongoing])).toEqual([
      ["Trapezius / neck", true],
      ["Left elbow", false],
      ["Right wrist", false],
    ]);
  });
});

describe("spotPoints", () => {
  it("makes one point per day with that day's highest score, oldest first", () => {
    const rows = [
      set({ date: "2026-12-04", score: 3 }),
      set({ date: "2026-12-04", score: 5 }),
      set({ date: "2026-12-02", score: 2 }),
      neck({ date: "2026-12-03", score: 9 }),
    ];
    expect(spotPoints(rows, ELBOW, now)).toEqual([
      { date: "2026-12-02", score: 2, ongoing: false, off: false },
      { date: "2026-12-04", score: 5, ongoing: false, off: false },
    ]);
  });

  it("marks a day with only an off log as off with score 0", () => {
    const rows = [log({ reason: "off", score: 0, date: "2026-12-05" })];
    expect(spotPoints(rows, ELBOW, now)).toEqual([
      { date: "2026-12-05", score: 0, ongoing: false, off: true },
    ]);
  });

  it("is ongoing when the day's top row is from an ongoing log", () => {
    const rows = [
      log({ score: 6, logStatus: "ongoing" }),
      set({ score: 2 }),
      log({ date: "2026-12-08", score: 2, logStatus: "ongoing" }),
      set({ date: "2026-12-08", score: 4 }),
    ];
    expect(spotPoints(rows, ELBOW, now).map(p => [p.date, p.score, p.ongoing])).toEqual([
      ["2026-12-08", 4, false],
      ["2026-12-09", 6, true],
    ]);
  });

  it("leaves out rows older than 8 weeks and skip reasons", () => {
    const rows = [set({ date: "2026-10-13" }), row({ reason: "protect", workoutExerciseId: "we" })];
    expect(spotPoints(rows, ELBOW, now)).toEqual([]);
  });

  it("keeps an ongoing log older than 8 weeks, but not a gone one", () => {
    const rows = [
      log({ date: "2026-09-01", score: 5, logStatus: "ongoing" }),
      log({ date: "2026-09-02", score: 4, logStatus: "gone" }),
    ];
    expect(spotPoints(rows, ELBOW, now)).toEqual([
      { date: "2026-09-01", score: 5, ongoing: true, off: false },
    ]);
  });
});

describe("chartStart", () => {
  it("starts 8 weeks back", () => {
    expect(chartStart([{ date: "2026-12-01", score: 3, ongoing: false, off: false }], now)).toBe(
      "2026-10-14"
    );
  });
  it("starts at an older point", () => {
    expect(chartStart([{ date: "2026-09-01", score: 5, ongoing: true, off: false }], now)).toBe(
      "2026-09-01"
    );
  });
});

describe("spotLogs", () => {
  it("lists the spot's logs newest first with their source", () => {
    const rows = [
      set({ date: "2026-12-04", score: 3 }),
      log({ date: "2026-12-09", score: 5, cause: "joint_crack", logStatus: "ongoing" }),
      log({ date: "2026-12-06", logId: "l2", cause: "slept", logLasted: "hours" }),
      log({ date: "2026-12-07", logId: "l3", reason: "off", score: 0 }),
      log({ date: "2026-12-02", logId: "l4", logLasted: "days", logGoneOn: "2026-12-05" }),
      set({ date: "2026-12-01", workoutId: "w2", workoutTitle: null }),
      neck({ date: "2026-12-08" }),
    ];
    expect(spotLogs(rows, ELBOW)).toEqual([
      { date: "2026-12-09", score: 5, line: "Cracked a joint", sub: "Still there", logId: "l1" },
      { date: "2026-12-07", score: 0, line: "Feels off", sub: "Gone", logId: "l3" },
      { date: "2026-12-06", score: 3, line: "Slept wrong", sub: "Lasted hours", logId: "l2" },
      { date: "2026-12-04", score: 3, line: "Pull workout", sub: null, logId: null },
      { date: "2026-12-02", score: 3, line: "Logged pain", sub: "Lasted 3 days", logId: "l4" },
      { date: "2026-12-01", score: 3, line: "Workout", sub: null, logId: null },
    ]);
  });

  it("shows a workout's sets as one log with its highest score", () => {
    const rows = [set({ score: 2 }), set({ setId: "s2", score: 4 })];
    expect(spotLogs(rows, ELBOW)).toEqual([
      { date: "2026-12-09", score: 4, line: "Pull workout", sub: null, logId: null },
    ]);
  });

  it("calls an old day's pain without a workout or log Logged pain", () => {
    expect(spotLogs([row()], ELBOW)[0].line).toBe("Logged pain");
  });
});

describe("causeCounts", () => {
  it("counts each body log once", () => {
    const rows = [
      log({ cause: "joint_crack" }),
      log({ logId: "l2", cause: "joint_crack", date: "2026-12-01" }),
      log({ logId: "l3", cause: "slept" }),
      // A second spot row of l1 on the neck is not this spot; a repeat row of l1 is not a new log
      log({ cause: "joint_crack" }),
      log({ logId: "l4", cause: "sport", part: "trapezius_neck", side: null }),
      set(),
    ];
    expect(causeCounts(rows, ELBOW)).toBe("Cracked a joint ×2 · Slept wrong ×1");
  });

  it("is null when no log has a cause", () => {
    expect(causeCounts([set(), log()], ELBOW)).toBeNull();
  });
});
