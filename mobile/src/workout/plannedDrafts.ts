import type { StyleTag } from "./setTags";
import type { SetDraft } from "./types";

/**
 * A planned row changed in the set editor but not logged yet: its draft is kept by row number
 * (0 is the first work set) as JSON on the workout exercise, so it shows as that row's ghost and
 * ✓ logs it. Rows without a change are null.
 *
 * A row can instead hold only a style ({ style: ["explosive"] }, see plannedStylesText): its ghost
 * stays as it would be, with that style on it, so ✓ saves the set with the style tag. The last
 * such entry carries on to the rows after the list.
 */

const isDraft = (v: unknown): v is SetDraft =>
  !!v &&
  typeof v === "object" &&
  Array.isArray((v as SetDraft).segments) &&
  (v as SetDraft).segments.length > 0;

/** The stored list; empty for null or anything unreadable. */
export const parsePlannedDrafts = (text: string | null): (SetDraft | null)[] =>
  rawList(text).map(v => (isDraft(v) ? v : null));

/** Each row's planned style when the row holds only a style, else null. */
const parsePlannedStyles = (text: string | null) => rawList(text).map(parsedStyle);

/** A style-only entry's style, else null */
const parsedStyle = (v: unknown): StyleTag[] | null =>
  !isDraft(v) && !!v && typeof v === "object" && Array.isArray((v as SetDraft).style)
    ? (v as SetDraft).style!
    : null;

const rawList = (text: string | null): unknown[] => {
  if (!text) return [];
  try {
    const list: unknown = JSON.parse(text);
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
};

/** The text that starts `count` rows (and any after) done with `styles`; null with no styles. */
export const plannedStylesText = (count: number, styles: StyleTag[]) =>
  styles.length
    ? JSON.stringify(Array.from({ length: Math.max(1, count) }, () => ({ style: styles })))
    : null;

/** The stored text with row `index` set to `draft`; the other rows' entries stay as stored. */
export const withPlannedDraft = (text: string | null, index: number, draft: SetDraft) => {
  const list: unknown[] = rawList(text).map(v => (isDraft(v) || parsedStyle(v) ? v : null));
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
  const styles = parsePlannedStyles(text);
  const carried = styles.at(-1) ?? null;
  return ghosts.map((g, i) => {
    // A warm-up is logged, never planned in a work set's place; older saves may still hold one
    if (planned[i] && !planned[i].warmup) return planned[i];
    const style = i < styles.length ? styles[i] : carried;
    return g && style ? { ...g, style } : g;
  });
};
