import { describe, expect, it } from "@jest/globals";
import { AREA_LABEL, MUSCLE_LABEL, SECTION_HELP, SECTIONS } from "../labels";

describe("SECTION_HELP", () => {
  it("has a line for every section", () => {
    for (const section of SECTIONS) expect(SECTION_HELP[section]).toMatch(/\S/);
  });
});

describe("body labels", () => {
  it("never give a joint and a muscle the same name", () => {
    // Body's Watch out list shows both kinds together, so a shared name reads as a duplicate
    const muscles = new Set(Object.values(MUSCLE_LABEL).map(l => l.toLowerCase()));
    for (const label of Object.values(AREA_LABEL))
      expect([label, muscles.has(label.toLowerCase())]).toEqual([label, false]);
  });

  it("name the joint and the muscle near the neck and lower back apart", () => {
    expect(AREA_LABEL.lower_back).toBe("Lower back");
    expect(MUSCLE_LABEL.lower_back).toBe("Lower back muscles");
    expect(AREA_LABEL.trapezius_neck).toBe("Neck");
    expect(MUSCLE_LABEL.traps).toBe("Traps");
  });
});
