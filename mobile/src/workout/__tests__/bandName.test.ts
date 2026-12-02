import { describe, expect, it } from "@jest/globals";
import { bandName, needsBandSuffix } from "../bandName";

describe("bandName", () => {
  it("adds band to a bare name", () => expect(bandName(" medium ")).toBe("medium band"));
  it("keeps names that already say band", () => {
    expect(bandName("Medium band")).toBe("Medium band");
    expect(bandName("Band 3B")).toBe("Band 3B");
    expect(bandName("Gornation bands")).toBe("Gornation bands");
  });
  it("does not match band inside another word", () =>
    expect(bandName("headband")).toBe("headband band"));
  it("leaves an empty name empty", () => expect(bandName("  ")).toBe(""));
  it("says when the suffix is shown", () => {
    expect(needsBandSuffix("medium")).toBe(true);
    expect(needsBandSuffix("medium band")).toBe(false);
    expect(needsBandSuffix("")).toBe(false);
  });
});
