import { describe, expect, it } from "@jest/globals";
import { spanEnd } from "../../utils/eventSpan";
import { isTripDay, tripCaption, tripDays } from "../trip";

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
