import { describe, expect, it } from "@jest/globals";
import { spanEnd } from "../../utils/eventSpan";
import {
  busyDays,
  dayOffCaption,
  dayOffFlags,
  dayOffOf,
  isTripDay,
  pausedDays,
  tripCaption,
  tripDays,
} from "../trip";

const ev = (iso: string, days: number, trip: boolean) => ({
  start: new Date(iso).toISOString(),
  end: spanEnd(new Date(iso), days).toISOString(),
  trip,
});

describe("tripDays", () => {
  it("lists every day a trip covers, and none of a plain event's", () => {
    const days = tripDays([
      ev("2026-08-14T09:00:00", 3, true),
      ev("2026-08-20T09:00:00", 2, false),
    ]);
    expect([...days]).toEqual(["2026-08-14", "2026-08-15", "2026-08-16"]);
  });

  it("covers a one-day trip's day", () => {
    expect([...tripDays([ev("2026-08-14T23:00:00", 1, true)])]).toEqual(["2026-08-14"]);
  });
});

describe("isTripDay", () => {
  const trip = ev("2026-08-14T09:00:00", 3, true);
  it("is true on the trip's days only", () => {
    expect(isTripDay([trip], new Date("2026-08-16T20:00:00"))).toBe(true);
    expect(isTripDay([trip], new Date("2026-08-17T08:00:00"))).toBe(false);
  });
});

describe("tripCaption", () => {
  it("counts the days", () => {
    expect(tripCaption(3)).toBe("These 3 days don't count as missed.");
    expect(tripCaption(1)).toBe("This day doesn't count as missed.");
  });
});

const flagged = (iso: string, days: number, trip: boolean, busy: boolean) => ({
  ...ev(iso, days, trip),
  busy,
});

describe("busyDays and pausedDays", () => {
  const events = [
    flagged("2026-09-02T09:00:00", 2, false, true),
    flagged("2026-09-10T09:00:00", 1, true, false),
    flagged("2026-09-20T09:00:00", 1, false, false),
  ];
  it("lists a busy event's days apart from a trip's", () => {
    expect([...busyDays(events)]).toEqual(["2026-09-02", "2026-09-03"]);
  });
  it("pauses on both trip and busy days, not a plain event's", () => {
    expect([...pausedDays(events)]).toEqual(["2026-09-02", "2026-09-03", "2026-09-10"]);
  });
});

describe("day off", () => {
  it("reads and writes at most one flag", () => {
    expect(dayOffOf({ trip: true, busy: false })).toBe("trip");
    expect(dayOffOf({ trip: false, busy: true })).toBe("busy");
    expect(dayOffOf({ trip: false, busy: false })).toBeNull();
    expect(dayOffFlags("busy")).toEqual({ trip: false, busy: true });
    expect(dayOffFlags(null)).toEqual({ trip: false, busy: false });
  });
  it("tells a busy day gets no reminders and an away day keeps the ranges", () => {
    expect(dayOffCaption("busy", 5)).toBe(
      "These 5 days don't count as missed. No workout reminders."
    );
    expect(dayOffCaption("trip", 1)).toBe(
      "This day doesn't count as missed. Weekly ranges stay the same."
    );
  });
});
