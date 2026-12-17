import { describe, expect, it } from "@jest/globals";
import { startOfDay } from "date-fns";
import {
  availableWeightRanges,
  weightAverageLine,
  weightRangeChange,
  weightRangeStart,
  weighInsInRange,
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
