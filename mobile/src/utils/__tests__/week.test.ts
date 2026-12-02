import { describe, expect, it } from "@jest/globals";
import { format } from "date-fns";
import { eventSubline, weekDays, weekStartOf, weekTitle, workoutMinutes } from "../week";

const day = (iso: string) => new Date(`${iso}T12:00:00`);
const ymd = (d: Date) => format(d, "yyyy-MM-dd");

describe("weekStartOf", () => {
  it("is the Monday of the week", () => {
    expect(ymd(weekStartOf(day("2026-12-02")))).toBe("2026-11-30"); // Wednesday
  });

  it("treats Sunday as the last day of the week", () => {
    expect(ymd(weekStartOf(day("2026-12-06")))).toBe("2026-11-30");
  });

  it("keeps a Monday as its own week start", () => {
    expect(ymd(weekStartOf(day("2026-11-30")))).toBe("2026-11-30");
  });
});

describe("weekDays", () => {
  it("lists Monday to Sunday", () => {
    const days = weekDays(day("2026-12-02"));
    expect(days.map(ymd)).toEqual([
      "2026-11-30",
      "2026-12-01",
      "2026-12-02",
      "2026-12-03",
      "2026-12-04",
      "2026-12-05",
      "2026-12-06",
    ]);
    expect(days.map(d => format(d, "EEE"))).toEqual([
      "Mon",
      "Tue",
      "Wed",
      "Thu",
      "Fri",
      "Sat",
      "Sun",
    ]);
  });
});

describe("weekTitle", () => {
  it("names the month once inside one month", () => {
    expect(weekTitle(day("2026-12-09"))).toBe("7–13 Dec");
  });

  it("names both months when the week spans two", () => {
    expect(weekTitle(day("2026-12-02"))).toBe("30 Nov – 6 Dec");
  });

  it("spans a new year", () => {
    expect(weekTitle(day("2026-12-30"))).toBe("28 Dec – 3 Jan");
  });
});

describe("workoutMinutes", () => {
  it("is the whole minutes between start and finish", () => {
    expect(workoutMinutes("2026-12-02T10:00:00.000Z", "2026-12-02T10:52:40.000Z")).toBe(52);
  });

  it("is at least one minute", () => {
    expect(workoutMinutes("2026-12-02T10:00:00.000Z", "2026-12-02T10:00:20.000Z")).toBe(1);
  });

  it("is null without a finish time", () => {
    expect(workoutMinutes("2026-12-02T10:00:00.000Z", null)).toBeNull();
  });
});

describe("eventSubline", () => {
  it("shows done with the duration", () => {
    expect(eventSubline({ status: "finished", minutes: 52, exerciseCount: 6 })).toBe(
      "✓ Done · 52 min"
    );
  });

  it("shows done alone when the duration is unknown", () => {
    expect(eventSubline({ status: "finished", minutes: null, exerciseCount: 6 })).toBe("✓ Done");
  });

  it("shows a cancelled session as not trained", () => {
    expect(eventSubline({ status: "cancelled", minutes: null, exerciseCount: 6 })).toBe(
      "Didn't train"
    );
  });

  it("counts the template's exercises otherwise", () => {
    expect(eventSubline({ status: undefined, minutes: null, exerciseCount: 6 })).toBe(
      "6 exercises"
    );
    expect(eventSubline({ status: "active", minutes: null, exerciseCount: 1 })).toBe("1 exercise");
  });

  it("shows nothing without a template", () => {
    expect(eventSubline({ status: undefined, minutes: null, exerciseCount: null })).toBeNull();
    expect(eventSubline({ status: undefined, minutes: null, exerciseCount: 0 })).toBeNull();
  });
});
