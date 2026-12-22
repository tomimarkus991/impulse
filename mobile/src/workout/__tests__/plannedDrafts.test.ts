import { describe, expect, it } from "@jest/globals";
import {
  applyPlannedDrafts,
  parsePlannedDrafts,
  plannedSettingsAt,
  plannedStylesText,
  withPlannedDraft,
  withPlannedSettings,
} from "../plannedDrafts";
import type { SetDraft } from "../types";

const set = (reps: number, loadKg: number | null = null): SetDraft => ({
  warmup: false,
  segments: [{ kind: "full", side: "both", reps, seconds: null, loadKg, bands: [] }],
});

describe("plannedDrafts", () => {
  it("reads nothing from null or broken text", () => {
    expect(parsePlannedDrafts(null)).toEqual([]);
    expect(parsePlannedDrafts("{oops")).toEqual([]);
    expect(parsePlannedDrafts('[null, {"warmup":false}]')).toEqual([null, null]);
  });

  it("stores a row's change, padding earlier rows with null", () => {
    const text = withPlannedDraft(null, 2, set(5, 2.5));
    expect(parsePlannedDrafts(text)).toEqual([null, null, set(5, 2.5)]);
    expect(parsePlannedDrafts(withPlannedDraft(text, 0, set(6)))).toEqual([
      set(6),
      null,
      set(5, 2.5),
    ]);
  });

  it("puts changed rows in place of their ghosts and keeps the rest", () => {
    const ghosts = [set(8), set(8), null];
    const text = withPlannedDraft(withPlannedDraft(null, 1, set(6, 5)), 2, set(4));
    expect(applyPlannedDrafts(ghosts, text)).toEqual([set(8), set(6, 5), set(4)]);
    // A change past the planned rows (after − Set) is ignored
    expect(applyPlannedDrafts([set(8)], text)).toEqual([set(8)]);
  });

  it("never lets a warm-up take a work set's row", () => {
    const text = withPlannedDraft(null, 0, { ...set(5), warmup: true });
    expect(applyPlannedDrafts([set(8), set(8)], text)).toEqual([set(8), set(8)]);
  });

  describe("planned styles", () => {
    const text = plannedStylesText(2, ["explosive"]);

    it("gives every planned row, and the rows after them, that style", () => {
      expect(applyPlannedDrafts([set(8), set(8), set(8)], text)).toEqual([
        { ...set(8), style: ["explosive"] },
        { ...set(8), style: ["explosive"] },
        { ...set(8), style: ["explosive"] },
      ]);
      // No ghost, nothing to style
      expect(applyPlannedDrafts([null], text)).toEqual([null]);
    });

    it("is not a changed row", () => {
      expect(parsePlannedDrafts(text)).toEqual([null, null]);
    });

    it("stays on the other rows when one row is changed", () => {
      const changed = withPlannedDraft(text, 0, set(5));
      expect(applyPlannedDrafts([set(8), set(8)], changed)).toEqual([
        set(5),
        { ...set(8), style: ["explosive"] },
      ]);
    });

    it("is nothing without styles", () => {
      expect(plannedStylesText(3, [])).toBeNull();
    });
  });
});

describe("planned settings", () => {
  it("sets every row from `from` on, keeping drafts and styles, and carries on", () => {
    const start = JSON.stringify([null, set(6), { style: ["explosive"] }]);
    const text = withPlannedSettings(start, 1, 4, { notch: 8 });
    const ghosts = [set(5), set(5), set(5), set(5), set(5)];
    expect(applyPlannedDrafts(ghosts, text)).toEqual([
      set(5),
      { ...set(6), settings: { notch: 8 } },
      { ...set(5), style: ["explosive"], settings: { notch: 8 } },
      { ...set(5), style: ["explosive"], settings: { notch: 8 } },
      // Past the list: the last entry's style and settings carry on
      { ...set(5), style: ["explosive"], settings: { notch: 8 } },
    ]);
  });

  it("gives rows without their own settings the start values", () => {
    expect(applyPlannedDrafts([set(5), null], null, { feet: "chair" })).toEqual([
      { ...set(5), settings: { feet: "chair" } },
      null,
    ]);
    const edited = withPlannedDraft(null, 0, { ...set(7), settings: { feet: "step" } });
    expect(applyPlannedDrafts([set(5)], edited, { feet: "chair" })[0]).toEqual({
      ...set(7),
      settings: { feet: "step" },
    });
  });

  it("fills the gap before an edited far row with the carried style and settings", () => {
    const start = JSON.stringify([{ style: ["explosive"], settings: { notch: 3 } }]);
    const text = withPlannedDraft(start, 2, set(9));
    expect(applyPlannedDrafts([set(5), set(5), set(5), set(5)], text)).toEqual([
      { ...set(5), style: ["explosive"], settings: { notch: 3 } },
      { ...set(5), style: ["explosive"], settings: { notch: 3 } },
      set(9),
      set(5),
    ]);
  });

  it("keeps settings-only rows when another row is edited", () => {
    const text = withPlannedDraft(withPlannedSettings(null, 0, 2, { notch: 3 }), 0, set(9));
    expect(applyPlannedDrafts([set(5), set(5)], text)).toEqual([
      set(9),
      { ...set(5), settings: { notch: 3 } },
    ]);
  });

  it("changes nothing for an exercise without settings", () => {
    expect(applyPlannedDrafts([set(5)], null)).toEqual([set(5)]);
  });

  it("reads a row's stored settings even with no ghost, carrying on past the list", () => {
    const text = withPlannedSettings(null, 0, 1, { notch: 2 });
    // A first-ever exercise has null ghosts or none: the strip still reads what was set
    expect(applyPlannedDrafts([null], text)).toEqual([null]);
    expect(plannedSettingsAt(text, 0)).toEqual({ notch: 2 });
    expect(plannedSettingsAt(text, 3)).toEqual({ notch: 2 });
    expect(plannedSettingsAt(null, 0)).toBeNull();
    expect(plannedSettingsAt(withPlannedDraft(null, 0, { ...set(7), settings: { notch: 5 } }), 0)).toEqual({ notch: 5 });
  });
});
