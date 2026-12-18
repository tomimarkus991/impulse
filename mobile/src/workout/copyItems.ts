import type { SelectTemplateItem } from "../db/types";
import { nextGroupLetter, nextPosition, sortLayout } from "./templateLayout";

type Row = Omit<SelectTemplateItem, "id">;

/**
 * Copies of routine rows for `presetId`, after the rows already there (`target`): each keeps its
 * setup, note and section (or goes to `section`), in its old order at the end of that section. A
 * superset copied whole stays one, under a letter free in the target; one copied alone isn't. A
 * copy into Warm-up has no rest. A copy of an exercise group's row is a plain row: only
 * db/exerciseGroups adds a group to a routine.
 */
export const copyItems = (
  rows: SelectTemplateItem[],
  target: Pick<SelectTemplateItem, "id" | "position" | "section" | "supersetGroup">[],
  presetId: number,
  section?: string
): Row[] => {
  const sorted = sortLayout(rows);
  const placed = [...target];
  const letters = new Map<string, string>();
  return sorted.map(({ id: _id, ...row }) => {
    const to = section ?? row.section;
    const old = row.supersetGroup;
    const whole = old != null && sorted.filter(r => r.supersetGroup === old).length > 1;
    let supersetGroup: string | null = null;
    if (whole && !section) {
      // Each earlier copy is in `placed` already, so its letter counts as taken
      if (!letters.has(old)) letters.set(old, nextGroupLetter(placed));
      supersetGroup = letters.get(old)!;
    }
    const copy: Row = {
      ...row,
      presetId,
      section: to,
      position: nextPosition(placed, to),
      supersetGroup,
      restSec: to === "warmup" ? null : row.restSec,
      groupId: null,
      groupItemId: null,
    };
    placed.push({
      id: `copy-${placed.length}`,
      position: copy.position,
      section: to,
      supersetGroup,
    });
    return copy;
  });
};
