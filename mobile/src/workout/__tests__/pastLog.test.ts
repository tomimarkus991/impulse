import { describe, expect, it } from "@jest/globals";
import { defaultLogTimes, isPastDay } from "../pastLog";

// Local times: the tests run in the machine's zone, like the app
const local = (d: number, h = 0, m = 0) => new Date(2026, 11, d, h, m).toISOString();

describe("isPastDay", () => {
  const now = new Date(2026, 11, 23, 9, 0);
  it("is true for a day before today and false from today on", () => {
    expect(isPastDay({ start: local(22, 23, 59) }, now)).toBe(true);
    expect(isPastDay({ start: local(23) }, now)).toBe(false);
    expect(isPastDay({ start: local(24) }, now)).toBe(false);
  });
});

describe("defaultLogTimes", () => {
  it("starts at noon for a day with no time, and an hour without a usual length", () => {
    const t = defaultLogTimes({ start: local(20) }, null);
    expect(t.start.toISOString()).toBe(local(20, 12));
    expect(t.minutes).toBe(60);
  });
  it("keeps the event's own time and the routine's usual length", () => {
    const t = defaultLogTimes({ start: local(20, 17, 30) }, 95 * 60_000);
    expect(t.start.toISOString()).toBe(local(20, 17, 30));
    expect(t.minutes).toBe(95);
  });
});
