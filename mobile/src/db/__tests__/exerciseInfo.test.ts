import { describe, expect, it } from "@jest/globals";
import { equipmentGroup } from "../../workout/exerciseFilter";
import { exerciseInfo } from "../exerciseInfo";

// A library exercise: EZ-bar pullover, chest with abs, shoulders and triceps helping
const LIB_ID = "29740ac3-5ae0-5232-82f1-4f423c3d82f4";
const row = (over: object = {}) => ({
  id: LIB_ID,
  muscles: null,
  gluteParts: null,
  equipment: null,
  level: null,
  instructions: null,
  progressions: null,
  loadStepKg: null,
  timeStepSec: null,
  ...over,
});

describe("exerciseInfo", () => {
  it("uses the library's details where the exercise has none of its own", () => {
    const info = exerciseInfo(row());
    expect(info.muscles.primary).toEqual(["chest"]);
    expect(info.equipment).toBe("e-z curl bar");
    expect(info.level).toBe("intermediate");
  });

  it("prefers the exercise's own details, field by field", () => {
    const info = exerciseInfo(
      row({ muscles: '{"primary":["lats"],"secondary":[]}', equipment: "dumbbell" })
    );
    expect(info.muscles).toEqual({ primary: ["lats"], secondary: [] });
    expect(info.equipment).toBe("dumbbell");
    expect(info.level).toBe("intermediate");
  });

  it("gives an exercise made in the app empty details until it has its own", () => {
    const info = exerciseInfo(row({ id: "mine" }));
    expect(info.muscles).toEqual({ primary: [], secondary: [] });
    expect(info.equipment).toBeNull();
    expect(info.mistakes).toEqual([]);
  });

  it("takes mistakes and benefits from the library", () => {
    const pullUp = exerciseInfo(row({ id: "9b41d6e8-b97a-4ce0-8553-d35f21b20e7e" }));
    expect(pullUp.mistakes.length).toBeGreaterThan(0);
    expect(pullUp.benefits.length).toBeGreaterThan(0);
    expect(pullUp.level).toBe("intermediate");
  });
});

describe("equipmentGroup", () => {
  it("passes a stored group through and groups the library's names", () => {
    expect(equipmentGroup("kettlebell")).toBe("kettlebell");
    expect(equipmentGroup("kettlebells")).toBe("kettlebell");
    expect(equipmentGroup("e-z curl bar")).toBe("barbell");
  });
});
