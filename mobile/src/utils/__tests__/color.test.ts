import { describe, expect, it } from "@jest/globals";
import { lighten, shiftHue } from "../color";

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
