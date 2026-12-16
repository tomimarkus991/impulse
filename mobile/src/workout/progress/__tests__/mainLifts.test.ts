import { describe, expect, it } from "@jest/globals";
import { mainLifts } from "../mainLifts";
import type { ProgressSet } from "../types";

const set = (
  exerciseId: string,
  day: string,
  section: ProgressSet["section"],
  source: ProgressSet["source"] = "app"
): ProgressSet => ({
  setId: `${exerciseId}-${day}`,
  workoutId: `w-${day}`,
  exerciseId,
  startedAt: `${day}T08:00:00.000Z`,
  source,
  section,
  segments: [],
});

describe("mainLifts", () => {
  it("counts an exercise whose newest app workout had it in main", () => {
    expect(mainLifts([set("pull", "2025-03-01", "main")])).toEqual(new Set(["pull"]));
  });

  it("lets the newest app workout decide", () => {
    const sets = [set("dip", "2025-03-01", "main"), set("dip", "2025-03-08", "accessory")];
    expect(mainLifts(sets).has("dip")).toBe(false);
    const back = [...sets, set("dip", "2025-03-15", "main")];
    expect(mainLifts(back).has("dip")).toBe(true);
  });

  it("ignores Notion, calendar and log workouts", () => {
    const sets = [
      set("fold", "2025-03-01", "main", "notion"),
      set("hang", "2025-03-01", "main", "log"),
    ];
    expect(mainLifts(sets).size).toBe(0);
  });
});
