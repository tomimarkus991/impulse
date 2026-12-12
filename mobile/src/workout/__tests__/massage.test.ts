import { describe, expect, it } from "@jest/globals";
import { MUSCLES } from "../../db/types";
import {
  AREA_GROUPS,
  AREA_GROUP_LABEL,
  groupSpots,
  isGroupOn,
  massageWarns,
  toggleGroup,
} from "../massage";
import type { PainEntry } from "../pain";

const spot = (part: string, side: "left" | "right" | null = null): PainEntry =>
  ({ kind: "muscle", part, side, score: 0 }) as PainEntry;
const parts = (spots: PainEntry[]) => spots.map(s => `${s.kind}:${s.part}`);

describe("area groups", () => {
  it("has the groups asked for, labelled", () => {
    for (const g of ["upper_back", "lower_back", "legs", "shoulders", "arms", "full_body"] as const)
      expect(AREA_GROUPS).toContain(g);
    expect(AREA_GROUP_LABEL.upper_back).toBe("Upper back");
    expect(AREA_GROUP_LABEL.full_body).toBe("Full body");
  });
  it("maps each group to known spots with no side and score 0", () => {
    expect(parts(groupSpots("upper_back"))).toEqual([
      "muscle:lats",
      "muscle:upper_back",
      "muscle:traps",
    ]);
    expect(parts(groupSpots("arms"))).toEqual([
      "muscle:biceps",
      "muscle:triceps",
      "muscle:forearms",
    ]);
    expect(parts(groupSpots("neck"))).toEqual(["joint:trapezius_neck"]);
    expect(parts(groupSpots("core"))).toEqual(["muscle:abs", "muscle:obliques"]);
    expect(AREA_GROUP_LABEL.core).toBe("Core");
    expect(groupSpots("legs").every(s => s.side === null && s.score === 0)).toBe(true);
  });
  it("makes full body every muscle", () => {
    expect(parts(groupSpots("full_body"))).toEqual(MUSCLES.map(m => `muscle:${m}`));
  });
});

describe("isGroupOn", () => {
  it("is on only when every spot of the group is picked, on any side", () => {
    expect(isGroupOn([spot("lats"), spot("upper_back")], "upper_back")).toBe(false);
    expect(isGroupOn([spot("lats"), spot("upper_back", "left"), spot("traps")], "upper_back")).toBe(
      true
    );
    expect(isGroupOn([], "upper_back")).toBe(false);
  });
});

describe("toggleGroup", () => {
  it("adds the missing spots and keeps the ones already picked", () => {
    const next = toggleGroup([spot("chest"), spot("lats", "left")], "upper_back");
    expect(parts(next)).toEqual([
      "muscle:chest",
      "muscle:lats",
      "muscle:upper_back",
      "muscle:traps",
    ]);
    expect(next[1].side).toBe("left");
  });
  it("takes every spot of the group off, any side, when it is on", () => {
    const on = toggleGroup([spot("chest")], "upper_back");
    expect(parts(toggleGroup(on, "upper_back"))).toEqual(["muscle:chest"]);
  });
  it("turning a group off takes its spots out of other groups too", () => {
    const all = toggleGroup([], "full_body");
    expect(isGroupOn(all, "legs")).toBe(true);
    expect(isGroupOn(toggleGroup(all, "legs"), "full_body")).toBe(false);
  });
});

describe("massageWarns", () => {
  it("warns for deep tissue at any intensity", () => {
    expect(massageWarns("deep_tissue", 1)).toBe(true);
    expect(massageWarns("deep_tissue", null)).toBe(true);
  });
  it("warns for any type at 4 or 5", () => {
    expect(massageWarns("relaxing", 4)).toBe(true);
    expect(massageWarns("sports", 5)).toBe(true);
    expect(massageWarns(null, 4)).toBe(true);
  });
  it("never warns for relaxing or sports at 1-3", () => {
    for (const t of ["relaxing", "sports"] as const)
      for (const n of [1, 2, 3]) expect(massageWarns(t, n)).toBe(false);
    expect(massageWarns(null, null)).toBe(false);
  });
});
