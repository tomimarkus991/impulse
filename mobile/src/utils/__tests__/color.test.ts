import { describe, expect, it } from "@jest/globals";
import { isLight, lighten, rgbOf, shiftHue } from "../color";

describe("lighten", () => {
  it("mixes a colour toward white", () => {
    expect(lighten("#000000", 0.5)).toBe("#808080");
    expect(lighten("#1E3A8A")).toBe("#8393bf");
  });

  it("leaves an unreadable colour as it is", () => {
    expect(lighten("nope")).toBe("nope");
  });
});

describe("shiftHue", () => {
  it("turns the hue and keeps the rest", () => {
    expect(shiftHue("#ff0000", 120)).toBe("#00ff00");
    expect(shiftHue("#ff0000", -120)).toBe("#0000ff");
    expect(shiftHue("#1e3a8a", 0)).toBe("#1e3a8a");
  });
  it("leaves a grey and a bad colour as they are", () => {
    expect(shiftHue("#808080", 40)).toBe("#808080");
    expect(shiftHue("nope", 40)).toBe("nope");
  });
});

describe("rgbOf", () => {
  it("gives r,g,b of a hex colour and null for anything else", () => {
    expect(rgbOf("#0A84FF")).toBe("10,132,255");
    expect(rgbOf("white")).toBeNull();
  });
});

describe("isLight", () => {
  it("is true for white and false for routine colours", () => {
    expect(isLight("#FFFFFF")).toBe(true);
    expect(isLight("#0A84FF")).toBe(false);
    expect(isLight("#166534")).toBe(false);
  });
});
