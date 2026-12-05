import { AREAS, MUSCLES, type Area, type Muscle } from "../db/types";
import { AREA_LABEL, MUSCLE_LABEL } from "./labels";

/**
 * Quick tags on a logged set: how it felt and what went wrong, and how it was done (Explosive…). Stored as a JSON array of
 * strings on workout_set.tags. Pain carries where it hurt, one entry per spot picked on the body:
 * "pain:muscle:traps:left", "pain:joint:trapezius_neck" (no side), or plain "pain". Nothing reads
 * them back into training logic yet.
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

/** The person's own left or right, whichever way the figure faces */
export type PainSide = "left" | "right";

/**
 * One place that hurt: a muscle or a joint of the body map, on one side, or with no side for a
 * part in the middle (abs, the neck) or an old tag that didn't say.
 */
export type PainSpot =
  | { kind: "muscle"; part: Muscle; side: PainSide | null }
  | { kind: "joint"; part: Area; side: PainSide | null };

export type SetTags = { tags: Tag[]; pain: PainSpot[] };

export const EMPTY_TAGS: SetTags = { tags: [], pain: [] };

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
  return { tags: TAGS.filter(t => tags.includes(t)), pain: current.pain };
};

const isTag = (s: string): s is Tag => (TAGS as readonly string[]).includes(s);
const isMuscle = (s: string): s is Muscle => (MUSCLES as readonly string[]).includes(s);
const isArea = (s: string): s is Area => (AREAS as readonly string[]).includes(s);

/** Pain tags from before the body map named one of six areas, all joints; "other" said nothing */
const OLD_AREAS: Record<string, Area> = {
  elbow: "elbow",
  wrist: "wrist",
  shoulder: "shoulder",
  neck: "trapezius_neck",
  lowerBack: "lower_back",
  knee: "knee",
};

const sameSpot = (a: PainSpot, b: PainSpot) =>
  a.kind === b.kind && a.part === b.part && a.side === b.side;
const samePart = (a: PainSpot, b: PainSpot) => a.kind === b.kind && a.part === b.part;

/** "muscle:traps:left" → the spot; null when it isn't one */
const parseSpot = (rest: string[]): PainSpot | null => {
  if (rest.length === 1) {
    const area = OLD_AREAS[rest[0]];
    return area ? { kind: "joint", part: area, side: null } : null;
  }
  const [kind, part, sideRaw] = rest;
  const side = sideRaw === undefined ? null : sideRaw;
  if (side !== null && side !== "left" && side !== "right") return null;
  if (kind === "muscle" && isMuscle(part)) return { kind, part, side };
  if (kind === "joint" && isArea(part)) return { kind, part, side };
  return null;
};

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
  const pain: PainSpot[] = [];
  for (const item of list) {
    if (typeof item !== "string") continue;
    const [name, ...rest] = item.split(":");
    if (!isTag(name)) continue;
    if (!tags.includes(name)) tags.push(name);
    if (name !== "pain" || rest.length === 0) continue;
    const spot = parseSpot(rest);
    if (spot && !pain.some(p => sameSpot(p, spot))) pain.push(spot);
  }
  return { tags: TAGS.filter(t => tags.includes(t)), pain };
};

const spotTag = ({ kind, part, side }: PainSpot) =>
  side ? `pain:${kind}:${part}:${side}` : `pain:${kind}:${part}`;

/** The column value, in TAGS order with one entry per pain spot; spots without Pain are dropped. */
export const serializeSetTags = ({ tags, pain }: SetTags): string =>
  JSON.stringify(
    TAGS.filter(t => tags.includes(t)).flatMap(t =>
      t === "pain" && pain.length ? pain.map(spotTag) : [t]
    )
  );

/**
 * A planned row's tags as ✓ will save them: those picked with "Tag or note" before (stored text),
 * with the set editor's style chips in place of their style ones when the editor set any.
 */
export const tagsOnConfirm = (picked: string | undefined, style: StyleTag[] | undefined) => {
  const tags = parseSetTags(picked);
  return serializeSetTags(withStyle(tags, style ?? tags.tags.filter(isStyleTag)));
};

/** Turns one tag on or off, keeping TAGS order; turning Pain off forgets where. */
export const toggleTag = (current: SetTags, tag: Tag): SetTags => {
  if (current.tags.includes(tag)) {
    return {
      tags: current.tags.filter(t => t !== tag),
      pain: tag === "pain" ? [] : current.pain,
    };
  }
  const tags = [...current.tags, tag];
  return { tags: TAGS.filter(t => tags.includes(t)), pain: current.pain };
};

/** Whether a spot shows as hurting: the same side, the whole part, or (with no side) any side of it */
export const isPainLit = (pain: PainSpot[], spot: PainSpot) =>
  pain.some(
    p => samePart(p, spot) && (spot.side === null || p.side === null || p.side === spot.side)
  );

/**
 * A tap on the body. A part with no side turns off every side of it, or turns itself on. One side
 * of a part picked as a whole leaves the other side.
 */
export const togglePainSpot = (current: SetTags, spot: PainSpot): SetTags => {
  const { pain } = current;
  if (spot.side === null) {
    const rest = pain.filter(p => !samePart(p, spot));
    return { ...current, pain: rest.length < pain.length ? rest : [...pain, spot] };
  }
  if (pain.some(p => sameSpot(p, spot))) {
    return { ...current, pain: pain.filter(p => !sameSpot(p, spot)) };
  }
  const whole = pain.find(p => samePart(p, spot) && p.side === null);
  if (whole) {
    const other: PainSide = spot.side === "left" ? "right" : "left";
    return {
      ...current,
      pain: pain.map(p => (p === whole ? ({ ...spot, side: other } as PainSpot) : p)),
    };
  }
  return { ...current, pain: [...pain, spot] };
};

/** e.g. "left traps", "trapezius / neck" */
export const painSpotLabel = (spot: PainSpot) => {
  const name = (
    spot.kind === "muscle" ? MUSCLE_LABEL[spot.part] : AREA_LABEL[spot.part]
  ).toLowerCase();
  return spot.side ? `${spot.side} ${name}` : name;
};

/** One label per tag for the row under a set, e.g. Hard · Pain · left traps. */
export const tagLabels = ({ tags, pain }: SetTags) =>
  tags.flatMap(tag => {
    const label = { text: TAG_LABEL[tag], color: TAG_COLOR[tag] };
    return tag === "pain"
      ? [label, ...pain.map(spot => ({ text: painSpotLabel(spot), color: TAG_COLOR.pain }))]
      : [label];
  });
