import { describe, expect, it } from "@jest/globals";
import {
  dayTone,
  firstYear,
  monthIsFuture,
  monthPick,
  monthWeeks,
  pageEndFor,
  yearPage,
} from "../dayCalendar";

const d = (y: number, m: number, day: number, h = 0) => new Date(y, m - 1, day, h);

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

describe("yearPage", () => {
  it("gives the 12 years ending at the page's last year", () => {
    expect(yearPage(2026)).toEqual([
      2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026,
    ]);
  });
});

describe("pageEndFor", () => {
  it("puts a year on the page counted back in twelves from this year", () => {
    expect(pageEndFor(2024, 2026)).toBe(2026);
    expect(pageEndFor(2015, 2026)).toBe(2026);
    expect(pageEndFor(2014, 2026)).toBe(2014);
    expect(pageEndFor(2003, 2026)).toBe(2014);
    expect(pageEndFor(2002, 2026)).toBe(2002);
  });
});

describe("firstYear", () => {
  it("goes back 11 years, so the first page is full", () => {
    expect(firstYear(2026)).toBe(2015);
  });

  it("goes back further when there is older data", () => {
    expect(firstYear(2026, 2009)).toBe(2009);
    expect(firstYear(2026, 2020)).toBe(2015);
  });
});

describe("monthIsFuture", () => {
  it("is true for months after the one holding max", () => {
    const max = d(2026, 12, 20);
    expect(monthIsFuture(2026, 11, max)).toBe(false);
    expect(monthIsFuture(2027, 0, max)).toBe(true);
    const mid = d(2026, 6, 1);
    expect(monthIsFuture(2026, 5, mid)).toBe(false);
    expect(monthIsFuture(2026, 6, mid)).toBe(true);
  });
});

describe("monthPick", () => {
  it("picks the 1st of a month you move to", () => {
    expect(monthPick(d(2022, 1, 1), d(2026, 12, 20))).toEqual(d(2022, 1, 1));
  });

  it("picks max (today) when you come back to its month", () => {
    expect(monthPick(d(2026, 12, 1), d(2026, 12, 20, 14))).toEqual(d(2026, 12, 20));
  });
});
