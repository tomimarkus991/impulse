import { describe, expect, it } from "@jest/globals";
import {
  applyPlannedDrafts,
  parsePlannedDrafts,
  plannedStylesText,
  withPlannedDraft,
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
