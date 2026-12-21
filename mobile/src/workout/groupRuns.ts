/** Where a workout card sits in its exercise group's frame (spec 20): the group's name, whether
 * the card opens or closes the frame, and how many exercises the frame holds. */
export type CardGroup = { name: string; first: boolean; last: boolean; count: number };

/**
 * The group frame of each card, by its first member's id. A card is in a group when its first
 * member is; next to each other cards in one section with the same group share one frame, so a
 * card moved out of the run starts a frame of its own. Cards with no group are left out.
 */
export const groupRuns = (
  cards: { id: string; section: string }[][],
  groupOf: (id: string) => { id: string; name: string } | undefined
) => {
  const out = new Map<string, CardGroup>();
  let prev: { groupId: string; section: string; cardId: string; head: CardGroup } | null = null;
  for (const members of cards) {
    const { id, section } = members[0];
    const group = groupOf(id);
    if (!group) {
      prev = null;
      continue;
    }
    const joins: boolean = prev?.groupId === group.id && prev.section === section;
    const here = { name: group.name, first: !joins, last: true, count: members.length };
    const head: CardGroup = joins ? prev!.head : here;
    if (joins) {
      out.get(prev!.cardId)!.last = false;
      head.count += members.length;
    }
    out.set(id, here);
    prev = { groupId: group.id, section, cardId: id, head };
  }
  return out;
};
