import { describe, expect, it } from "@jest/globals";
import { fitTitle } from "../PillTitle";

describe("fitTitle", () => {
  it("leaves a title whose words fit alone", () => {
    expect(fitTitle(40, 48)).toEqual({ scale: 1, hyphens: false });
  });
  it("shrinks when the widest word is a letter or so too wide", () => {
    expect(fitTitle(52, 48)).toEqual({ scale: 48 / 52, hyphens: false });
  });
  it("hyphenates a word far too wide, at full size", () => {
    expect(fitTitle(70, 48)).toEqual({ scale: 1, hyphens: true });
  });
});
