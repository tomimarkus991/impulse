import { describe, expect, it } from "@jest/globals";
import { fitTitle } from "../PillTitle";

describe("fitTitle", () => {
  it("leaves a title whose words fit alone", () => {
    expect(fitTitle(40, 48)).toEqual({ scale: 1, hyphens: false });
  });
  it("shrinks when the widest word is a letter or so too wide", () => {
    expect(fitTitle(52, 48)).toEqual({ scale: 48 / 52, hyphens: false });
  });
  it("shrinks a long word like handstand whole instead of breaking it", () => {
    expect(fitTitle(70, 48)).toEqual({ scale: 48 / 70, hyphens: false });
  });
  it("hyphenates only a word too wide even at the smallest size", () => {
    expect(fitTitle(100, 48)).toEqual({ scale: 0.5, hyphens: true });
  });
});
