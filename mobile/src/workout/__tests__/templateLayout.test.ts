import { describe, expect, it } from "@jest/globals";
import {
  group,
  canMove,
  canMoveBlock,
  joinCardAbove,
  loneAfterRemove,
  moveAcross,
  moveCard,
  moveItem,
  moveBlock,
  moveInGroup,
  moveToSection,
  supersetAction,
  nextGroupLetter,
  slotBefore,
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
    const items = [
      item("a", 0, "main", "A"),
      item("z", 1, "main", "A"),
      item("b", 2),
      item("c", 3),
    ];
    expect(group(items, ["b", "c"])).toEqual([
      { id: "b", position: 2, section: "main", supersetGroup: "B" },
      { id: "c", position: 3, section: "main", supersetGroup: "B" },
    ]);
  });

  it("ends an old superset that grouping leaves with one member, and reuses its letter", () => {
    const items = [item("pull", 0, "main", "A"), item("dip", 1, "main", "A"), item("curl", 2)];
    expect(group(items, ["pull", "curl"])).toEqual([
      { id: "pull", position: 0, section: "main", supersetGroup: "A" },
      { id: "curl", position: 1, section: "main", supersetGroup: "A" },
      { id: "dip", position: 2, section: "main", supersetGroup: null },
    ]);
  });

  it("takes the first free letter, not the one after the last", () => {
    const items = [
      item("a", 0, "main", "B"),
      item("b", 1, "main", "B"),
      item("c", 2),
      item("d", 3),
    ];
    expect(group(items, ["c", "d"]).map(c => c.supersetGroup)).toEqual(["A", "A"]);
  });

  it("ignores a letter only one item still has", () => {
    const items = [item("a", 0, "main", "A"), item("b", 1), item("c", 2)];
    expect(group(items, ["b", "c"]).map(c => c.supersetGroup)).toEqual(["A", "A"]);
  });

  it("keeps an old superset that still has two members", () => {
    const items = [
      item("a", 0, "main", "A"),
      item("b", 1, "main", "A"),
      item("c", 2, "main", "A"),
      item("d", 3),
    ];
    expect(group(items, ["a", "d"]).map(c => [c.id, c.position, c.supersetGroup])).toEqual([
      ["a", 0, "B"],
      ["d", 1, "B"],
      ["b", 2, "A"],
      ["c", 3, "A"],
    ]);
  });

  it("puts members that were apart next to each other, at the first one's place", () => {
    const items = [item("a", 0), item("b", 1), item("c", 2), item("d", 3)];
    expect(group(items, ["a", "c"])).toEqual([
      { id: "a", position: 0, section: "main", supersetGroup: "A" },
      { id: "c", position: 1, section: "main", supersetGroup: "A" },
      { id: "b", position: 2, section: "main", supersetGroup: null },
    ]);
  });

  it("brings a member from another section into the first one's section", () => {
    const items = [item("w", 0, "warmup"), item("m", 0), item("x", 1, "accessory")];
    expect(group(items, ["x", "w"])).toEqual([
      { id: "w", position: 0, section: "warmup", supersetGroup: "A" },
      { id: "x", position: 1, section: "warmup", supersetGroup: "A", restSec: null },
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

/** Every item after `changes`, in order, as "section:id" with a superset's letter: "main:a(A)". */
const layoutAfter = (items: Item[], changes: Partial<Item>[]) =>
  sortLayout(items.map(i => ({ ...i, ...changes.find(c => c.id === i.id) }))).map(
    i => `${i.section}:${i.id}${i.supersetGroup ? `(${i.supersetGroup})` : ""}`
  );

describe("moveAcross", () => {
  const items = [
    item("w1", 0, "warmup"),
    item("w2", 1, "warmup"),
    item("m1", 0, "main"),
    item("m2", 1, "main"),
    item("x1", 0, "accessory"),
  ];

  it("swaps with a neighbour inside the section", () => {
    expect(layoutAfter(items, moveAcross(items, "m1", 1))).toEqual([
      "warmup:w1",
      "warmup:w2",
      "main:m2",
      "main:m1",
      "accessory:x1",
    ]);
  });

  it("moves the last item of a section to the top of the next one", () => {
    expect(layoutAfter(items, moveAcross(items, "w2", 1))).toEqual([
      "warmup:w1",
      "main:w2",
      "main:m1",
      "main:m2",
      "accessory:x1",
    ]);
  });

  it("moves the first item of a section to the end of the previous one", () => {
    expect(layoutAfter(items, moveAcross(items, "x1", -1))).toEqual([
      "warmup:w1",
      "warmup:w2",
      "main:m1",
      "main:m2",
      "main:x1",
    ]);
  });

  it("moves into an empty section next to it", () => {
    const two = [item("w1", 0, "warmup"), item("x1", 0, "accessory")];
    expect(layoutAfter(two, moveAcross(two, "w1", 1))).toEqual(["main:w1", "accessory:x1"]);
    expect(layoutAfter(two, moveAcross(two, "x1", -1))).toEqual(["warmup:w1", "main:x1"]);
    const mainOnly = [item("m1", 0, "main"), item("m2", 1, "main")];
    expect(layoutAfter(mainOnly, moveAcross(mainOnly, "m1", -1))).toEqual(["warmup:m1", "main:m2"]);
    expect(layoutAfter(mainOnly, moveAcross(mainOnly, "m2", 1))).toEqual([
      "main:m1",
      "accessory:m2",
    ]);
    expect(canMove(mainOnly, "m1", -1)).toBe(true);
  });

  it("drops the rest of an item moved into Warm-up, and only then", () => {
    expect(moveAcross(items, "m1", -1).find(c => c.id === "m1")).toMatchObject({
      section: "warmup",
      restSec: null,
    });
    expect(moveAcross(items, "w2", 1).find(c => c.id === "w2")).not.toHaveProperty("restSec");
  });

  it("does nothing for the very first item going up or the very last going down", () => {
    expect(moveAcross(items, "w1", -1)).toEqual([]);
    expect(moveAcross(items, "x1", 1)).toEqual([]);
    expect(canMove(items, "w1", -1)).toBe(false);
    expect(canMove(items, "x1", 1)).toBe(false);
    expect(canMove(items, "w2", 1)).toBe(true);
    expect(canMove(items, "m1", -1)).toBe(true);
  });

  it("takes an item out of its superset when it leaves the section", () => {
    const grouped = [
      item("m1", 0, "main", "A"),
      item("m2", 1, "main", "A"),
      item("m3", 2, "main", "A"),
      item("x1", 0, "accessory"),
    ];
    expect(layoutAfter(grouped, moveAcross(grouped, "m3", 1))).toEqual([
      "main:m1(A)",
      "main:m2(A)",
      "accessory:m3",
      "accessory:x1",
    ]);
  });

  it("ends a superset left with one member", () => {
    const pair = [
      item("m1", 0, "main", "A"),
      item("m2", 1, "main", "A"),
      item("x1", 0, "accessory"),
    ];
    expect(layoutAfter(pair, moveAcross(pair, "m2", 1))).toEqual([
      "main:m1",
      "accessory:m2",
      "accessory:x1",
    ]);
  });
});

describe("moveToSection", () => {
  const items = [
    item("w1", 0, "warmup"),
    item("a", 0, "main", "A"),
    item("b", 1, "main", "A"),
    item("c", 2, "main"),
    item("x", 0, "accessory"),
  ];

  it("appends the selection to the target section's end in its current order", () => {
    const changes = moveToSection(items, ["c", "a"], "accessory");
    expect(changes.filter(c => c.section === "accessory")).toEqual([
      { id: "a", position: 1, section: "accessory", supersetGroup: null },
      { id: "c", position: 2, section: "accessory", supersetGroup: null },
    ]);
  });

  it("ends a superset left with one member", () => {
    const changes = moveToSection(items, ["a"], "accessory");
    expect(changes).toContainEqual({ id: "b", position: 1, section: "main", supersetGroup: null });
  });

  it("drops rest when moving into Warm-up", () => {
    expect(moveToSection(items, ["c"], "warmup")).toEqual([
      { id: "c", position: 1, section: "warmup", supersetGroup: null, restSec: null },
    ]);
  });

  it("moves items already in the section to its end too", () => {
    expect(moveToSection(items, ["a", "b", "c"], "main").map(c => [c.id, c.position])).toEqual([
      ["a", 0],
      ["b", 1],
      ["c", 2],
    ]);
  });

  it("is [] for nothing selected", () => {
    expect(moveToSection(items, [], "main")).toEqual([]);
  });
});

describe("supersetAction", () => {
  const items = [
    item("a", 0, "main", "A"),
    item("b", 1, "main", "A"),
    item("c", 2, "main"),
    item("d", 3, "main", "B"),
    item("e", 4, "main", "B"),
  ];

  it("splits when the selection is exactly whole supersets", () => {
    expect(supersetAction(items, ["a", "b"])).toEqual({ kind: "split", groups: ["A"] });
    expect(supersetAction(items, ["e", "a", "b", "d"])).toEqual({
      kind: "split",
      groups: ["A", "B"],
    });
  });

  it("groups any other 2+ selection", () => {
    expect(supersetAction(items, ["a", "c"])).toEqual({ kind: "group" });
    expect(supersetAction(items, ["a", "b", "c"])).toEqual({ kind: "group" });
  });

  it("splits the superset of one selected member, as superset mode did", () => {
    expect(supersetAction(items, ["a"])).toEqual({ kind: "split", groups: ["A"] });
  });

  it("does nothing for one exercise outside a superset", () => {
    expect(supersetAction(items, ["c"])).toBe(null);
    expect(supersetAction(items, [])).toBe(null);
  });
});

describe("loneAfterRemove", () => {
  const items = [
    item("a", 0, "main", "A"),
    item("b", 1, "main", "A"),
    item("c", 2, "main", "B"),
    item("d", 3, "main", "B"),
    item("e", 4, "main", "B"),
    item("f", 5),
  ];
  it("names the partner a pair leaves alone", () => {
    expect(loneAfterRemove(items, ["a"])).toEqual(["b"]);
  });
  it("keeps a superset that still has two", () => {
    expect(loneAfterRemove(items, ["c"])).toEqual([]);
  });
  it("names none when the whole superset goes, or a plain row", () => {
    expect(loneAfterRemove(items, ["a", "b"])).toEqual([]);
    expect(loneAfterRemove(items, ["f"])).toEqual([]);
  });
  it("handles several supersets at once", () => {
    expect(loneAfterRemove(items, ["a", "c", "d"])).toEqual(["b", "e"]);
  });
});

describe("group blocks in the layout", () => {
  const row = (
    id: string,
    position: number,
    groupId: string | null = null,
    section = "accessory"
  ) => ({
    id,
    position,
    section,
    supersetGroup: null as string | null,
    groupId,
  });
  // a(plain) [g1 g2 g3](group P) b(plain)
  const items = [row("a", 0), row("g1", 1, "P"), row("g2", 2, "P"), row("g3", 3, "P"), row("b", 4)];
  const order = (changes: { id: string; position: number }[], from = items) => {
    const pos = new Map(from.map(i => [i.id, i.position]));
    changes.forEach(c => pos.set(c.id, c.position));
    return [...pos.entries()].sort((x, y) => x[1] - y[1]).map(([id]) => id);
  };

  it("a plain row moving down hops over the whole block", () => {
    expect(order(moveAcross(items, "a", 1))).toEqual(["g1", "g2", "g3", "a", "b"]);
  });
  it("a plain row moving up hops over the whole block", () => {
    expect(order(moveAcross(items, "b", -1))).toEqual(["a", "b", "g1", "g2", "g3"]);
  });
  it("a group row has no layout move of its own", () => {
    expect(moveAcross(items, "g2", 1)).toEqual([]);
    expect(canMove(items, "g2", -1)).toBe(false);
  });
  it("moveInGroup reorders inside the block and stops at its edges", () => {
    expect(moveInGroup(items, "g1", 1)).toEqual(["g2", "g1", "g3"]);
    expect(moveInGroup(items, "g1", -1)).toBeNull();
    expect(moveInGroup(items, "g3", 1)).toBeNull();
  });
  it("moveBlock swaps the block with the card next to it", () => {
    expect(order(moveBlock(items, "P", -1))).toEqual(["g1", "g2", "g3", "a", "b"]);
    expect(order(moveBlock(items, "P", 1))).toEqual(["a", "b", "g1", "g2", "g3"]);
    expect(canMoveBlock(items, "P", 1)).toBe(true);
  });
  it("moveBlock stops at the section's edge", () => {
    const top = [row("g1", 0, "P"), row("g2", 1, "P"), row("a", 2)];
    expect(moveBlock(top, "P", -1)).toEqual([]);
    expect(canMoveBlock(top, "P", -1)).toBe(false);
  });
  it("moveBlock swaps two blocks whole", () => {
    const two = [row("p1", 0, "P"), row("p2", 1, "P"), row("q1", 2, "Q"), row("q2", 3, "Q")];
    expect(order(moveBlock(two, "P", 1), two)).toEqual(["q1", "q2", "p1", "p2"]);
  });
  it("a superset member still swaps with its partner, and hops a block whole", () => {
    const ss = [
      { ...row("s1", 0), supersetGroup: "A" },
      { ...row("s2", 1), supersetGroup: "A" },
      row("g1", 2, "P"),
      row("g2", 3, "P"),
    ];
    expect(order(moveAcross(ss, "s1", 1), ss)).toEqual(["s2", "s1", "g1", "g2"]);
    expect(order(moveAcross(ss, "s2", 1), ss)).toEqual(["s1", "g1", "g2", "s2"]);
  });
  it("a new item before a group row goes before the whole block", () => {
    expect(slotBefore(items, "g2")).toMatchObject({ section: "accessory", position: 1 });
  });
});
