import { SECTIONS } from "./labels";

export type LayoutItem = {
  id: string;
  position: number;
  section: string;
  supersetGroup: string | null;
  /** Set on a routine row that is a synced copy of an exercise group's row (spec 20). */
  groupId?: string | null;
};
export type LayoutChange = LayoutItem;

const sectionIndex = (section: string) => {
  const i = SECTIONS.indexOf(section as (typeof SECTIONS)[number]);
  return i === -1 ? SECTIONS.length : i;
};

export const sortLayout = <T extends LayoutItem>(items: T[]) =>
  [...items].sort(
    (a, b) => sectionIndex(a.section) - sectionIndex(b.section) || a.position - b.position
  );

const pick = ({ id, position, section, supersetGroup }: LayoutItem): LayoutChange => ({
  id,
  position,
  section,
  supersetGroup,
});

export const nextGroupLetter = (items: LayoutItem[]) => {
  const used = new Set(items.map(i => i.supersetGroup).filter(Boolean));
  for (let code = 65; code <= 90; code++) {
    const letter = String.fromCharCode(code);
    if (!used.has(letter)) return letter;
  }
  return "Z";
};

/**
 * Changes that put the selected items into a new superset group. Needs 2+ items. The group takes the
 * first free letter once the selection has left its old supersets, and its members are put next to
 * each other where the first one's card was (in that section). A superset a selected item leaves
 * with one member stops being one.
 */
export const group = (items: LayoutItem[], ids: string[]): CrossChange[] => {
  const chosen = sortLayout(items.filter(i => ids.includes(i.id)));
  if (chosen.length < 2) return [];
  const staying = items.filter(i => !ids.includes(i.id));
  const members = (letter: string) => staying.filter(i => i.supersetGroup === letter);
  // A letter with one member left isn't a superset, so it is free again
  const letter = nextGroupLetter(
    staying.filter(i => i.supersetGroup && members(i.supersetGroup).length > 1)
  );
  const anchor = chosen[0];
  const section = anchor.section;
  const ordered = blocks(items, section).flatMap(card => {
    const rest = card.filter(i => !ids.includes(i.id));
    if (!card.includes(anchor)) return rest;
    // Led by the first member, the new superset keeps the top; else it goes after the old one
    return card[0] === anchor ? [...chosen, ...rest] : [...rest, ...chosen];
  });
  const changes = new Map<string, CrossChange>();
  ordered.forEach((i, position) => {
    const moving = ids.includes(i.id);
    if (!moving && i.position === position) return;
    changes.set(i.id, {
      ...pick(i),
      position,
      section,
      ...(moving ? { supersetGroup: letter } : {}),
      ...(moving && section === "warmup" && i.section !== "warmup" ? { restSec: null } : {}),
    });
  });
  const letters = new Set(chosen.map(i => i.supersetGroup).filter(Boolean) as string[]);
  for (const old of letters) {
    const left = members(old);
    if (left.length === 1)
      changes.set(left[0].id, {
        ...(changes.get(left[0].id) ?? pick(left[0])),
        supersetGroup: null,
      });
  }
  return [...changes.values()];
};

export const ungroup = (items: LayoutItem[], letter: string): LayoutChange[] =>
  items.filter(i => i.supersetGroup === letter).map(i => ({ ...pick(i), supersetGroup: null }));

/**
 * Changes that swap an item with its neighbour in the same section; [] at the edges. A group's
 * rows sit together and move as one block, so next to one the item hops over the whole block.
 * A group row has no move of its own: it reorders inside its group (moveInGroup).
 */
export const moveItem = (items: LayoutItem[], id: string, direction: -1 | 1): LayoutChange[] => {
  const target = items.find(i => i.id === id);
  if (!target || target.groupId) return [];
  const section = sortLayout(items.filter(i => i.section === target.section));
  const index = section.findIndex(i => i.id === id);
  const neighbour = section[index + direction];
  if (!neighbour) return [];
  if (neighbour.groupId) return swapUnits(items, target.section, id, direction);
  return [
    { ...pick(target), position: neighbour.position },
    { ...pick(neighbour), position: target.position },
  ];
};

/**
 * A section's rows in order, split into what moves as one: a group's consecutive rows form one
 * unit, every other row is its own (supersets keep moving row by row, as moveItem always did).
 */
const units = <T extends LayoutItem>(items: T[], section: string) => {
  const out: T[][] = [];
  for (const i of sortLayout(items.filter(x => x.section === section))) {
    const prev = out.at(-1);
    if (prev && i.groupId && prev[0].groupId === i.groupId) prev.push(i);
    else out.push([i]);
  }
  return out;
};

/** Changes that swap the unit holding `id` with its neighbour in the section; [] at the edges. */
const swapUnits = (
  items: LayoutItem[],
  section: string,
  id: string,
  direction: -1 | 1
): LayoutChange[] => {
  const all = units(items, section);
  const from = all.findIndex(u => u.some(i => i.id === id));
  const to = from + direction;
  if (from === -1 || to < 0 || to >= all.length) return [];
  [all[from], all[to]] = [all[to], all[from]];
  return renumber(all.flat());
};

