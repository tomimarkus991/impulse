import type { SelectPreset } from "../db/types";

// Pinned presets fill the add sheet's tile grid; the last tile is always "More"
export const MAX_PINNED = 5;

/** Every user has a Rest preset; it can't be archived or renamed, so its title identifies it. */
export const REST_TITLE = "Rest";
export const REST_COLOR = "#14532D";
export const isRestPreset = (preset: { title: string }) => preset.title === REST_TITLE;

const byTitle = (a: SelectPreset, b: SelectPreset) =>
  a.title.localeCompare(b.title, undefined, { sensitivity: "base" });

/** Presets the UI shows. Archived ones stay loaded so nextPresetId never reuses their id. */
export const visiblePresets = (presets: SelectPreset[]) => presets.filter(p => !p.archived);

export const pinnedPresets = (presets: SelectPreset[]) =>
  presets.filter(p => p.pinned).sort((a, b) => a.position - b.position);

/** Unpinned presets in the order they were dragged into; ties (never dragged) by title */
export const otherPresets = (presets: SelectPreset[]) =>
  presets.filter(p => !p.pinned).sort((a, b) => a.position - b.position || byTitle(a, b));

export const canPin = (presets: SelectPreset[]) =>
  pinnedPresets(visiblePresets(presets)).length < MAX_PINNED;

// Preset ids aren't auto-incremented, so new ones continue after the highest id
export const nextPresetId = (presets: SelectPreset[]) => Math.max(0, ...presets.map(p => p.id)) + 1;

export const nextPinnedPosition = (presets: SelectPreset[]) =>
  Math.max(0, ...pinnedPresets(presets).map(p => p.position)) + 1;

/** Position updates that swap a pinned preset with its neighbour, or none at the edges. */
export const movePinned = (presets: SelectPreset[], id: number, direction: -1 | 1) => {
  const pinned = pinnedPresets(presets);
  const index = pinned.findIndex(p => p.id === id);
  const neighbour = pinned[index + direction];

  if (index === -1 || !neighbour) return [];

  return [
    { id, position: neighbour.position },
    { id: neighbour.id, position: pinned[index].position },
  ];
};

export const filterPresets = (presets: SelectPreset[], query: string) => {
  const needle = query.trim().toLowerCase();
  const matches = needle
    ? presets.filter(p => p.title.toLowerCase().includes(needle)).sort(byTitle)
    : presets;

  return {
    matches,
    exactMatch: presets.some(p => p.title.toLowerCase() === needle),
  };
};

/** Text colour that reads on a preset colour: dark on the yellow, white on the rest */
export const textColorOn = (color: string) =>
  color.toLowerCase() === "#eab308" ? "#121212" : "#FFFFFF";

/** Where the "Others" divider sits in the All presets drag order */
export const OTHERS = "others" as const;

/**
 * The pin changes after a drag in All presets. `order` is preset ids with the OTHERS divider
 * among them: ids before it are pinned in that order (only the first MAX_PINNED; the rest drop
 * to the others), ids after it are unpinned and keep their order as positions. Only presets whose
 * pin or position changes are listed.
 */
export const pinUpdates = (presets: SelectPreset[], order: (number | typeof OTHERS)[]) => {
  const divider = order.indexOf(OTHERS);
  const pinnedIds = (divider === -1 ? order : order.slice(0, divider))
    .filter((id): id is number => id !== OTHERS)
    .slice(0, MAX_PINNED);
  const byId = new Map(presets.map(p => [p.id, p]));
  const updates: { id: number; pinned: boolean; position: number }[] = [];

  pinnedIds.forEach((id, i) => {
    const p = byId.get(id);
    if (p && (!p.pinned || p.position !== i + 1))
      updates.push({ id, pinned: true, position: i + 1 });
  });
  const otherIds = [
    ...order.filter((id): id is number => id !== OTHERS && !pinnedIds.includes(id)),
    // Previously pinned presets missing from the order go last
    ...presets.filter(p => p.pinned && !order.includes(p.id)).map(p => p.id),
  ];
  otherIds.forEach((id, i) => {
    const p = byId.get(id);
    if (p && (p.pinned || p.position !== i + 1))
      updates.push({ id, pinned: false, position: i + 1 });
  });
  return updates;
};
