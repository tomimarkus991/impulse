import type { SetDraft } from "./types";

/**
 * A planned row changed in the set editor but not logged yet: its draft is kept by row number
 * (0 is the first work set) as JSON on the workout exercise, so it shows as that row's ghost and
 * ✓ logs it. Rows without a change are null.
 */

const isDraft = (v: unknown): v is SetDraft =>
  !!v &&
  typeof v === "object" &&
  Array.isArray((v as SetDraft).segments) &&
  (v as SetDraft).segments.length > 0;

/** The stored list; empty for null or anything unreadable. */
export const parsePlannedDrafts = (text: string | null): (SetDraft | null)[] => {
  if (!text) return [];
  try {
    const list: unknown = JSON.parse(text);
    return Array.isArray(list) ? list.map(v => (isDraft(v) ? v : null)) : [];
  } catch {
    return [];
  }
};

/** The stored text with row `index` set to `draft`. */
export const withPlannedDraft = (text: string | null, index: number, draft: SetDraft) => {
  const list = parsePlannedDrafts(text);
  while (list.length < index) list.push(null);
  list[index] = draft;
  return JSON.stringify(list);
};

/** The ghosts with each changed row in place of its own. */
export const applyPlannedDrafts = (
  ghosts: (SetDraft | null)[],
  text: string | null
): (SetDraft | null)[] => {
  const planned = parsePlannedDrafts(text);
  // A warm-up is logged, never planned in a work set's place; older saves may still hold one
  return ghosts.map((g, i) => (planned[i] && !planned[i].warmup ? planned[i] : g));
};
