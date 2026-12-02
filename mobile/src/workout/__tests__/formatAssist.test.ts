import { describe, expect, it } from "@jest/globals";
import { formatAssist, orderAssist } from "../formatAssist";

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
