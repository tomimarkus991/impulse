import { describe, expect, it } from "@jest/globals";
import { isAtBottom } from "../calendarScroll";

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
