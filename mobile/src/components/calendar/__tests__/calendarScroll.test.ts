import { describe, expect, it } from "@jest/globals";
import { isAtBottom, isInLastWeek } from "../calendarScroll";

describe("isAtBottom", () => {
  it("is true at the end of a list taller than the screen", () => {
    expect(isAtBottom(1000, 600, 1600)).toBe(true);
  });
  it("counts a little short of the end as the bottom", () => {
    expect(isAtBottom(960, 600, 1600)).toBe(true);
    expect(isAtBottom(900, 600, 1600)).toBe(false);
  });
  it("is false at the top and for a list that fits on screen", () => {
    expect(isAtBottom(0, 600, 1600)).toBe(false);
    expect(isAtBottom(0, 600, 500)).toBe(false);
  });
});

describe("isInLastWeek", () => {
  // December 2026's grid ends with the row Sun 27 Dec – Sat 2 Jan
  const december = new Date(2026, 11, 1);
  it("is true for days in the month's last row, the next month's days in it included", () => {
    expect(isInLastWeek(new Date(2026, 11, 27, 18), december)).toBe(true);
    expect(isInLastWeek(new Date(2026, 11, 31), december)).toBe(true);
    expect(isInLastWeek(new Date(2027, 0, 2), december)).toBe(true);
  });
  it("is false for days in earlier rows", () => {
    expect(isInLastWeek(new Date(2026, 11, 26, 23), december)).toBe(false);
    expect(isInLastWeek(new Date(2026, 11, 1), december)).toBe(false);
  });
});
