import { describe, expect, it } from "@jest/globals";
import type { SelectPreset } from "../../db/types";
import {
  canPin,
  filterPresets,
  MAX_PINNED,
  movePinned,
  nextPinnedPosition,
  nextPresetId,
  otherPresets,
  pinUpdates,
  pinnedPresets,
  visiblePresets,
} from "../presets";

const preset = (id: number, title: string, pinned = false, position = 0): SelectPreset => ({
  id,
  title,
  color: "#000000",
  locked: false,
  pinned,
  position,
  archived: false,
  emoji: null,
});

const presets = [
  preset(1, "Push", true, 2),
  preset(2, "Pull", true, 1),
  preset(3, "yoga"),
  preset(4, "Legs", true, 3),
  preset(5, "Cardio"),
];

describe("pinnedPresets / otherPresets", () => {
  it("orders pinned presets by position", () => {
    expect(pinnedPresets(presets).map(p => p.title)).toEqual(["Pull", "Push", "Legs"]);
  });

  it("orders the rest by title, ignoring case", () => {
    expect(otherPresets(presets).map(p => p.title)).toEqual(["Cardio", "yoga"]);
  });

  it("orders the rest by their dragged position before title", () => {
    const dragged = [preset(3, "yoga", false, 1), preset(5, "Cardio", false, 2)];
    expect(otherPresets(dragged).map(p => p.title)).toEqual(["yoga", "Cardio"]);
  });
});

describe("canPin", () => {
  it(`allows up to ${MAX_PINNED} pinned presets`, () => {
    expect(canPin(presets)).toBe(true);
    expect(canPin([...presets, preset(6, "Run", true, 4), preset(7, "Swim", true, 5)])).toBe(false);
  });
});

describe("nextPresetId / nextPinnedPosition", () => {
  it("continues after the highest existing values", () => {
    expect(nextPresetId(presets)).toBe(6);
    expect(nextPinnedPosition(presets)).toBe(4);
  });

  it("starts at 1 when empty", () => {
    expect(nextPresetId([])).toBe(1);
    expect(nextPinnedPosition([])).toBe(1);
  });
});

describe("movePinned", () => {
  it("swaps positions with the neighbour in the given direction", () => {
    expect(movePinned(presets, 1, -1)).toEqual([
      { id: 1, position: 1 },
      { id: 2, position: 2 },
    ]);
    expect(movePinned(presets, 1, 1)).toEqual([
      { id: 1, position: 3 },
      { id: 4, position: 2 },
    ]);
  });

  it("does nothing at the edges or for unpinned presets", () => {
    expect(movePinned(presets, 2, -1)).toEqual([]);
    expect(movePinned(presets, 4, 1)).toEqual([]);
    expect(movePinned(presets, 3, 1)).toEqual([]);
  });
});

describe("filterPresets", () => {
  it("matches titles case-insensitively and reports an exact match", () => {
    expect(filterPresets(presets, "pu").matches.map(p => p.title)).toEqual(["Pull", "Push"]);
    expect(filterPresets(presets, " push ").exactMatch).toBe(true);
    expect(filterPresets(presets, "pus").exactMatch).toBe(false);
  });

  it("returns everything for an empty query", () => {
    expect(filterPresets(presets, "  ").matches).toHaveLength(presets.length);
  });
});

describe("visiblePresets", () => {
  it("drops archived presets but keeps them for id allocation", () => {
    const presets = [
      {
        id: 1,
        title: "Push",
        color: "#000",
        locked: false,
        pinned: true,
        position: 1,
        archived: false,
        emoji: null,
      },
      {
        id: 9,
        title: "Old",
        color: "#000",
        locked: false,
        pinned: false,
        position: 0,
        archived: true,
        emoji: null,
      },
    ];

    expect(visiblePresets(presets).map(p => p.id)).toEqual([1]);
    expect(nextPresetId(presets)).toBe(10);
  });
});

describe("pinUpdates", () => {
  it("pins what sits before the divider, in that order, and unpins the rest", () => {
    expect(pinUpdates(presets, [4, 1, "others", 2, 3, 5])).toEqual([
      { id: 4, pinned: true, position: 1 },
      // Push was already second
      { id: 2, pinned: false, position: 1 },
      { id: 3, pinned: false, position: 2 },
      { id: 5, pinned: false, position: 3 },
    ]);
  });

  it(`keeps only ${MAX_PINNED} pinned; the ones past it drop to the others`, () => {
    const many = [1, 2, 3, 4, 5, 6].map(id => preset(id, `P${id}`, id <= MAX_PINNED, id));
    const updates = pinUpdates(many, [6, 1, 2, 3, 4, 5, "others"]);
    expect(updates.filter(u => u.pinned).map(u => u.id)).toEqual([6, 1, 2, 3, 4]);
    expect(updates).toContainEqual({ id: 5, pinned: false, position: 1 });
  });

  it("keeps the order of the others", () => {
    const dragged = [preset(3, "yoga", false, 1), preset(5, "Cardio", false, 2)];
    expect(pinUpdates(dragged, ["others", 5, 3])).toEqual([
      { id: 5, pinned: false, position: 1 },
      { id: 3, pinned: false, position: 2 },
    ]);
  });

  it("changes nothing when the order is the same", () => {
    const settled = [
      ...presets.filter(p => p.pinned),
      preset(5, "Cardio", false, 1),
      preset(3, "yoga", false, 2),
    ];
    expect(pinUpdates(settled, [2, 1, 4, "others", 5, 3])).toEqual([]);
  });
});
