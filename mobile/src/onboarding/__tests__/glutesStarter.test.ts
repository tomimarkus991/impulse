import { describe, expect, it } from "@jest/globals";
import seed from "../../db/seed/exercises.json";
import { glutesStarter } from "../glutesStarter";

describe("glutesStarter", () => {
  it("gives bodyweight glute moves away from the gym", () => {
    expect(glutesStarter("home")).toEqual([
      { name: "Glute bridge", section: "main", sets: 3 },
      { name: "Single leg hip thrust", section: "main", sets: 3 },
      { name: "Step-up", section: "main", sets: 3 },
      { name: "Glute Kickback", section: "accessory", sets: 2 },
    ]);
  });

  it("gives the home moves for both, or when the place was skipped", () => {
    expect(glutesStarter("both")).toEqual(glutesStarter("home"));
    expect(glutesStarter(null)).toEqual(glutesStarter("home"));
  });

  it("gives machine and barbell moves at the gym", () => {
    expect(glutesStarter("gym")).toEqual([
      { name: "Hip thrust", section: "main", sets: 3 },
      { name: "Leg Press", section: "main", sets: 3 },
      { name: "Step-up", section: "main", sets: 3 },
      { name: "One-Legged Cable Kickback", section: "accessory", sets: 2 },
    ]);
  });

  it("names only exercises in the library", () => {
    const names = new Set(seed.map(e => e.name));
    for (const place of ["home", "gym"] as const) {
      for (const { name } of glutesStarter(place)) expect(names.has(name)).toBe(true);
    }
  });
});
