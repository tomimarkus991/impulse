import { describe, expect, it } from "@jest/globals";
import { numberIn, rollDirection } from "../rollDirection";

describe("numberIn", () => {
  it("reads the first number of a label", () => {
    expect(numberIn("12")).toBe(12);
    expect(numberIn("+14 kg")).toBe(14);
    expect(numberIn("8 s")).toBe(8);
    expect(numberIn("72,5")).toBe(72.5);
  });

  it("is NaN without a number", () => {
    expect(numberIn("—")).toBeNaN();
  });
});

describe("rollDirection", () => {
  it("rolls one way up and the other way down", () => {
    expect(rollDirection("8", "9")).toBe(1);
    expect(rollDirection("10", "9")).toBe(-1);
  });

  it("treats no number as zero", () => {
    expect(rollDirection("—", "1 s")).toBe(1);
    expect(rollDirection("1 s", "—")).toBe(-1);
  });
});
