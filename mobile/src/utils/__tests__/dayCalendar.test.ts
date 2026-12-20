import { describe, expect, it } from "@jest/globals";
import { dayTone, monthWeeks } from "../dayCalendar";

const d = (y: number, m: number, day: number) => new Date(y, m - 1, day);

describe("monthWeeks", () => {
  it("lays December 2026 out in Monday weeks, padded with the months around it", () => {
    const weeks = monthWeeks(d(2026, 12, 20));
    expect(weeks).toHaveLength(5);
    expect(weeks.every(w => w.length === 7)).toBe(true);
    expect(weeks[0][0]).toEqual(d(2026, 11, 30));
    expect(weeks[0][1]).toEqual(d(2026, 12, 1));
    expect(weeks[4][6]).toEqual(d(2027, 1, 3));
  });

  it("gives six weeks when the month needs them", () => {
    // November 2026 starts on a Sunday
    const weeks = monthWeeks(d(2026, 11, 1));
    expect(weeks).toHaveLength(6);
    expect(weeks[0][6]).toEqual(d(2026, 11, 1));
  });
});

describe("dayTone", () => {
  const month = d(2026, 12, 1);
  const today = d(2026, 12, 20);

  it("marks today", () => {
    expect(dayTone(d(2026, 12, 20), month, today)).toBe("today");
  });

  it("disables days after today, also in the next month", () => {
    expect(dayTone(d(2026, 12, 21), month, today)).toBe("future");
    expect(dayTone(d(2027, 1, 2), month, today)).toBe("future");
  });

  it("dims past days outside the month shown", () => {
    expect(dayTone(d(2026, 11, 30), month, today)).toBe("outside");
  });

  it("leaves other past days in the month plain", () => {
    expect(dayTone(d(2026, 12, 3), month, today)).toBe("plain");
  });

  it("disables days after an earlier last day, today included", () => {
    const max = d(2026, 12, 10);
    expect(dayTone(d(2026, 12, 10), month, today, max)).toBe("plain");
    expect(dayTone(d(2026, 12, 11), month, today, max)).toBe("future");
    expect(dayTone(d(2026, 12, 20), month, today, max)).toBe("future");
  });
});
