import { describe, expect, it } from "@jest/globals";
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
    expect(line[0].day.getDate()).toBe(14);
  });

  it("steps weekly when asked and still ends on the last day", () => {
    const line = weightAverageLine(list, new Date("2026-11-01T00:00:00"), now, true);
    expect(line.at(-1)?.day.getDate()).toBe(16);
  });
});
