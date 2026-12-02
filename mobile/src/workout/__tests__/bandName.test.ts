import { describe, expect, it } from "@jest/globals";
import { joinBandName, splitBandName } from "../bandName";

describe("joinBandName", () => {
  it("puts the suffix after the name", () =>
    expect(joinBandName(" Medium ", "band")).toBe("Medium band"));
  it("keeps a changed suffix", () => expect(joinBandName("Medium", "loop")).toBe("Medium loop"));
  it("saves just the name when the suffix is empty", () =>
    expect(joinBandName("Medium", " ")).toBe("Medium"));
  it("does not repeat a suffix the name already ends with", () =>
    expect(joinBandName("Medium band", "band")).toBe("Medium band"));
  it("is empty without a name", () => expect(joinBandName("  ", "band")).toBe(""));
});

describe("splitBandName", () => {
  it("splits a trailing band off", () =>
    expect(splitBandName("Medium band")).toEqual({ name: "Medium", suffix: "band" }));
  it("keeps the casing of the suffix", () =>
    expect(splitBandName("Red Band")).toEqual({ name: "Red", suffix: "Band" }));
  it("leaves names without the ending whole, with an empty suffix", () =>
    expect(splitBandName("Band 3B")).toEqual({ name: "Band 3B", suffix: "" }));
  it("does not split band out of another word", () =>
    expect(splitBandName("headband")).toEqual({ name: "headband", suffix: "" }));
});
