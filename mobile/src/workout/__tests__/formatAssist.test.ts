import { describe, expect, it } from "@jest/globals";
import { combinedAssist, formatAssist, orderAssist } from "../formatAssist";

describe("formatAssist", () => {
  it("shows a range with an en dash", () => {
    expect(formatAssist(10, 15)).toBe("10–15 kg");
  });

  it("shows one number when only the low end is set", () => {
    expect(formatAssist(10, null)).toBe("10 kg");
  });

  it("shows one number when only the high end is set", () => {
    expect(formatAssist(null, 15)).toBe("15 kg");
  });

  it("shows one number when both ends are equal", () => {
    expect(formatAssist(12.5, 12.5)).toBe("12.5 kg");
  });

  it("is null when neither end is set", () => {
    expect(formatAssist(null, null)).toBeNull();
  });
});

describe("orderAssist", () => {
  it("swaps a reversed range", () => {
    expect(orderAssist(15, 10)).toEqual({ assistKg: 10, assistKgMax: 15 });
  });

  it("keeps an ordered range", () => {
    expect(orderAssist(10, 15)).toEqual({ assistKg: 10, assistKgMax: 15 });
  });

  it("keeps a single end where it was typed", () => {
    expect(orderAssist(null, 15)).toEqual({ assistKg: null, assistKgMax: 15 });
  });
});

describe("combinedAssist", () => {
  it("adds the low ends and the high ends", () => {
    expect(
      combinedAssist([
        { assistKg: 5, assistKgMax: 10 },
        { assistKg: 10, assistKgMax: 15 },
      ])
    ).toEqual({ min: 15, max: 25 });
  });

  it("counts a one-ended rating as both ends", () => {
    expect(
      combinedAssist([
        { assistKg: 10, assistKgMax: null },
        { assistKg: null, assistKgMax: 5 },
      ])
    ).toEqual({ min: 15, max: 15 });
  });

  it("leaves out unrated bands, and is null when none is rated", () => {
    expect(
      combinedAssist([
        { assistKg: 5, assistKgMax: 10 },
        { assistKg: null, assistKgMax: null },
      ])
    ).toEqual({ min: 5, max: 10 });
    expect(combinedAssist([{ assistKg: null, assistKgMax: null }])).toBeNull();
  });
});
