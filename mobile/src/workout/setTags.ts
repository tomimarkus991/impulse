/**
 * Quick tags on a logged set: how it felt and what went wrong, and how it was done (Explosive…). Stored as a JSON array of
 * strings on workout_set.tags; pain carries its area as "pain:<area>". Nothing reads them back
 * into training logic yet.
 */

/** How the set felt and what went wrong */
export const FEEL_TAGS = ["easy", "hard", "pain", "badForm", "failed"] as const;
/** How the reps were done; the set editor offers these too, so they can be picked before ✓ */
export const STYLE_TAGS = [
  "explosive",
  "slowEccentric",
  "paused",
  "partialRange",
  "kipping",
] as const;
export const TAGS = [...FEEL_TAGS, ...STYLE_TAGS] as const;
export type Tag = (typeof TAGS)[number];
export type StyleTag = (typeof STYLE_TAGS)[number];

export const PAIN_AREAS = ["elbow", "wrist", "shoulder", "neck", "lowerBack", "other"] as const;
export type PainArea = (typeof PAIN_AREAS)[number];

export type SetTags = { tags: Tag[]; painArea: PainArea | null };

export const EMPTY_TAGS: SetTags = { tags: [], painArea: null };

export const TAG_LABEL: Record<Tag, string> = {
  easy: "Easy",
  hard: "Hard",
  pain: "Pain",
  badForm: "Bad form",
  failed: "Failed",
  explosive: "Explosive",
  slowEccentric: "Slow eccentric",
  paused: "Paused",
  partialRange: "Partial range",
  kipping: "Kipping",
};

export const PAIN_AREA_LABEL: Record<PainArea, string> = {
  elbow: "elbow",
  wrist: "wrist",
  shoulder: "shoulder",
  neck: "trapezius / neck",
  lowerBack: "lower back",
  other: "other",
};

export const TAG_COLOR: Record<Tag, string> = {
  easy: "#30D158",
  hard: "#FF453A",
  pain: "#FF9F0A",
  badForm: "#BF5AF2",
  failed: "#8E8E93",
  explosive: "#FFD60A",
  slowEccentric: "#0A84FF",
  paused: "#64D2FF",
  partialRange: "#AC8E68",
  kipping: "#FF6482",
};

export const isStyleTag = (tag: Tag): tag is StyleTag =>
  (STYLE_TAGS as readonly string[]).includes(tag);

/** The set's style tags swapped for `style`; how it felt and pain stay. */
export const withStyle = (current: SetTags, style: StyleTag[]): SetTags => {
  const tags = [...current.tags.filter(t => !isStyleTag(t)), ...style];
  return { tags: TAGS.filter(t => tags.includes(t)), painArea: current.painArea };
};

const isTag = (s: string): s is Tag => (TAGS as readonly string[]).includes(s);
const isArea = (s: string): s is PainArea => (PAIN_AREAS as readonly string[]).includes(s);

/** Reads the stored column; anything unknown or malformed is dropped. */
export const parseSetTags = (raw: string | null | undefined): SetTags => {
  let list: unknown;
  try {
    list = JSON.parse(raw ?? "[]");
  } catch {
    return EMPTY_TAGS;
  }
  if (!Array.isArray(list)) return EMPTY_TAGS;
  const tags: Tag[] = [];
  let painArea: PainArea | null = null;
  for (const item of list) {
    if (typeof item !== "string") continue;
    const [name, area] = item.split(":");
    if (!isTag(name) || tags.includes(name)) continue;
    tags.push(name);
    if (name === "pain" && area && isArea(area)) painArea = area;
  }
  return { tags: TAGS.filter(t => tags.includes(t)), painArea };
};

/** The column value, in TAGS order; a pain area without Pain is dropped. */
export const serializeSetTags = ({ tags, painArea }: SetTags): string =>
  JSON.stringify(
    TAGS.filter(t => tags.includes(t)).map(t => (t === "pain" && painArea ? `pain:${painArea}` : t))
  );

/** Turns one tag on or off, keeping TAGS order; turning Pain off forgets its area. */
export const toggleTag = (current: SetTags, tag: Tag): SetTags => {
  if (current.tags.includes(tag)) {
    return {
      tags: current.tags.filter(t => t !== tag),
      painArea: tag === "pain" ? null : current.painArea,
    };
  }
  const tags = [...current.tags, tag];
  return { tags: TAGS.filter(t => tags.includes(t)), painArea: current.painArea };
};

/** One label per tag for the row under a set, e.g. Hard · Pain · elbow. */
export const tagLabels = ({ tags, painArea }: SetTags) =>
  tags.flatMap(tag => {
    const label = { text: TAG_LABEL[tag], color: TAG_COLOR[tag] };
    return tag === "pain" && painArea
      ? [label, { text: PAIN_AREA_LABEL[painArea], color: TAG_COLOR.pain }]
      : [label];
  });