/**
 * Changes that move a group's whole block one unit up or down in its section (past a card, a
 * superset member or another block). [] at the section's edge: a block never leaves its section.
 */
export const moveBlock = (items: LayoutItem[], groupId: string, direction: -1 | 1) => {
  const first = sortLayout(items.filter(i => i.groupId === groupId))[0];
  return first ? swapUnits(items, first.section, first.id, direction) : [];
};

/** Whether a group block's ↑ / ↓ arrow does anything. */
export const canMoveBlock = (items: LayoutItem[], groupId: string, direction: -1 | 1) =>
  moveBlock(items, groupId, direction).length > 0;

/**
 * A group's row ids in their new order after a group row's ↑ / ↓ arrow; null at the block's
 * edge. The caller writes the order to the group, which syncs every routine that has it.
 */
export const moveInGroup = (items: LayoutItem[], id: string, direction: -1 | 1) => {
  const target = items.find(i => i.id === id);
  if (!target?.groupId) return null;
  const ids = sortLayout(items.filter(i => i.groupId === target.groupId)).map(i => i.id);
  const from = ids.indexOf(id);
  const to = from + direction;
  if (to < 0 || to >= ids.length) return null;
  [ids[from], ids[to]] = [ids[to], ids[from]];
  return ids;
};

export type CrossChange = LayoutChange & { restSec?: null };

/**
 * Changes for an item's ↑ / ↓ arrow: it swaps with its neighbour in the section (see moveItem);
 * at a section's edge it crosses into the section next to it in SECTIONS order (an empty one too),
 * as its first item going down or its last going up. Leaving a section takes it out of its
 * superset (one left alone stops being one), and moving into Warm-up drops its rest. [] at the
 * very top or end.
 */
export const moveAcross = (items: LayoutItem[], id: string, direction: -1 | 1): CrossChange[] => {
  const target = items.find(i => i.id === id);
  if (!target || target.groupId) return [];
  const within = moveItem(items, id, direction);
  if (within.length) return within;
  const order = SECTIONS.map(String);
  const from = order.indexOf(target.section);
  // The section next to it, even an empty one, so an arrow can start Warm-up or Accessory
  const section = from === -1 ? undefined : order[from + direction];
  if (!section) return [];
  const others = sortLayout(items.filter(i => i.section === section));
  const moved: CrossChange = {
    ...pick(target),
    section,
    supersetGroup: null,
    position: direction > 0 ? 0 : nextPosition(items, section),
    ...(section === "warmup" ? { restSec: null } : {}),
  };
  // Going down it goes on top, so the section is numbered again under it
  const below = direction > 0 ? renumber([moved, ...others]).filter(c => c.id !== id) : [];
  const letter = target.supersetGroup;
  const alone = letter ? items.filter(i => i.supersetGroup === letter && i.id !== id) : [];
  const ended = alone.length === 1 ? [{ ...pick(alone[0]), supersetGroup: null }] : [];
  return [moved, ...below, ...ended];
};

/** Ids of the rows a removal leaves alone in their superset, which then stops being one. */
export const loneAfterRemove = (items: LayoutItem[], ids: string[]) => {
  const staying = items.filter(i => !ids.includes(i.id));
  const letters = new Set(items.filter(i => ids.includes(i.id)).map(i => i.supersetGroup));
  return staying
    .filter(i => i.supersetGroup && letters.has(i.supersetGroup))
    .filter(i => staying.filter(o => o.supersetGroup === i.supersetGroup).length === 1)
    .map(i => i.id);
};

/** Whether the item's ↑ / ↓ arrow does anything. */
export const canMove = (items: LayoutItem[], id: string, direction: -1 | 1) =>
  moveAcross(items, id, direction).length > 0;

/** Position for an item appended to a section. */
export const nextPosition = (items: LayoutItem[], section: string) =>
  Math.max(-1, ...items.filter(i => i.section === section).map(i => i.position)) + 1;

/** A section's items in order, split into cards: a superset's consecutive members share one. */
const blocks = <T extends LayoutItem>(items: T[], section: string) => {
  const out: T[][] = [];
  for (const i of sortLayout(items.filter(x => x.section === section))) {
    const prev = out.at(-1);
    if (prev && i.supersetGroup && prev[0].supersetGroup === i.supersetGroup) prev.push(i);
    else out.push([i]);
  }
  return out;
};

/** The section renumbered 0, 1, 2… in this order; only the items whose position changes. */
const renumber = (ordered: LayoutItem[]): LayoutChange[] =>
  ordered.flatMap((i, position) => (i.position === position ? [] : [{ ...pick(i), position }]));

/**
 * Changes that move an item's card (a superset as one block) one card up or down in its
 * section; [] at the edges.
 */
