import { describe, expect, it } from "@jest/globals";
import { settingsGrid } from "../settingsGrid";
import type { ProgressSet } from "../types";

const feet = { id: "feet", name: "Feet", type: "list" as const, options: [{ id: "bench", name: "Bench" }, { id: "chair", name: "Chair" }] };
const touch = { id: "touch", name: "Touch", type: "list" as const, options: [{ id: "nose", name: "Nose" }, { id: "chin", name: "Chin" }, { id: "neck", name: "Neck" }] };
const hold = (day: string, f: string, t: string, seconds: number): ProgressSet => ({
  setId: `${day}${f}${t}`, workoutId: day, exerciseId: "wall", startedAt: `${day}T08:00:00.000Z`, source: "app",
  segments: [{ kind: "full", side: "both", reps: null, seconds, loadKg: null, bands: [] }],
  settings: { feet: f, touch: t },
});

describe("settingsGrid", () => {
  it("is only for exactly 2 list settings", () => {
    expect(settingsGrid([], [feet])).toBeNull();
    expect(settingsGrid([], [feet, { id: "n", name: "N", type: "number", unit: "", step: 1, harder: "higher" }])).toBeNull();
  });

  it("fills each reached cell with its count and newest date, and marks the best", () => {
    const grid = settingsGrid(
      [hold("2025-12-01", "bench", "nose", 20), hold("2025-12-03", "bench", "nose", 25), hold("2025-12-05", "chair", "chin", 10), hold("2025-12-06", "bench", "neck", 30)],
      [feet, touch]
    )!;
    expect(grid.rows).toEqual(["Bench", "Chair"]);
    expect(grid.cols).toEqual(["Nose", "Chin", "Neck"]);
    expect(grid.cells).toContainEqual({ row: 0, col: 0, count: 2, lastAt: "2025-12-03T08:00:00.000Z" });
    expect(grid.best).toEqual({ row: 1, col: 1, text: "10 s" });
  });

  it("leaves out sets missing a value or with a removed option", () => {
    const grid = settingsGrid([hold("2025-12-01", "box", "nose", 20)], [feet, touch])!;
    expect(grid.cells).toEqual([]);
    expect(grid.best).toBeNull();
  });
});
