import { describe, expect, it } from "@jest/globals";
import { startOfDay } from "date-fns";
import {
  availableWeightRanges,
  lineEdge,
  lineExit,
  weighInYears,
  yearSpan,
  timeOffBands,
  isTickBand,
  bandOpacity,
  bodyLogRuns,
  type TimeOffLog,
  bandLabel,
  dayRange,
  weighInStats,
  type TimeOffBand,
  weightAverageLine,
  weightRangeChange,
  weightRangeStart,
  weighInsInRange,
  spacedDots,
} from "../chart";

const now = new Date("2026-12-16T12:00:00");
// Oldest first, mornings
const w = (day: string, kg: number) => ({ at: `${day}T07:00:00`, kg });
const list = [
  w("2024-03-01", 91),
  w("2026-10-01", 86),
  w("2026-12-10", 84.6),
  w("2026-12-12", 84.4),
  w("2026-12-14", 84.2),
];

describe("weight chart", () => {
  it("starts a range that many months back, All at nothing", () => {
    expect(weightRangeStart("3M", now)?.getMonth()).toBe(8);
    expect(weightRangeStart("3Y", now)?.getFullYear()).toBe(2023);
    expect(weightRangeStart("All", now)).toBeNull();
  });

  it("keeps the weigh-ins inside the range", () => {
    expect(weighInsInRange(list, "1M", now).map(x => x.kg)).toEqual([84.6, 84.4, 84.2]);
    expect(weighInsInRange(list, "All", now)).toHaveLength(5);
  });

  it("keeps a single weigh-in", () => {
    const one = [w("2026-12-14", 84.2)];
    expect(weighInsInRange(one, "1M", now)).toEqual(one);
    expect(weighInsInRange(one, "All", now)).toEqual(one);
  });

  it("greys out ranges with nothing in them", () => {
    expect(availableWeightRanges([w("2024-03-01", 91)], now)).toEqual(["3Y", "All"]);
  });

  it("changes from the first weigh-in in range to the latest", () => {
    expect(weightRangeChange(weighInsInRange(list, "All", now))).toBeCloseTo(-6.8);
    expect(weightRangeChange([w("2026-12-14", 84.2)])).toBeNull();
  });

  it("draws the 7-day average once it has 3 mornings", () => {
    const line = weightAverageLine(list, new Date("2026-12-10T00:00:00"), now);
    expect(line.at(-1)?.average).toBe(84.4);
    // Before that, the weigh-ins themselves
    expect(line.map(p => [p.day.getDate(), p.average])).toEqual([
      [10, 84.6],
      [12, 84.4],
      [14, 84.4],
      [15, 84.4],
      [16, 84.4],
    ]);
  });

  it("steps weekly when asked and still ends on the last day", () => {
    const line = weightAverageLine(list, new Date("2026-11-01T00:00:00"), now, true);
    expect(line.at(-1)?.day.getDate()).toBe(16);
  });

  describe("sparse weigh-ins", () => {
    // One every 3 weeks, Jun 24 to Dec 9
    const sparse = Array.from({ length: 9 }, (_, i) => {
      const d = new Date(2026, 5, 24 + i * 21);
      return { at: new Date(d.setHours(7)).toISOString(), kg: 90 - i };
    });
    const from = new Date("2026-06-16T00:00:00");
    const days = (line: { day: Date }[]) => line.map(p => p.day.getTime());
    const weighDays = sparse.map(x => startOfDay(new Date(x.at)).getTime());

    it("draws a point per weigh-in, daily", () => {
      const line = weightAverageLine(sparse, from, now);
      expect(days(line)).toEqual(weighDays);
      expect(line.map(p => p.average)).toEqual(sparse.map(x => x.kg));
    });

    it("draws a point per weigh-in, weekly", () => {
      const line = weightAverageLine(sparse, from, now, true);
      expect(days(line)).toEqual(weighDays);
      expect(line.map(p => p.average)).toEqual(sparse.map(x => x.kg));
    });

    it("averages a day's mornings when it has any", () => {
      const day = [w("2026-12-14", 84), w("2026-12-14", 85), { at: "2026-12-14T18:00:00", kg: 87 }];
      const line = weightAverageLine(day, new Date("2026-12-10T00:00:00"), now);
      expect(line).toEqual([{ day: new Date("2026-12-14T00:00:00"), average: 84.5 }]);
    });

    it("draws a single weigh-in as one point, daily and weekly", () => {
      const one = [w("2026-12-14", 84.2)];
      const point = [{ day: new Date("2026-12-14T00:00:00"), average: 84.2 }];
      expect(weightAverageLine(one, new Date("2026-12-01T00:00:00"), now)).toEqual(point);
      expect(weightAverageLine(one, new Date("2026-11-01T00:00:00"), now, true)).toEqual(point);
      // Dec 15's window and today's both hold Dec 14
      expect(weightAverageLine(one, new Date("2026-12-01T00:00:00"), now, true)).toEqual(point);
    });

    it("never draws two points on one day", () => {
      const mixed = [...sparse, ...list];
      for (const weekly of [false, true]) {
        const line = days(weightAverageLine(mixed, new Date("2024-01-01T00:00:00"), now, weekly));
        expect(new Set(line).size).toBe(line.length);
        expect([...line].sort((a, b) => a - b)).toEqual(line);
      }
    });
  });
});

