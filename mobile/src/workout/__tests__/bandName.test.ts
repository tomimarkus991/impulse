import { describe, expect, it } from "@jest/globals";
import { joinBandName, shortBandName, splitBandName } from "../bandName";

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

describe("shortBandName", () => {
  it("drops the word band", () => expect(shortBandName("Red band 2")).toBe("Red 2"));
  it("ignores the casing of band", () => expect(shortBandName("Red BAND")).toBe("Red"));
  it("keeps the brand without a logo", () =>
    expect(shortBandName("Gornation band 2")).toBe("Gornation 2"));
  it("drops the brand when its logo is shown", () =>
    expect(shortBandName("Gornation band 2", "Gornation")).toBe("2"));
  it("matches the brand in any casing", () =>
    expect(shortBandName("gornation band 2", "Gornation")).toBe("2"));
  it("keeps band inside another word", () =>
    expect(shortBandName("Headband 3")).toBe("Headband 3"));
  it("collapses the spaces left behind", () =>
    expect(shortBandName("  Red   band   2 ")).toBe("Red 2"));
  it("keeps the original name when only band is left", () =>
    expect(shortBandName("Band")).toBe("Band"));
  it("keeps the name without band when only the brand is left", () =>
    expect(shortBandName("Gornation band", "Gornation")).toBe("Gornation"));
});
