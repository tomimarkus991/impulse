import { describe, expect, it } from "@jest/globals";
import { recomputeTotals, totalKg } from "../totalKg";

describe("totalKg", () => {
  it("adds added load to bodyweight for bodyweight exercises", () => {
    expect(totalKg("bodyweight", 80, 14)).toBe(94);
  });

  it("is bodyweight alone when there is no added load", () => {
    expect(totalKg("bodyweight", 80, null)).toBe(80);
  });

  it("is null when bodyweight is unknown", () => {
    expect(totalKg("bodyweight", null, 14)).toBeNull();
  });

  it("is the held load for external exercises, ignoring bodyweight", () => {
    expect(totalKg("external", 80, 12)).toBe(12);
    expect(totalKg("external", 80, null)).toBeNull();
  });
});

describe("recomputeTotals", () => {
  it("recomputes only bodyweight-style segments with the new bodyweight", () => {
    const segments = [
      { id: "a", loadKg: 10, loadStyle: "bodyweight" as const },
      { id: "b", loadKg: 12, loadStyle: "external" as const },
    ];

    expect(recomputeTotals(segments, 75)).toEqual([{ id: "a", totalKg: 85 }]);
  });
});
