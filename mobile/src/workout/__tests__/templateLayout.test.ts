import { describe, expect, it } from "@jest/globals";
import {
  group,
  joinCardAbove,
  moveCard,
  moveItem,
  nextGroupLetter,
  sortLayout,
  takeOutOfSuperset,
  ungroup,
} from "../templateLayout";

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

describe("moveCard", () => {
  it("moves a card past the next one, renumbering the section", () => {
    const items = [item("a", 0), item("b", 3), item("c", 7)];
    expect(moveCard(items, "a", 1)).toEqual([
      { id: "b", position: 0, section: "main", supersetGroup: null },
      { id: "a", position: 1, section: "main", supersetGroup: null },
      { id: "c", position: 2, section: "main", supersetGroup: null },
    ]);
  });

  it("moves a superset as one block, and past a superset in one step", () => {
    const items = [item("a1", 0, "main", "A"), item("a2", 1, "main", "A"), item("x", 2)];
    expect(moveCard(items, "x", -1)).toEqual([
      { id: "x", position: 0, section: "main", supersetGroup: null },
      { id: "a1", position: 1, section: "main", supersetGroup: "A" },
      { id: "a2", position: 2, section: "main", supersetGroup: "A" },
    ]);
    expect(moveCard(items, "a2", 1)).toEqual(moveCard(items, "x", -1));
  });

  it("stays in its section and does nothing at the edge", () => {
    const items = [item("w", 0, "warmup"), item("a", 0), item("b", 1)];
    expect(moveCard(items, "a", -1)).toEqual([]);
    expect(moveCard(items, "w", 1)).toEqual([]);
  });
});

/** The section's cards after applying `changes`: "a+b" for a superset, "c" alone. */
const cardsAfter = (items: Item[], changes: Item[]) => {
  const applied = items.map(i => changes.find(c => c.id === i.id) ?? i);
  const cards: Item[][] = [];
  for (const i of sortLayout(applied)) {
    const prev = cards.at(-1);
    if (prev && i.supersetGroup && prev[0].supersetGroup === i.supersetGroup) prev.push(i);
    else cards.push([i]);
  }
  return cards.map(c => c.map(i => i.id).join("+"));
};

describe("takeOutOfSuperset", () => {
  const items = [
    item("a", 0, "main", "A"),
    item("b", 1, "main", "A"),
    item("c", 2, "main", "A"),
    item("d", 3, "main", "A"),
    item("e", 4),
  ];

  it("puts the member right after its superset as its own card", () => {
    expect(cardsAfter(items, takeOutOfSuperset(items, "b"))).toEqual(["a+c+d", "b", "e"]);
  });

  it("ends a superset left with one member", () => {
    const two = [item("a", 0, "main", "A"), item("b", 1, "main", "A"), item("e", 2)];
    expect(cardsAfter(two, takeOutOfSuperset(two, "a"))).toEqual(["b", "a", "e"]);
  });

  it("does nothing for an item outside a superset", () => {
    expect(takeOutOfSuperset(items, "e")).toEqual([]);
  });
});

describe("joinCardAbove", () => {
  it("joins the superset above", () => {
    const items = [item("a", 0, "main", "A"), item("b", 1, "main", "A"), item("c", 2)];
    expect(cardsAfter(items, joinCardAbove(items, "c"))).toEqual(["a+b+c"]);
  });

  it("makes a new superset with a single exercise above", () => {
    const items = [
      item("a", 0, "main", "A"),
      item("b", 1, "main", "A"),
      item("c", 2),
      item("d", 3),
    ];
    expect(cardsAfter(items, joinCardAbove(items, "d"))).toEqual(["a+b", "c+d"]);
  });

  it("does nothing at the top or inside a superset", () => {
    const items = [item("a", 0), item("b", 1, "main", "A")];
    expect(joinCardAbove(items, "a")).toEqual([]);
    expect(joinCardAbove(items, "b")).toEqual([]);
  });
});