describe("lineEdge", () => {
  it("is null when nothing was weighed before the range", () => {
    const start = new Date("2023-12-16T12:00:00");
    const line = weightAverageLine(list, start, now, true);
    expect(lineEdge(list, line, start)).toBeNull();
  });

  it("carries the line in from the weigh-in before the range, at the value where it crosses the edge", () => {
    // 3M from 16 Dec: 2024-03-01 (91) lies before it, 2026-10-01 (86) inside it
    const start = new Date("2026-09-16T12:00:00");
    const line = weightAverageLine(list, start, now);
    expect(line[0]).toEqual({ day: startOfDay(new Date("2026-10-01")), average: 86 });
    const edge = lineEdge(list, line, start)!;
    expect(edge.day).toEqual(startOfDay(start));
    // 15 days before 1 Oct on a straight line from 91 on 1 Mar 2024 (944 days): just above 86
    expect(edge.average).toBeCloseTo(86 + (5 * 15) / 944, 1);
  });

  it("holds the old value flat when the range has no line of its own", () => {
    const start = new Date("2026-09-16T12:00:00");
    expect(lineEdge(list, [], start)).toEqual({ day: startOfDay(start), average: 91 });
  });
});

describe("timeOffBands", () => {
  const run = (at: string, status: "sick" | "injured", days = 1, until: string | null = null) => ({
    at: `${at}T10:00:00`,
    status,
    note: null,
    days,
    until: until && `${until}T10:00:00`,
  });

  it("covers a run's days, from the start of its first to the end of its last", () => {
    expect(timeOffBands([run("2025-06-02", "sick", 10)])).toEqual([
      {
        from: new Date("2025-06-02T00:00:00"),
        to: new Date("2025-06-12T00:00:00"),
        injured: false,
        sick: true,
        pain: false,
        runs: 1,
        days: 10,
      },
    ]);
  });

  it("joins runs of the same kind less than a week apart", () => {
    const bands = timeOffBands([
      run("2025-08-06", "injured", 4),
      run("2025-08-14", "injured", 3),
      run("2025-08-27", "sick", 4),
    ]);
    expect(bands).toHaveLength(2);
    expect(bands[0]).toEqual({
      from: new Date("2025-08-06T00:00:00"),
      to: new Date("2025-08-17T00:00:00"),
      injured: true,
      sick: false,
      pain: false,
      runs: 2,
      days: 7,
    });
    expect(bands[1].injured).toBe(false);
  });

  it("takes a long injury's last day from until, and keeps sickness next to it apart", () => {
    const bands = timeOffBands([
      run("2025-10-20", "sick"),
      run("2025-09-12", "injured", 36, "2025-10-17"),
    ]);
    expect(bands).toEqual([
      {
        from: new Date("2025-09-12T00:00:00"),
        to: new Date("2025-10-18T00:00:00"),
        injured: true,
        sick: false,
        pain: false,
        runs: 1,
        days: 36,
      },
      {
        from: new Date("2025-10-20T00:00:00"),
        to: new Date("2025-10-21T00:00:00"),
        injured: false,
        sick: true,
        pain: false,
        runs: 1,
        days: 1,
      },
    ]);
  });

  it("keeps short pain in its own band, apart from time off next to it", () => {
    const bands = timeOffBands([
      run("2025-08-06", "sick", 4),
      { ...run("2025-08-08", "sick", 2), status: "pain" as const },
    ]);
    expect(bands.map(b => [b.sick, b.pain, b.days])).toEqual([
      [true, false, 4],
      [false, true, 2],
    ]);
    expect(bandLabel(bands[1])).toBe("Pain or off · 8–9 Aug 2025 · 2 days");
  });

  it("keeps pain runs a few days apart as separate bands, joining only those that touch", () => {
    const pain = (at: string, days: number) => ({
      ...run(at, "sick", days),
      status: "pain" as const,
    });
    const bands = timeOffBands([
      pain("2025-08-01", 2),
      pain("2025-08-05", 1),
      pain("2025-08-06", 2),
    ]);
    expect(bands.map(b => [b.from.getDate(), b.days, b.runs])).toEqual([
      [1, 2, 1],
      [5, 3, 2],
    ]);
  });
});

