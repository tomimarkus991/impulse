type SelectableRow = {
  id: string;
  section: string;
  groupId?: string | null;
  presetId?: number;
};

/**
 * Whether the select bar's Group button can save the selected rows as a group: 1+ rows, all from
 * one routine and one section, none already in a group. Mirrors createGroupFromRows'
 * (`db/exerciseGroups.ts`) throws, except its superset check, so the caller still catches that.
 */
export const canSaveAsGroup = (items: SelectableRow[], ids: string[]) => {
  const chosen = items.filter(i => ids.includes(i.id));
  if (!chosen.length) return false;
  const [{ section, presetId }] = chosen;
  return chosen.every(i => i.section === section && i.presetId === presetId && !i.groupId);
};

/**
 * The toast after a group row's edit: the edit reaches every routine with the group, so it says
 * how many share it, or just the group when this routine is the only one.
 */
export const groupChangeText = (name: string, routineCount: number) =>
  routineCount >= 2 ? `Changes ${name} in ${routineCount} routines` : `Changes the ${name} group`;
