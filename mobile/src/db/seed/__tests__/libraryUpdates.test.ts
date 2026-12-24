import { describe, expect, it } from "@jest/globals";
import { planLibraryUpdates } from "../libraryUpdates";

const lib = {
  id: "a",
  name: "Belt Squat",
  kind: "reps",
  perSide: false,
  loadStyle: "external",
  pattern: "squat",
  areas: ["legs"],
};
const row = { ...lib, areas: JSON.stringify(lib.areas) };

describe("planLibraryUpdates", () => {
  it("skips rows that already match the library", () => {
    expect(planLibraryUpdates([lib], [row])).toEqual([]);
  });

  it("returns the library's columns for a row that differs", () => {
    const old = { ...row, name: "Weighted Squat", perSide: true, areas: "[]" };
    expect(planLibraryUpdates([lib], [old])).toEqual([row]);
  });

  it("ignores library exercises the phone doesn't have and phone rows outside the library", () => {
    const personal = { ...row, id: "mine", name: "My squat" };
    expect(planLibraryUpdates([lib, { ...lib, id: "deleted" }], [personal])).toEqual([]);
  });
});
