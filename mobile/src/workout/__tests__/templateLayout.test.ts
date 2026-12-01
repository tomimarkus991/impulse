import { describe, expect, it } from "@jest/globals";
import { group, moveItem, nextGroupLetter, sortLayout, ungroup } from "../templateLayout";

type Item = { id: string; position: number; section: string; supersetGroup: string | null };
const item = (
  id: string,
  position: number,
  section = "main",
  supersetGroup: string | null = null
): Item => ({
  id,
  position,
  section,
  supersetGroup,
});

describe("sortLayout", () => {
  it("orders by section (warm-up, main, accessory) then position", () => {
    const items = [item("c", 0, "accessory"), item("b", 1), item("a", 0), item("w", 5, "warmup")];
    expect(sortLayout(items).map(i => i.id)).toEqual(["w", "a", "b", "c"]);
  });
});

describe("nextGroupLetter", () => {
  it("returns the first unused letter", () => {
    expect(nextGroupLetter([item("a", 0, "main", "A"), item("b", 1, "main", "C")])).toBe("B");
    expect(nextGroupLetter([])).toBe("A");
  });
});

describe("group / ungroup", () => {
  it("assigns the next free letter to the selected items", () => {
    const items = [item("a", 0, "main", "A"), item("b", 1), item("c", 2)];
    expect(group(items, ["b", "c"])).toEqual([
      { id: "b", position: 1, section: "main", supersetGroup: "B" },
      { id: "c", position: 2, section: "main", supersetGroup: "B" },
    ]);
  });

  it("refuses fewer than two items", () => {
    expect(group([item("a", 0)], ["a"])).toEqual([]);
  });

  it("clears the group of every member", () => {
    const items = [item("a", 0, "main", "A"), item("b", 1, "main", "A"), item("c", 2)];
    expect(ungroup(items, "A").map(c => [c.id, c.supersetGroup])).toEqual([
      ["a", null],
      ["b", null],
    ]);
  });
});

describe("moveItem", () => {
  it("swaps positions with the neighbour in the same section", () => {
    const items = [item("a", 0), item("b", 1), item("x", 0, "accessory")];
    expect(moveItem(items, "b", -1)).toEqual([
      { id: "b", position: 0, section: "main", supersetGroup: null },
      { id: "a", position: 1, section: "main", supersetGroup: null },
    ]);
  });

  it("does nothing at the edge of a section", () => {
    expect(moveItem([item("a", 0), item("x", 0, "accessory")], "a", 1)).toEqual([]);
  });
});
