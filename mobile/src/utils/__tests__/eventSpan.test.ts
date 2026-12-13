import { describe, expect, it } from "@jest/globals";
import { addHours, format } from "date-fns";
import {
  dayOfEvent,
  dayOfLabel,
  eventDays,
  lastDay,
  spanCaption,
  spanEnd,
  spreadOverDays,
  weekSegments,
} from "../eventSpan";

const at = (iso: string) => new Date(iso);
const ymd = (d: Date) => format(d, "yyyy-MM-dd");
/** An event from `iso` lasting `days` days, stored as the add sheet stores it */
const ev = (iso: string, days = 1, id = 1) => ({
  id,
  start: at(iso).toISOString(),
  end: spanEnd(at(iso), days).toISOString(),
});

describe("eventDays", () => {
  it("is 1 for an ordinary event that ends 2 hours after it starts", () => {
    expect(eventDays(ev("2026-08-14T10:00:00"))).toBe(1);
  });

  it("is 1 for a late event whose 2 hours run past midnight", () => {
    expect(eventDays(ev("2026-08-14T23:30:00"))).toBe(1);
  });

  it("is 3 for Suvespartakiaad, 14–16 Aug", () => {
    const e = ev("2026-08-14T09:00:00", 3);
    expect(eventDays(e)).toBe(3);
    expect(ymd(lastDay(e))).toBe("2026-08-16");
  });

  it("keeps the span when the clocks go back or forward inside it", () => {
    expect(eventDays(ev("2026-10-24T09:00:00", 3))).toBe(3); // EU clocks go back 25 Oct
    expect(eventDays(ev("2026-03-28T09:00:00", 3))).toBe(3); // and forward 29 Mar
  });

  it("is 1 for an event that is a few hours long", () => {
    const start = at("2026-08-14T10:00:00");
    expect(eventDays({ start: start.toISOString(), end: addHours(start, 5).toISOString() })).toBe(
      1
    );
  });
});

describe("dayOfEvent and dayOfLabel", () => {
  const e = ev("2026-08-14T09:00:00", 3);

  it("counts the days from 1", () => {
    expect(dayOfEvent(e, at("2026-08-14T20:00:00"))).toBe(1);
    expect(dayOfEvent(e, at("2026-08-15T00:10:00"))).toBe(2);
    expect(dayOfEvent(e, at("2026-08-16T23:00:00"))).toBe(3);
  });

  it("is null on days outside the event", () => {
    expect(dayOfEvent(e, at("2026-08-13T12:00:00"))).toBeNull();
    expect(dayOfEvent(e, at("2026-08-17T12:00:00"))).toBeNull();
  });

  it("labels the day, but not a one-day event", () => {
    expect(dayOfLabel(e, at("2026-08-15T12:00:00"))).toBe("Day 2 of 3");
    expect(dayOfLabel(ev("2026-08-14T09:00:00"), at("2026-08-14T12:00:00"))).toBeNull();
  });
});

describe("spanCaption", () => {
  it("names the days and the range", () => {
    expect(spanCaption(at("2026-08-14T09:00:00"), 3)).toBe("3 days · 14–16 Aug");
    expect(spanCaption(at("2026-08-14T09:00:00"), 1)).toBe("1 day · 14 Aug");
  });

  it("names both months, and both years, when it crosses them", () => {
    expect(spanCaption(at("2026-08-30T09:00:00"), 3)).toBe("3 days · 30 Aug – 1 Sep");
    expect(spanCaption(at("2026-12-30T09:00:00"), 4)).toBe("4 days · 30 Dec 2026 – 2 Jan 2027");
  });
});

describe("weekSegments", () => {
  // The month view's rows start on Sunday: 9–15 Aug and 16–22 Aug 2026
  const row1 = at("2026-08-09T00:00:00");
  const row2 = at("2026-08-16T00:00:00");

  it("puts 14–16 Aug on Fri and Sat of one row, wrapping onto Sun of the next", () => {
    const e = ev("2026-08-14T09:00:00", 3);
    expect(weekSegments([e], row1)).toEqual([
      { event: e, col: 5, length: 2, starts: true, ends: false, lane: 0 },
    ]);
    expect(weekSegments([e], row2)).toEqual([
      { event: e, col: 0, length: 1, starts: false, ends: true, lane: 0 },
    ]);
  });

  it("leaves out one-day events and events outside the row", () => {
    expect(weekSegments([ev("2026-08-10T09:00:00"), ev("2026-08-01T09:00:00", 3)], row1)).toEqual(
      []
    );
  });

  it("covers the whole row for an event longer than it", () => {
    const [s] = weekSegments([ev("2026-08-05T09:00:00", 20)], row1);
    expect(s).toMatchObject({ col: 0, length: 7, starts: false, ends: false });
  });

  it("stacks overlapping bars and reuses a lane once it is free", () => {
    const a = ev("2026-08-09T09:00:00", 3, 1); // Sun–Tue
    const b = ev("2026-08-10T09:00:00", 2, 2); // Mon–Tue
    const c = ev("2026-08-12T09:00:00", 2, 3); // Wed–Thu
    const lanes = weekSegments([c, b, a], row1).map(s => [s.event.id, s.lane]);
    expect(lanes).toEqual([
      [1, 0],
      [2, 1],
      [3, 0],
    ]);
  });
});

describe("spreadOverDays", () => {
  const key = (d: Date) => format(d, "dd-MM-yyyy");

  it("adds a multi-day event to its later days, first", () => {
    const trip = ev("2026-08-14T09:00:00", 3, 1);
    const run = ev("2026-08-15T07:00:00", 1, 2);
    const out = spreadOverDays(
      new Map([
        ["14-08-2026", [trip]],
        ["15-08-2026", [run]],
      ]),
      key
    );
    expect(out.get("14-08-2026")).toEqual([trip]);
    expect(out.get("15-08-2026")).toEqual([trip, run]);
    expect(out.get("16-08-2026")).toEqual([trip]);
  });

  it("returns the same map when nothing spans days", () => {
    const map = new Map([["14-08-2026", [ev("2026-08-14T09:00:00")]]]);
    expect(spreadOverDays(map, key)).toBe(map);
  });
});
