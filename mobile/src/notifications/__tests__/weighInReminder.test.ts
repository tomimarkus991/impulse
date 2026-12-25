process.env.TZ = "Europe/Tallinn";

import { describe, expect, it } from "@jest/globals";
import { weighInTimes } from "../weighInReminder";

const local = (y: number, m: number, d: number, h = 0, min = 0) => new Date(y, m - 1, d, h, min);

describe("weighInTimes", () => {
  it("is 08:00 local on each of the next 7 days, today included before 08:00", () => {
    const times = weighInTimes(local(2026, 12, 23, 6, 30), false);
    expect(times).toHaveLength(7);
    expect(times[0]).toEqual(local(2026, 12, 23, 8));
    expect(times[6]).toEqual(local(2026, 12, 29, 8));
  });

  it("leaves out today once 08:00 has passed", () => {
    expect(weighInTimes(local(2026, 12, 23, 8, 1), false)[0]).toEqual(local(2026, 12, 24, 8));
  });

  it("leaves out today when a weigh-in is already logged", () => {
    expect(weighInTimes(local(2026, 12, 23, 6), true)[0]).toEqual(local(2026, 12, 24, 8));
  });

  it("comes at the user's own time", () => {
    const times = weighInTimes(local(2026, 12, 23, 6), false, { hour: 6, minute: 45 });
    expect(times[0]).toEqual(local(2026, 12, 23, 6, 45));
    expect(times[1]).toEqual(local(2026, 12, 24, 6, 45));
  });
});
