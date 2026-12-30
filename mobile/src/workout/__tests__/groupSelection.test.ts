import { describe, expect, it } from "@jest/globals";
import {
  canSaveAsGroup,
  groupChangeText,
  groupOverlapText,
  removeFromGroupText,
} from "../groupSelection";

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

describe("groupOverlapText", () => {
  it("one routine, one exercise: names it", () => {
    expect(groupOverlapText([{ title: "Push", exercises: ["Curl"] }])).toEqual({
      title: "Already in Push",
      message:
        "Push already has Curl. Your Curl will take the group's sets and targets, and leaves Push " +
        "if you remove the group from it.",
    });
  });
  it("one routine, several exercises", () => {
    expect(groupOverlapText([{ title: "Push", exercises: ["Curl", "Dips", "Clam"] }]).message).toBe(
      "Push already has Curl, Dips and Clam. Yours will take the group's sets and targets, and " +
        "leave Push if you remove the group from it."
    );
  });
  it("several routines: one line each", () => {
    expect(
      groupOverlapText([
        { title: "Push", exercises: ["Curl"] },
        { title: "Pull", exercises: ["Curl", "Dips"] },
      ])
    ).toEqual({
      title: "Already in 2 routines",
      message:
        "Push has Curl. Pull has Curl and Dips. Your rows will take the group's sets and targets, " +
        "and leave a routine if you remove the group from it.",
    });
  });
});

describe("removeFromGroupText", () => {
  it("names the routines the exercise also leaves", () => {
    expect(removeFromGroupText("Pull warm-up", ["Pull day", "Upper body", "Full body"])).toBe(
      "It leaves Pull warm-up, so it's gone from all 3 routines that use it: Pull day, Upper body and Full body."
    );
    expect(removeFromGroupText("Pull warm-up", ["Pull day"])).toBe(
      "It leaves Pull warm-up, so it's gone from Pull day too."
    );
  });

  it("asks nothing for a group in no routine", () => {
    expect(removeFromGroupText("Pull warm-up", [])).toBeNull();
  });
});
