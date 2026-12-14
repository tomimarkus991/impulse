import { describe, expect, it } from "@jest/globals";
import { isAfternoon, measureDue, sessionWeighIn, startBodyweight, weightTrend } from "../rules";

const local = (d: number, h = 8) => new Date(2026, 11, d, h, 0).toISOString();
const w = (d: number, kg: number, h = 8) => ({ at: local(d, h), kg });
const now = new Date(2026, 11, 14, 20, 0);

describe("isAfternoon", () => {
  it("11:59 is morning", () =>
    expect(isAfternoon(new Date(2026, 11, 14, 11, 59).toISOString())).toBe(false));
  it("12:00 is afternoon", () => expect(isAfternoon(local(14, 12))).toBe(true));
});

describe("weightTrend", () => {
  it("hides the average with fewer than 3 in 7 days", () => {
    expect(weightTrend([w(13, 78), w(14, 78.2)], now).average).toBeNull();
  });
  it("averages the last 7 local days", () => {
    expect(weightTrend([w(7, 90), w(8, 78), w(12, 78.4), w(14, 78.2)], now).average).toBe(78.2);
  });
  it("drops afternoon weigh-ins when mornings exist", () => {
    expect(weightTrend([w(12, 78), w(13, 78), w(14, 78), w(14, 80, 18)], now).average).toBe(78);
  });
  it("keeps afternoon weigh-ins when there is nothing else", () => {
    expect(weightTrend([w(12, 78, 18), w(13, 78, 18), w(14, 81, 18)], now).average).toBe(79);
  });
  it("gives the weekly change against the 7 days before", () => {
    const list = [w(1, 79), w(3, 79), w(5, 79), w(9, 78.5), w(11, 78.5), w(13, 78.5)];
    expect(weightTrend(list, now).weekly).toBe(-0.5);
  });
  it("hides the weekly change when the earlier week has fewer than 3", () => {
    expect(weightTrend([w(5, 79), w(9, 78.5), w(11, 78.5), w(13, 78.5)], now).weekly).toBeNull();
  });
});

describe("measureDue", () => {
  const s = (d: number, pumped = false) => ({ at: local(d), pumped });
  const dec14 = new Date(2026, 11, 14, 9, 0);
  it("is not due with no session", () => expect(measureDue([], dec14)).toBe(false));
  it("is not due at 27 days", () =>
    expect(
      measureDue([{ at: new Date(2026, 10, 17, 8).toISOString(), pumped: false }], dec14)
    ).toBe(false));
  it("is due at 28 days", () =>
    expect(
      measureDue([{ at: new Date(2026, 10, 16, 8).toISOString(), pumped: false }], dec14)
    ).toBe(true));
  it("ignores pumped sessions", () => {
    expect(
      measureDue(
        [{ at: new Date(2026, 10, 1, 8).toISOString(), pumped: false }, s(10, true)],
        dec14
      )
    ).toBe(true);
  });
});

describe("startBodyweight", () => {
  it("takes the weigh-in first", () => expect(startBodyweight(78.2, 80)).toBe(78.2));
  it("falls back to the last workout", () => expect(startBodyweight(null, 80)).toBe(80));
  it("is null with neither", () => expect(startBodyweight(null, null)).toBeNull());
});

describe("sessionWeighIn", () => {
  it("writes nothing when unchanged", () => expect(sessionWeighIn(78.2, 78.2)).toBe(false));
  it("writes a changed value", () => expect(sessionWeighIn(78.2, 78.4)).toBe(true));
  it("writes when there was none today", () => expect(sessionWeighIn(null, 78.4)).toBe(true));
  it("writes nothing when skipped", () => expect(sessionWeighIn(78.2, null)).toBe(false));
});
