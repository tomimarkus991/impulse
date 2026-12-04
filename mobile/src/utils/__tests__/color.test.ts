import { describe, expect, it } from "@jest/globals";
import { lighten } from "../color";

describe("lighten", () => {
  it("mixes a colour toward white", () => {
    expect(lighten("#000000", 0.5)).toBe("#808080");
    expect(lighten("#1E3A8A")).toBe("#8393bf");
  });

  it("leaves an unreadable colour as it is", () => {
    expect(lighten("nope")).toBe("nope");
  });
});