describe("isTickBand", () => {
  const band = (from: string, to: string, days: number) => ({
    from: new Date(`${from}T00:00:00`),
    to: new Date(`${to}T00:00:00`),
    injured: false,
    sick: false,
    pain: true,
    runs: 1,
    days,
  });
  it("is a tick for one or two days, a band from three", () => {
    expect(isTickBand(band("2025-08-01", "2025-08-02", 1))).toBe(true);
    expect(isTickBand(band("2025-08-01", "2025-08-03", 2))).toBe(true);
    expect(isTickBand(band("2025-08-01", "2025-08-04", 3))).toBe(false);
  });
  it("grows stronger with length, from 0.1 at three days to 0.3 at two weeks", () => {
    expect(bandOpacity(band("2025-08-01", "2025-08-04", 3))).toBe(0.1);
    expect(bandOpacity(band("2025-08-01", "2025-08-09", 8.5))).toBe(0.2);
    expect(bandOpacity(band("2025-08-01", "2025-08-15", 14))).toBe(0.3);
    expect(bandOpacity(band("2025-08-01", "2025-09-15", 45))).toBe(0.3);
  });
});

describe("bodyLogRuns", () => {
  const today = new Date(2026, 11, 29, 12);
  const log = (o: Partial<TimeOffLog>): TimeOffLog => ({
    date: "2026-08-12",
    kind: "pain",
    status: "gone",
    lasted: null,
    goneOn: null,
    ...o,
  });
  const runs = (o: Partial<TimeOffLog>) =>
    bodyLogRuns([log(o)], today).map(r => [r.status, r.days]);

  it("makes Unwell sick until the day it went, or today while still there", () => {
    expect(runs({ kind: "unwell", date: "2026-08-03", goneOn: "2026-08-11" })).toEqual([
      ["sick", 9],
    ]);
    expect(runs({ kind: "unwell", date: "2026-12-27", status: "ongoing" })).toEqual([["sick", 3]]);
  });
  it("makes pain of a week or more an injury, shorter pain or feels off pain", () => {
    // goneOn is the day it went: 12 Aug to 8 Sep went on the 9th
    expect(runs({ lasted: "days", goneOn: "2026-09-09" })).toEqual([["injured", 28]]);
    expect(runs({ kind: "off", lasted: "days", goneOn: "2026-08-18" })).toEqual([["pain", 6]]);
    expect(runs({ lasted: "days" })).toEqual([["pain", 2]]);
    expect(runs({ lasted: "days", goneOn: "2026-08-12" })).toEqual([["pain", 1]]);
    expect(runs({ lasted: "hours", goneOn: "2026-12-01" })).toEqual([["pain", 1]]);
    expect(runs({ date: "2026-12-20", status: "ongoing" })).toEqual([["injured", 10]]);
  });
  it("leaves massages out", () => {
    expect(runs({ kind: "massage" })).toEqual([]);
  });
});

