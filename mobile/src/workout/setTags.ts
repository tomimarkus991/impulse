import type { IconName } from "../components/ui/Icon";
import type { Area, Muscle } from "../db/types";
import { AREA_LABEL, MUSCLE_LABEL } from "./labels";
import { DEFAULT_PAIN_SCORE, type PainEntry } from "./pain";

/**
 * Quick tags on a logged set: how it felt and what went wrong, and how it was done (Explosive…). Stored as a JSON array of
 * tag names on workout_set.tags, e.g. ["hard","pain"]. Where it hurt is no longer in that string: the spots,
 * each with a score, are pain rows (see workout/pain.ts); the "pain" tag is only the on/off flag.
 */

/** How the set felt and what went wrong */
export const FEEL_TAGS = ["easy", "hard", "pain", "badForm", "failed"] as const;
/** How the reps were done; the set editor offers these too, so they can be picked before ✓ */
export const STYLE_TAGS = [
  "explosive",
  "slow",
  "slowEccentric",
  "paused",
  "partialRange",
  "kipping",
  // Gripped a thick bar or fat grips; offered on bar exercises only
  "thickGrip",
  // Held a bar or door frame. One chip; the side is part of the name, so it travels as one tag
  "assisted",
  "assistedLeft",
  "assistedRight",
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

export type SetTags = { tags: Tag[]; pain: PainEntry[] };

export const EMPTY_TAGS: SetTags = { tags: [], pain: [] };

export const TAG_LABEL: Record<Tag, string> = {
  easy: "Easy",
  hard: "Hard",
  pain: "Pain",
  badForm: "Bad form",
  failed: "Failed",
  explosive: "Explosive",
  slow: "Slow",
  slowEccentric: "Slow eccentric",
  paused: "Paused",
  partialRange: "Partial range",
  kipping: "Kipping",
  thickGrip: "Thick grip",
  assisted: "Used assistance",
  assistedLeft: "Used assistance (L)",
  assistedRight: "Used assistance (R)",
};

export const TAG_COLOR: Record<Tag, string> = {
  easy: "#30D158",
  hard: "#FF453A",
  pain: "#FF9F0A",
  badForm: "#BF5AF2",
  failed: "#8E8E93",
  explosive: "#FFD60A",
  slow: "#5E5CE6",
  slowEccentric: "#0A84FF",
  paused: "#64D2FF",
  partialRange: "#AC8E68",
  kipping: "#FF6482",
  thickGrip: "#A2845E",
  assisted: "#30B0C7",
  assistedLeft: "#30B0C7",
  assistedRight: "#30B0C7",
};

/** The icon before each chip's label, drawn in the tag's colour */
export const TAG_ICON: Record<Tag, IconName> = {
  easy: "battery-full",
  hard: "flame",
  pain: "pain",
  badForm: "warning",
  failed: "ban",
  explosive: "bolt",
  slow: "hourglass",
  slowEccentric: "arrow-down",
  paused: "pause",
  partialRange: "half-range",
  kipping: "swing",
  thickGrip: "barbell",
  assisted: "hand",
  assistedLeft: "hand",
  assistedRight: "hand",
};

const ASSIST_HINT = "Held a bar, door frame or other support with your hands.";

/** What each "How you did it" tag means, shown under the chips once one is picked */
export const STYLE_HINT: Record<StyleTag, string> = {
  explosive: "Lifted as fast as you could, lowering still controlled.",
  slow: "Slow both ways, about 3 s up and 3 s down.",
  slowEccentric: "Lowered slowly (3–5 s), lifted at normal speed.",
  paused: "Held still 1–2 s at the bottom or hardest point of each rep.",
  partialRange: "Didn't use the full range, e.g. half reps.",
  kipping: "Swung or drove with the hips to help the rep, e.g. kipping pull-ups.",
  thickGrip: "Held a thick bar or fat grips, which works the grip harder.",
  assisted: ASSIST_HINT,
  assistedLeft: ASSIST_HINT,
  assistedRight: ASSIST_HINT,
};

/**
 * The style tag to explain: the one just picked while still on, else the last one on. Null when
 * none is on.
 */
export const hintedStyle = (picked: StyleTag | null, on: readonly Tag[]): StyleTag | null =>
  picked && on.includes(picked) ? picked : (STYLE_TAGS.filter(t => on.includes(t)).at(-1) ?? null);

export const isStyleTag = (tag: Tag): tag is StyleTag =>
  (STYLE_TAGS as readonly string[]).includes(tag);

/** The set's style tags swapped for `style`; how it felt and pain stay. */
export const withStyle = (current: SetTags, style: StyleTag[]): SetTags => {
  const tags = [...current.tags.filter(t => !isStyleTag(t)), ...style];
  return { tags: TAGS.filter(t => tags.includes(t)), pain: current.pain };
};

/** "Used assistance" on both sides, or one side of a per-side set */
export const ASSIST_TAGS = ["assisted", "assistedLeft", "assistedRight"] as const;
export type AssistTag = (typeof ASSIST_TAGS)[number];
export type AssistSide = "left" | "right" | "both";

const isAssist = (tag: string): tag is AssistTag =>
  (ASSIST_TAGS as readonly string[]).includes(tag);

// Moves you can do holding on with a hand: every pistol squat variation and the dragon squat
const ASSISTABLE = /pistol|dragon squat/i;

// Moves done holding a bar, by name: "Bar triceps extension", "Straight bar dip", pull-ups
const BAR_NAME = /\bbars?\b|barbell|\bez[- ]?bar|\bpull-?ups?\b|\bchin-?ups?\b/i;

/**
 * The "How you did it" chips for an exercise: the side variants of "Used assistance" never get a
 * chip of their own, and the chip shows only on moves you can hold on through. Thick grip shows
 * only on bar exercises: a loaded bar (`onBar`) or a bar in the name. Either shows anyway when the
 * set already has it, so it can be turned off.
 */
export const styleTagsFor = (
  exerciseName: string,
  on: readonly Tag[] = [],
  { onBar = false }: { onBar?: boolean } = {}
): StyleTag[] =>
  STYLE_TAGS.filter(t => {
    if (t === "thickGrip") return onBar || BAR_NAME.test(exerciseName) || on.includes("thickGrip");
    return (
      !isAssist(t) || (t === "assisted" && (ASSISTABLE.test(exerciseName) || on.some(isAssist)))
    );
  });

/** Which side "Used assistance" is on, null when it is off */
export const assistSide = (tags: readonly Tag[]): AssistSide | null => {
  const tag = tags.find(isAssist);
  return tag === "assistedLeft" ? "left" : tag === "assistedRight" ? "right" : tag ? "both" : null;
};

/** `tags` with "Used assistance" on `side` (null turns it off), in TAGS order */
export const withAssist = <T extends Tag>(tags: readonly T[], side: AssistSide | null): T[] => {
  const tag: AssistTag =
    side === "left" ? "assistedLeft" : side === "right" ? "assistedRight" : "assisted";
  const next: Tag[] = [...tags.filter(t => !isAssist(t)), ...(side ? [tag] : [])];
  return TAGS.filter(t => next.includes(t)) as T[];
};

const isTag = (s: string): s is Tag => (TAGS as readonly string[]).includes(s);

const sameSpot = (a: PainSpot, b: PainSpot) =>
  a.kind === b.kind && a.part === b.part && a.side === b.side;
const samePart = (a: PainSpot, b: PainSpot) => a.kind === b.kind && a.part === b.part;

/** Reads the stored column: known tag names only; spot strings, unknown and duplicate entries are ignored. */
export const parseSetTags = (raw: string | null | undefined): SetTags => {
  let list: unknown;
  try {
    list = JSON.parse(raw ?? "[]");
  } catch {
    return EMPTY_TAGS;
  }
  if (!Array.isArray(list)) return EMPTY_TAGS;
  const tags: Tag[] = [];
  for (const item of list) {
    if (typeof item !== "string" || item.includes(":") || !isTag(item)) continue;
    if (!tags.includes(item)) tags.push(item);
  }
  return { tags: TAGS.filter(t => tags.includes(t)), pain: [] };
};

/** The column value, tag names in TAGS order; the pain spots are stored as pain rows. */
export const serializeSetTags = ({ tags }: SetTags): string =>
  JSON.stringify(TAGS.filter(t => tags.includes(t)));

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
  // Any side of "Used assistance" counts as on: the chip turns them all off, or on for both sides
  if (isAssist(tag))
    return {
      ...current,
      tags: withAssist(current.tags, assistSide(current.tags) ? null : "both"),
    };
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

const newEntry = (spot: PainSpot) => ({ ...spot, score: DEFAULT_PAIN_SCORE }) as PainEntry;

/**
 * A tap on the body. A part with no side turns off every side of it, or turns itself on. One side
 * of a part picked as a whole leaves the other side.
 */
export const togglePainSpot = (current: SetTags, spot: PainSpot): SetTags => {
  const { pain } = current;
  if (spot.side === null) {
    const rest = pain.filter(p => !samePart(p, spot));
    return { ...current, pain: rest.length < pain.length ? rest : [...pain, newEntry(spot)] };
  }
  if (pain.some(p => sameSpot(p, spot))) {
    return { ...current, pain: pain.filter(p => !sameSpot(p, spot)) };
  }
  const whole = pain.find(p => samePart(p, spot) && p.side === null);
  if (whole) {
    const other: PainSide = spot.side === "left" ? "right" : "left";
    return {
      ...current,
      pain: pain.map(p =>
        p === whole ? ({ ...spot, side: other, score: whole.score } as PainEntry) : p
      ),
    };
  }
  return { ...current, pain: [...pain, newEntry(spot)] };
};

/** e.g. "left traps", "trapezius / neck" */
export const painSpotLabel = (spot: PainSpot) => {
  const name = (
    spot.kind === "muscle" ? MUSCLE_LABEL[spot.part] : AREA_LABEL[spot.part]
  ).toLowerCase();
  return spot.side ? `${spot.side} ${name}` : name;
};

/** One label per tag for the row under a set, e.g. Hard · Pain · left traps · 3. */
export const tagLabels = ({ tags, pain }: SetTags) =>
  tags.flatMap(tag => {
    const label = { text: TAG_LABEL[tag], color: TAG_COLOR[tag] };
    return tag === "pain"
      ? [
          label,
          ...pain.map(spot => ({
            text: `${painSpotLabel(spot)} · ${spot.score}`,
            color: TAG_COLOR.pain,
          })),
        ]
      : [label];
  });