export const moveCard = (items: LayoutItem[], id: string, direction: -1 | 1): LayoutChange[] => {
  const target = items.find(i => i.id === id);
  if (!target) return [];
  const cards = blocks(items, target.section);
  const from = cards.findIndex(c => c.some(i => i.id === id));
  const to = from + direction;
  if (to < 0 || to >= cards.length) return [];
  [cards[from], cards[to]] = [cards[to], cards[from]];
  return renumber(cards.flat());
};

/**
 * Changes that take an item out of its superset: it becomes a card of its own right after the
 * superset. A superset left with one member stops being one. [] when the item isn't in one.
 */
export const takeOutOfSuperset = (items: LayoutItem[], id: string): LayoutChange[] => {
  const target = items.find(i => i.id === id);
  if (!target?.supersetGroup) return [];
  const letter = target.supersetGroup;
  const rest = items.filter(i => i.supersetGroup === letter && i.id !== id);
  const cards = blocks(items, target.section).flatMap(card =>
    card.some(i => i.id === id) ? [card.filter(i => i.id !== id), [target]] : [card]
  );
  const positions = renumber(cards.flat());
  const position = (i: LayoutItem) => positions.find(p => p.id === i.id)?.position ?? i.position;
  const regrouped = [
    { ...pick(target), position: position(target), supersetGroup: null },
    ...(rest.length === 1
      ? [{ ...pick(rest[0]), position: position(rest[0]), supersetGroup: null }]
      : []),
  ];
  const ids = new Set(regrouped.map(i => i.id));
  return [...regrouped, ...positions.filter(p => !ids.has(p.id))];
};

/**
 * The card right above an item that isn't in a superset, in its section; null at the top.
 * Joining puts the item into that card's superset, or makes a new one with it.
 */
export const cardAbove = <T extends LayoutItem>(items: T[], id: string): T[] | null => {
  const target = items.find(i => i.id === id);
  if (!target || target.supersetGroup) return null;
  const cards = blocks(items, target.section);
  const index = cards.findIndex(c => c.some(i => i.id === id));
  return cards[index - 1] ?? null;
};

/** Changes that join an item with the card above it (see cardAbove); [] when there is none. */
export const joinCardAbove = (items: LayoutItem[], id: string): CrossChange[] => {
  const above = cardAbove(items, id);
  const target = items.find(i => i.id === id);
  if (!above || !target) return [];
  const letter = above[0].supersetGroup;
  if (letter) return [{ ...pick(target), supersetGroup: letter }];
  return group(items, [above[0].id, id]);
};

/**
 * Changes that move the selected items to the end of `section`, in their current order. Moved items
 * leave their superset (one left alone stops being one), and moving into Warm-up drops their rest.
 */
export const moveToSection = (
  items: LayoutItem[],
  ids: string[],
  section: string
): CrossChange[] => {
  const moving = sortLayout(items.filter(i => ids.includes(i.id)));
  if (!moving.length) return [];
  const staying = items.filter(i => !ids.includes(i.id));
  const start = nextPosition(staying, section);
  const moved: CrossChange[] = moving.map((i, n) => ({
    ...pick(i),
    section,
    position: start + n,
    supersetGroup: null,
    ...(section === "warmup" ? { restSec: null } : {}),
  }));
  const letters = new Set(moving.map(i => i.supersetGroup).filter(Boolean));
  const ended = [...letters].flatMap(letter => {
    const left = staying.filter(i => i.supersetGroup === letter);
    return left.length === 1 ? [{ ...pick(left[0]), supersetGroup: null }] : [];
  });
  return [...moved, ...ended];
};

export type SupersetAction = { kind: "group" } | { kind: "split"; groups: string[] } | null;

/**
 * What the bulk bar's Superset button does for a selection: split when it is exactly whole
 * supersets (or one member of one, as superset mode always allowed), else group 2+ items.
 */
export const supersetAction = (items: LayoutItem[], ids: string[]): SupersetAction => {
  const chosen = items.filter(i => ids.includes(i.id));
  const groups = [...new Set(chosen.map(i => i.supersetGroup).filter(Boolean))].sort() as string[];
  const whole =
    groups.length > 0 &&
    chosen.every(i => i.supersetGroup) &&
    items.every(i => !i.supersetGroup || !groups.includes(i.supersetGroup) || ids.includes(i.id));
  if (chosen.length >= 2) return whole ? { kind: "split", groups } : { kind: "group" };
  if (chosen.length === 1 && groups.length) return { kind: "split", groups };
  return null;
};

/**
 * Where a new item goes to sit right before an item's card (a superset as one block, and a group
 * row's whole group block, which nothing can go inside): that card's section and first position,
 * with the section's later items moved down one.
 */
export const slotBefore = (items: LayoutItem[], id: string) => {
  const target = items.find(i => i.id === id);
  if (!target) return null;
  const card = target.groupId
    ? units(items, target.section).find(u => u.some(i => i.id === id))!
    : blocks(items, target.section).find(c => c.some(i => i.id === id))!;
  const position = card[0].position;
  const shifts: LayoutChange[] = items
    .filter(i => i.section === target.section && i.position >= position)
    .map(i => ({ ...pick(i), position: i.position + 1 }));
  return { section: target.section, position, shifts };
};