describe("bandLabel", () => {
  const band = (from: string, to: string, more: Partial<TimeOffBand> = {}): TimeOffBand => ({
    from: new Date(`${from}T00:00:00`),
    to: new Date(`${to}T00:00:00`),
    injured: false,
    sick: true,
    pain: false,
    runs: 1,
    days: 19,
    ...more,
  });

  it("names what it was, its days and how many", () => {
    expect(bandLabel(band("2024-12-03", "2024-12-22"))).toBe("Sick · 3–21 Dec 2024 · 19 days");
    expect(
      bandLabel(band("2024-12-03", "2024-12-04", { days: 1, injured: true, sick: false }))
    ).toBe("Injured · 3 Dec 2024 · 1 day");
  });

  it("says a joined band's stretches, across months and years", () => {
    expect(bandLabel(band("2024-12-28", "2025-01-10", { runs: 3, days: 9 }))).toBe(
      "Sick · 28 Dec 2024–9 Jan 2025 · 3 stretches · 9 days"
    );
    expect(dayRange(new Date(2024, 10, 28), new Date(2024, 11, 3))).toBe("28 Nov–3 Dec 2024");
  });
});

describe("weighInStats", () => {
  it("gives the low, high, mean and count", () => {
    expect(
      weighInStats([w("2024-01-01", 80), w("2024-02-01", 81.5), w("2024-03-01", 79.2)])
    ).toEqual({ low: 79.2, high: 81.5, average: 80.2, count: 3 });
    expect(weighInStats([])).toBeNull();
  });
});

describe("weighInYears", () => {
  it("lists the years with weigh-ins, oldest first, once each", () => {
    expect(weighInYears([...list].reverse())).toEqual([2024, 2026]);
  });
});

describe("yearSpan", () => {
  it("runs a past year from 1 Jan to the end of 31 Dec", () => {
    expect(yearSpan(2024, now)).toEqual({
      from: new Date(2024, 0, 1),
      to: new Date(2024, 11, 31, 23, 59, 59, 999),
    });
  });

  it("stops this year at now", () => {
    expect(yearSpan(2026, now)).toEqual({ from: new Date(2026, 0, 1), to: now });
  });
});

describe("lineExit", () => {
  it("carries the line out to the year's end toward the next weigh-in", () => {
    const { from, to } = yearSpan(2024, now);
    const line = weightAverageLine(list, from, to);
    expect(line.at(-1)).toEqual({ day: startOfDay(new Date("2024-03-01")), average: 91 });
    const exit = lineExit(list, line, to)!;
    expect(exit.day).toEqual(startOfDay(to));
    // 305 of the 944 days from 1 Mar 2024 (91) to 1 Oct 2026 (86)
    expect(exit.average).toBeCloseTo(91 - (5 * 305) / 944, 1);
  });

  it("is null with nothing weighed after the span", () => {
    const { from, to } = yearSpan(2026, now);
    expect(lineExit(list, weightAverageLine(list, from, to), to)).toBeNull();
  });
});

describe("spacedDots", () => {
  it("keeps every dot when they are far enough apart", () => {
    expect(spacedDots([0, 20, 40], 10)).toEqual([0, 1, 2]);
  });

  it("drops dots closer than the gap to the last kept one, always keeping the newest", () => {
    // oldest first: 0, 3, 6, 9, 12, 15
    expect(spacedDots([0, 3, 6, 9, 12, 15], 10)).toEqual([0, 5]);
  });

  it("keeps a lone dot", () => {
    expect(spacedDots([5], 10)).toEqual([0]);
    expect(spacedDots([], 10)).toEqual([]);
  });
});
