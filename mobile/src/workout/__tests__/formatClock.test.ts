import { describe, expect, it } from "@jest/globals";
import { formatClock } from "../formatClock";

describe("formatClock", () => {
  it("shows minutes and seconds under an hour", () => {
    expect(formatClock(42_000)).toBe("0:42");
    expect(formatClock((12 * 60 + 4) * 1000 + 999)).toBe("12:04");
  });
  it("adds hours from an hour on", () => {
    expect(formatClock((3600 + 2 * 60 + 9) * 1000)).toBe("1:02:09");
  });
  it("never goes negative", () => {
    expect(formatClock(-5000)).toBe("0:00");
  });
});
