import { describe, expect, it } from "@jest/globals";
import { canSaveAsGroup, groupChangeText } from "../groupSelection";

const r = (id: string, section = "accessory", groupId: string | null = null, presetId = 1) => ({
  id,
  section,
  groupId,
  presetId,
});

describe("canSaveAsGroup", () => {
  it("needs at least one selected row", () => expect(canSaveAsGroup([r("a")], [])).toBe(false));
  it("takes rows of one section", () =>
    expect(canSaveAsGroup([r("a"), r("b")], ["a", "b"])).toBe(true));
  it("refuses rows from two sections", () =>
    expect(canSaveAsGroup([r("a"), r("b", "main")], ["a", "b"])).toBe(false));
  it("refuses a row already in a group", () =>
    expect(canSaveAsGroup([r("a"), r("b", "accessory", "G")], ["a", "b"])).toBe(false));
  it("refuses rows from two routines", () =>
    expect(canSaveAsGroup([r("a"), r("b", "accessory", null, 2)], ["a", "b"])).toBe(false));
});

describe("groupChangeText", () => {
  it("names the routines when 2 or more share it", () =>
    expect(groupChangeText("Physio", 3)).toBe("Changes Physio in 3 routines"));
  it("names the group alone when only this routine has it", () =>
    expect(groupChangeText("Physio", 1)).toBe("Changes the Physio group"));
});
