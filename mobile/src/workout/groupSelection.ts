import { joinNames } from "./easeOff";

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

/** "Curl", "Curl and Dips", "Curl, Dips and Clam" */
const andList = (names: string[]) =>
  names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;

/**
 * The prompt when a group is added to routines that already have some of its exercises in its
 * section (see groupOverlaps): which ones, and what "Use the group's" does to them.
 */
export const groupOverlapText = (overlaps: { title: string; exercises: string[] }[]) => {
  if (overlaps.length === 1) {
    const [{ title, exercises }] = overlaps;
    const yours = exercises.length === 1 ? `Your ${exercises[0]} will` : "Yours will";
    return {
      title: `Already in ${title}`,
      message:
        `${title} already has ${andList(exercises)}. ${yours} take the group's sets and ` +
        `targets, and ${exercises.length === 1 ? "leaves" : "leave"} ${title} if you remove ` +
        `the group from it.`,
    };
  }
  return {
    title: `Already in ${overlaps.length} routines`,
    message:
      overlaps.map(o => `${o.title} has ${andList(o.exercises)}.`).join(" ") +
      " Your rows will take the group's sets and targets, and leave a routine if you remove the" +
      " group from it.",
  };
};

/**
 * The group page's Remove question body: removing an exercise from a group takes it out of every
 * routine using the group (removeGroupItem). Null for a group in no routine: nothing to warn about.
 */
export const removeFromGroupText = (group: string, routines: string[]) => {
  if (!routines.length) return null;
  const n = routines.length;
  return n === 1
    ? `It leaves ${group}, so it's gone from ${routines[0]} too.`
    : `It leaves ${group}, so it's gone from all ${n} routines that use it: ${joinNames(routines)}.`;
};
