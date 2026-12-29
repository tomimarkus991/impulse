process.env.TZ = "Europe/Tallinn";

import { describe, expect, it } from "@jest/globals";
import { toggleWeighInDay, weighInTimes } from "../weighInReminder";

const local = (y: number, m: number, d: number, h = 0, min = 0) => new Date(y, m - 1, d, h, min);
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
// Wed 23 Dec 2026
const WED = local(2026, 12, 23, 6, 30);

describe("weighInTimes", () => {
  it("is 08:00 local on each chosen day of the next 7, today included before 08:00", () => {
    const times = weighInTimes(WED, false, undefined, EVERY_DAY);
    expect(times).toHaveLength(7);
    expect(times[0]).toEqual(local(2026, 12, 23, 8));
    expect(times[6]).toEqual(local(2026, 12, 29, 8));
  });

  it("is Mondays only by default", () => {
    expect(weighInTimes(WED, false)).toEqual([local(2026, 12, 28, 8)]);
  });

  it("covers each chosen weekday once", () => {
    // Monday and Thursday
    expect(weighInTimes(WED, false, undefined, [1, 4])).toEqual([
      local(2026, 12, 24, 8),
      local(2026, 12, 28, 8),
    ]);
  });

  it("leaves out a chosen today already weighed, or once its time has passed", () => {
    expect(weighInTimes(WED, true, undefined, [3, 5])).toEqual([local(2026, 12, 25, 8)]);
    expect(weighInTimes(local(2026, 12, 23, 8, 1), false, undefined, [3, 5])).toEqual([
      local(2026, 12, 25, 8),
    ]);
    expect(weighInTimes(WED, false, undefined, [3, 5])[0]).toEqual(local(2026, 12, 23, 8));
  });

  it("comes at the user's own time", () => {
    const times = weighInTimes(local(2026, 12, 23, 6), false, { hour: 6, minute: 45 }, EVERY_DAY);
    expect(times[0]).toEqual(local(2026, 12, 23, 6, 45));
    expect(times[1]).toEqual(local(2026, 12, 24, 6, 45));
  });
});

describe("toggleWeighInDay", () => {
  it("adds and removes a day, keeping them in order", () => {
    expect(toggleWeighInDay([1], 4)).toEqual([1, 4]);
    expect(toggleWeighInDay([1, 4], 0)).toEqual([0, 1, 4]);
    expect(toggleWeighInDay([1, 4], 1)).toEqual([4]);
  });

  it("keeps the last day on", () => {
    expect(toggleWeighInDay([1], 1)).toEqual([1]);
  });
});
