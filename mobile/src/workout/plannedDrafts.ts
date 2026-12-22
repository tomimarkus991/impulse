import type { StyleTag } from "./setTags";
import type { SetSettings } from "./settings";
import type { SetDraft } from "./types";

/**
 * A planned row changed in the set editor but not logged yet: its draft is kept by row number
 * (0 is the first work set) as JSON on the workout exercise, so it shows as that row's ghost and
 * ✓ logs it. Rows without a change are null.
 *
 * A row can instead hold only a style ({ style: ["explosive"] }, see plannedStylesText): its ghost
 * stays as it would be, with that style on it, so ✓ saves the set with the style tag. The last
 * such entry carries on to the rows after the list.
 *
 * A row can also hold only settings ({ settings: { notch: 8 } }, see withPlannedSettings): like a
 * style, the last entry's settings carry on to the rows after the list.
 */

const isDraft = (v: unknown): v is SetDraft =>
  !!v &&
  typeof v === "object" &&
  Array.isArray((v as SetDraft).segments) &&
  (v as SetDraft).segments.length > 0;

/** The stored list; empty for null or anything unreadable. */
export const parsePlannedDrafts = (text: string | null): (SetDraft | null)[] =>
  rawList(text).map(v => (isDraft(v) ? v : null));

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

/** An entry's settings, from a draft or a settings-only entry, else null */
const parsedSettings = (v: unknown): SetSettings | null => {
  const s = !!v && typeof v === "object" ? (v as SetDraft).settings : undefined;
  return s && typeof s === "object" && !Array.isArray(s) ? s : null;
};

/** What a stored entry keeps when another row changes: drafts, styles and settings */
const kept = (v: unknown) => (isDraft(v) || parsedStyle(v) || parsedSettings(v) ? v : null);

/** The entry a row past the list gets: the last entry's style and settings, else null */
const carriedEntry = (list: unknown[]) => {
  const style = list.map(parsedStyle).at(-1) ?? null;
  const settings = list.map(parsedSettings).at(-1) ?? null;
  return style || settings
    ? { ...(style ? { style } : {}), ...(settings ? { settings } : {}) }
    : null;
};

/**
 * The stored text with row `index` set to `draft`; the other rows' entries stay as stored. Rows
 * between the list and `index` keep the carried style and settings.
 */
export const withPlannedDraft = (text: string | null, index: number, draft: SetDraft) => {
  const list: unknown[] = rawList(text).map(kept);
  const carried = carriedEntry(list);
  while (list.length < index) list.push(carried);
  list[index] = draft;
  return JSON.stringify(list);
};

/**
 * The stored entries of rows `from` to `to` (drafts, styles and settings), for a card that takes
 * those rows over. Rows past the list get the carried style and settings, so they still carry on.
 */
export const plannedEntries = (text: string | null, from: number, to?: number): unknown[] => {
  const list = rawList(text).map(kept);
  const out = list.slice(from, to);
  if (out.length || from < list.length) return out;
  const carried = carriedEntry(list);
  return carried ? [carried] : [];
};

/**
 * The strip's change (spec 26): rows `from` to `count - 1` (and those after, carried on) take
 * `settings`. A row's draft or style stays. New entries past the list keep the carried style.
 */
export const withPlannedSettings = (
  text: string | null,
  from: number,
  count: number,
  settings: SetSettings
) => {
  const list = rawList(text).map(kept);
  const carriedStyle = list.map(parsedStyle).at(-1) ?? null;
  const out = Array.from({ length: Math.max(count, list.length, from + 1) }, (_, i) => {
    const v = i < list.length ? list[i] : carriedStyle ? { style: carriedStyle } : null;
    if (i < from) return v;
    return v && typeof v === "object" ? { ...(v as object), settings } : { settings };
  });
  return JSON.stringify(out);
};

/**
 * The ghosts with each changed row in place of its own. `start` (the strip's start values) goes on
 * every row that has no settings stored.
 */
export const applyPlannedDrafts = (
  ghosts: (SetDraft | null)[],
  text: string | null,
  start: SetSettings | null = null
): (SetDraft | null)[] => {
  const raw = rawList(text);
  const planned = parsePlannedDrafts(text);
  const styles = raw.map(parsedStyle);
  const settingsList = raw.map(parsedSettings);
  const carried = styles.at(-1) ?? null;
  const carriedSettings = settingsList.at(-1) ?? null;
  return ghosts.map((g, i) => {
    const settings = (i < raw.length ? settingsList[i] : carriedSettings) ?? start;
    // A warm-up is logged, never planned in a work set's place; older saves may still hold one
    const p = planned[i];
    if (p && !p.warmup) return p.settings || !settings ? p : { ...p, settings };
    const style = i < styles.length ? styles[i] : carried;
    if (!g) return g;
    const styled = style ? { ...g, style } : g;
    return settings && !g.warmup ? { ...styled, settings } : styled;
  });
};

/** Row `index`'s stored settings, or the last entry's past the list; null when none */
export const plannedSettingsAt = (text: string | null, index: number): SetSettings | null => {
  const list = rawList(text).map(parsedSettings);
  return (index < list.length ? list[index] : list.at(-1)) ?? null;
};
