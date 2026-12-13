import { describe, expect, it } from "@jest/globals";
import type { SelectPreset } from "../../db/types";
import { travelSuggestions } from "../travelSuggestions";

const preset = (id: number, title: string, pinned = false, position = id) =>
  ({ id, title, color: "#fff", locked: false, pinned, position, archived: false }) as SelectPreset;
const exercise = (id: string, equipment: string, loadStyle = "bodyweight", archived = false) => ({
  id,
  name: id,
  loadStyle,
  archived,
  muscles: null,
  gluteParts: null,
  equipment,
  level: null,
  instructions: null,
});
const item = (presetId: number, exerciseId: string) => ({ presetId, exerciseId });

const exercises = [
  exercise("my-pushup", "bodyweight"),
  exercise("my-squat", "bodyweight"),
  exercise("my-weighted-dip", "bodyweight", "external"),
  exercise("my-curl", "dumbbell"),
];

describe("travelSuggestions", () => {
  it("lists presets whose every exercise needs no equipment, pinned first", () => {
    const presets = [
      preset(1, "Gym"),
      preset(2, "Hotel"),
      preset(3, "Legs"),
      preset(4, "Rest", true),
    ];
    const items = [
      item(1, "my-pushup"),
      item(1, "my-curl"),
      item(2, "my-pushup"),
      item(3, "my-squat"),
      item(4, "my-squat"),
    ];
    const pinnedLegs = [...presets.slice(0, 2), preset(3, "Legs", true), presets[3]];
    expect(travelSuggestions(pinnedLegs, items, exercises).map(s => s.title)).toEqual([
      "Legs",
      "Hotel",
    ]);
  });

  it("leaves out empty presets and ones with a loaded exercise", () => {
    const presets = [preset(1, "Empty"), preset(2, "Dips")];
    const s = travelSuggestions(presets, [item(2, "my-weighted-dip")], exercises);
    expect(s.every(x => x.kind === "exercise")).toBe(true);
  });

  it("falls back to bodyweight exercises by name, at most 3", () => {
    const more = [
      ...exercises,
      exercise("a-plank", "body only"),
      exercise("z-lunge", "bodyweight"),
    ];
    expect(travelSuggestions([], [], more).map(s => s.title)).toEqual([
      "a-plank",
      "my-pushup",
      "my-squat",
    ]);
  });
});
