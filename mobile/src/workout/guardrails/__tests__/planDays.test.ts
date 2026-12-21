import { describe, expect, it } from "@jest/globals";
import { asksOn, dayName, fixDay, laterLine, type PlanDay } from "../planDays";
import type { GuardrailInput, PainRow } from "../types";

const NOW = new Date(2026, 11, 9, 10); // Wed 9 Dec
const day = (date: string, exerciseIds: string[], patterns: string[] = []): PlanDay => ({
  date,
  exerciseIds,
  patterns,
});
const SKIP = {
  kind: "skip" as const,
  exerciseIds: ["pistol"],
  spot: { kind: "joint" as const, part: "lower_back", side: null },
};

describe("fixDay", () => {
  const days = [
    day("2026-12-15", ["pistol", "row"], ["squat"]),
    day("2026-12-10", ["pullup"], ["vertical_pull"]),
    day("2026-12-11", []),
    day("2026-12-08", ["pistol"]),
  ];

  it("waits for a day with one of the skipped exercises", () => {
    expect(fixDay(SKIP, days, NOW)).toBe("2026-12-15");
  });

  it("takes the next day with exercises for a workout-wide fix, past days and rest left out", () => {
    expect(fixDay({ kind: "lighter" }, days, NOW)).toBe("2026-12-10");
    expect(fixDay({ kind: "easeIn", step: 0 }, days, NOW)).toBe("2026-12-10");
  });

  it("finds a cap's pattern within 7 days of when it was queued, past its week", () => {
    const cap = { kind: "cap" as const, pattern: "squat", maxSets: 3, weekEnd: "2026-12-14" };
    // Tuesday 15 Dec is next week, 6 days after today
    expect(fixDay(cap, days, NOW)).toBe("2026-12-15");
    // Queued on 7 Dec: it lapses on the 14th
    expect(fixDay(cap, days, NOW, new Date(2026, 11, 7, 10))).toBeNull();
  });

  it("is null for a deload and when nothing planned fits", () => {
    expect(fixDay({ kind: "deload", until: "2026-12-16" }, days, NOW)).toBeNull();
    expect(fixDay({ ...SKIP, exerciseIds: ["dip"] }, days, NOW)).toBeNull();
  });

  it("counts today", () => {
    expect(fixDay({ kind: "lighter" }, [day("2026-12-09", ["row"])], NOW)).toBe("2026-12-09");
  });
});

describe("dayName", () => {
  it("says today, tomorrow, the weekday within a week, else the date", () => {
    expect(dayName("2026-12-09", NOW)).toBe("today");
    expect(dayName("2026-12-10", NOW)).toBe("tomorrow");
    expect(dayName("2026-12-15", NOW)).toBe("Tuesday");
    expect(dayName("2026-12-16", NOW)).toBe("16 Dec");
  });
});

describe("asksOn", () => {
  // A 6 on 8 Dec fires red for 7 days, then the softer card until 120 days after it
  const pain: PainRow = {
    date: "2026-12-08",
    kind: "joint",
    part: "lower_back",
    side: null,
    score: 6,
    reason: null,
    workoutId: "w1",
    exerciseId: "pistol",
  };
  const input: GuardrailInput = {
    sets: [],
    exercises: new Map(),
    outcomes: [],
    pain: [pain],
    now: NOW,
  };
  const key = "pain:lower_back";

  it("asks while the warning still fires that day", () => {
    expect(asksOn("pain", key, input, "2026-12-15")).toBe(true);
    // The softer "you had pain" card asks for 120 days after it
    expect(asksOn("pain", key, input, "2027-04-07")).toBe(true);
    expect(asksOn("pain", key, input, "2027-04-08")).toBe(false);
  });

  it("never asks for dropped out, which has no start card", () => {
    expect(asksOn("droppedOut", key, input, "2026-12-15")).toBe(false);
  });
});

describe("laterLine", () => {
  it("names the day's workout", () => {
    expect(laterLine("pain", { name: "Tuesday", asks: true })).toBe(
      "Or leave it and decide when you start Tuesday's workout."
    );
    expect(laterLine("pain", { name: "22 Dec", asks: true })).toBe(
      "Or leave it and decide when you start the workout on 22 Dec."
    );
  });

  it("says when the warning clears before that workout", () => {
    expect(laterLine("pain", { name: "Tuesday", asks: false })).toBe(
      "Or leave it. It clears before Tuesday's workout, so that one won't ask."
    );
  });

  it("falls back to what would ask when nothing is planned", () => {
    expect(laterLine("pain", null)).toMatch(/a workout with these exercises\.$/);
    expect(laterLine("rampUp", null)).toMatch(/your next workout\.$/);
  });

  it("is null for dropped out", () => {
    expect(laterLine("droppedOut", { name: "Tuesday", asks: true })).toBeNull();
  });
});
