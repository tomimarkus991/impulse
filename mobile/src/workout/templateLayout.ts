import { SECTIONS } from "./labels";

export type LayoutItem = {
  id: string;
  position: number;
  section: string;
  supersetGroup: string | null;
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

/** Changes that put the selected items into a new superset group. Needs 2+ items. */
export const group = (items: LayoutItem[], ids: string[]): LayoutChange[] => {
  if (ids.length < 2) return [];
  const letter = nextGroupLetter(items);
  return items.filter(i => ids.includes(i.id)).map(i => ({ ...pick(i), supersetGroup: letter }));
};

export const ungroup = (items: LayoutItem[], letter: string): LayoutChange[] =>
  items.filter(i => i.supersetGroup === letter).map(i => ({ ...pick(i), supersetGroup: null }));

/** Changes that swap an item with its neighbour in the same section; [] at the edges. */
export const moveItem = (items: LayoutItem[], id: string, direction: -1 | 1): LayoutChange[] => {
  const target = items.find(i => i.id === id);
  if (!target) return [];
  const section = sortLayout(items.filter(i => i.section === target.section));
  const index = section.findIndex(i => i.id === id);
  const neighbour = section[index + direction];
  if (!neighbour) return [];
  return [
    { ...pick(target), position: neighbour.position },
    { ...pick(neighbour), position: target.position },
  ];
};

/** Position for an item appended to a section. */
export const nextPosition = (items: LayoutItem[], section: string) =>
  Math.max(-1, ...items.filter(i => i.section === section).map(i => i.position)) + 1;
