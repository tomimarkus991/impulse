import { describe, expect, it } from "@jest/globals";
import { exerciseSettings } from "../exerciseSettings";

const BELT = "e7c8f064-b3e7-47ad-8e44-05d800fdae54";
const WALL = "60152e55-3887-4fa2-ac42-7cd1518496fc";

describe("exerciseSettings", () => {
  it("uses the library's when the exercise has none of its own", () => {
    expect(exerciseSettings({ id: BELT, settings: null })).toEqual([
      { id: "notch", name: "Notch", type: "number", unit: "notch", step: 1, harder: "higher" },
    ]);
    expect(exerciseSettings({ id: WALL, settings: null }).map(s => s.name)).toEqual(["Feet", "Touch"]);
  });
  it("uses the exercise's own, and [] keeps the library's removed", () => {
    const own = [{ id: "cm", name: "Feet", type: "number", unit: "cm", step: 5, harder: "lower" }];
    expect(exerciseSettings({ id: WALL, settings: JSON.stringify(own) })).toEqual(own);
    expect(exerciseSettings({ id: WALL, settings: "[]" })).toEqual([]);
  });
  it("has none for an exercise the library doesn't know", () => {
    expect(exerciseSettings({ id: "mine", settings: null })).toEqual([]);
  });
});
