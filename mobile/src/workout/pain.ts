import type { IconName } from "../components/ui/Icon";
import type { SelectPain } from "../db/types";
import { AREAS, DIGITS, MUSCLES, type Area, type Digit, type Muscle } from "../db/types";
import { digitsOf, normalDigits, painSpotLabel, type PainSide, type PainSpot } from "./setTags";

/**
 * A spot that hurt with how much, 1–10. Stored one row per spot in the pain table: a set's pain,
 * an injured day's, pain logged on any day, or the spots an exercise was skipped for. The
 * guardrails read only that table.
 */
export type PainEntry = PainSpot & { score: number };

/**
 * Why a spot is in the pain table: it hurt, it is being protected (doesn't hurt), or it feels
 * off (not pain). Only a skipped exercise's spots have protect or off; those store score 0.
 */
export const PAIN_REASONS = ["pain", "protect", "off"] as const;
export type PainReason = (typeof PAIN_REASONS)[number];

export const REASON_ICON: Record<PainReason, IconName> = {
  pain: "pain",
  protect: "shield",
  off: "off",
};
/** The reason in words, next to its icon: the waves alone don't say what they mean */
export const REASON_WORD: Record<PainReason, string> = {
  pain: "Pain",
  protect: "Protecting",
  off: "Feels off",
};

/** The spots an exercise was skipped for today, all with one reason */
export type SkipPain = { reason: PainReason; spots: PainEntry[] };

/** A row's reason; rows from before reasons (null) or with an unknown one are pain. */
export const reasonOf = (row: Pick<SelectPain, "reason">): PainReason =>
  row.reason === "protect" || row.reason === "off" ? row.reason : "pain";

/** A spot picked on the body starts here, so marking one stays a single tap */
export const DEFAULT_PAIN_SCORE = 3;

const clamp = (n: number) => Math.min(10, Math.max(1, Math.round(n)));

type PainInfo = { word: string; sentence: string; color: string };
// Yellow to red in even steps; the picked score's card takes this colour (see PainPicker)
const PAIN_COLORS = [
  "#facc15",
  "#f7ba17",
  "#f3a719",
  "#f0951b",
  "#ed821d",
  "#e9701e",
  "#e65d20",
  "#e34b22",
  "#df3824",
  "#dc2626",
];
const painWords = (n: number): Omit<PainInfo, "color"> => {
  if (n <= 2) return { word: "Barely there", sentence: "You only notice it if you think about it" };
  if (n <= 4) return { word: "Mild pain", sentence: "Noticeable, but you train as normal" };
  if (n <= 6) return { word: "Moderate pain", sentence: "Changes how you move or what you pick" };
  if (n <= 8) return { word: "Strong pain", sentence: "Hard to ignore, changes how you move" };
  return { word: "Severe pain", sentence: "Stop training today" };
};
/** What a pain score 1–10 means: a word, a plain sentence and its colour, like rpeInfo */
export const painInfo = (n: number): PainInfo => {
  const v = clamp(n);
  return { ...painWords(v), color: PAIN_COLORS[v - 1] };
};

const sameSpot = (a: PainSpot, b: PainSpot) =>
  a.kind === b.kind && a.part === b.part && a.side === b.side;

/** The list with `spot`'s score set to `score` (1–10). */
export const withScore = <T extends PainEntry>(entries: T[], spot: PainSpot, score: number): T[] =>
  entries.map(e => (sameSpot(e, spot) ? { ...e, score: clamp(score) } : e));

/**
 * The spots this workout already named, for a skip to start from: pain on its sets and the spots
 * of exercises skipped today, each once at its highest score, newest first
 */
export const todaySpots = (
  exercises: { sets: { pain?: PainEntry[] | null }[]; skipPain?: SkipPain | null }[]
): PainEntry[] => {
  const out: PainEntry[] = [];
  const all = exercises.flatMap(we => [
    ...we.sets.flatMap(s => (s.pain ?? []).filter(e => e.score > 0)),
    ...(we.skipPain?.spots ?? []),
  ]);
  for (const e of all.reverse()) {
    const had = out.find(o => sameSpot(o, e));
    if (!had) out.push({ ...e });
    else had.score = Math.max(had.score, e.score);
  }
  return out;
};

/** A fingers spot's digits column: its fingers as JSON, or null for all five and every other spot */
const digitsColumn = (spot: PainSpot) => {
  if (spot.kind !== "joint" || spot.part !== "fingers" || !spot.digits?.length) return null;
  const digits = normalDigits(spot.digits);
  return digits?.length ? JSON.stringify(digits) : null;
};

/** The digits column read back: known fingers only; null, unreadable or all five is null (all) */
export const parseDigits = (raw: string | null | undefined): Digit[] | null => {
  if (!raw) return null;
  let list: unknown;
  try {
    list = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!Array.isArray(list)) return null;
  const digits = normalDigits(DIGITS.filter(d => list.includes(d)));
  return digits?.length ? digits : null;
};

/**
 * Rows to insert for these entries on `date`, linked to a set and/or workout when given, or to a
 * skipped exercise (workoutExerciseId) with its reason. Protect and off spots store score 0.
 */
export const painRows = (
  entries: PainEntry[],
  link: {
    date: string;
    setId?: string;
    workoutId?: string;
    workoutExerciseId?: string;
    /** A massage log's areas are stored with reason massage (workout/massage) */
    reason?: PainReason | "massage";
    logId?: string;
  },
  newId: () => string
): SelectPain[] =>
  entries.map(e => ({
    id: newId(),
    date: link.date,
    kind: e.kind,
    part: e.part,
    side: e.side,
    score: link.reason && link.reason !== "pain" ? 0 : clamp(e.score),
    setId: link.setId ?? null,
    workoutId: link.workoutId ?? null,
    note: null,
    reason: link.reason ?? null,
    workoutExerciseId: link.workoutExerciseId ?? null,
    logId: link.logId ?? null,
    digits: digitsColumn(e),
  }));

const isMuscle = (s: string): s is Muscle => (MUSCLES as readonly string[]).includes(s);
const isArea = (s: string): s is Area => (AREAS as readonly string[]).includes(s);

/** A row's spot with `score`; null for an unknown part or side. */
const entryOf = (r: SelectPain, score: number): PainEntry | null => {
  const side = r.side === "left" || r.side === "right" ? r.side : null;
  if (r.side != null && side === null) return null;
  if (r.kind === "muscle" && isMuscle(r.part)) return { kind: "muscle", part: r.part, side, score };
  if (r.kind === "joint" && isArea(r.part)) {
    const digits = r.part === "fingers" ? parseDigits(r.digits) : null;
    return { kind: "joint", part: r.part, side, ...(digits ? { digits } : null), score };
  }
  return null;
};

/** A body log's spot row as an entry; a feels-off or massaged spot has score 0 */
export const entryOfRow = (r: SelectPain): PainEntry | null =>
  entryOf(r, r.reason !== "massage" && reasonOf(r) === "pain" ? clamp(r.score) : 0);

/**
 * Stored set or day pain as entries; a row with an unknown part or side is dropped, and so is a
 * skipped exercise's spot (see skipsFromRows), which isn't pain felt in a set or on the day.
 */
export const entriesFromRows = (rows: SelectPain[]): PainEntry[] =>
  rows.flatMap(r => {
    if (r.workoutExerciseId || reasonOf(r) !== "pain") return [];
    const e = entryOf(r, clamp(r.score));
    return e ? [e] : [];
  });

/**
 * Skip spots with their reason per skipped exercise (workoutExerciseId) or skipped set (setId);
 * rows without that link are ignored.
 */
export const skipsFromRows = (
  rows: SelectPain[],
  by: "workoutExerciseId" | "setId" = "workoutExerciseId"
) => {
  const result = new Map<string, SkipPain>();
  for (const r of rows) {
    const key = r[by];
    if (!key) continue;
    const reason = reasonOf(r);
    const e = entryOf(r, reason === "pain" ? clamp(r.score) : 0);
    if (!e) continue;
    const skip = result.get(key) ?? { reason, spots: [] };
    skip.spots.push(e);
    result.set(key, skip);
  }
  return result;
};

/** Why an exercise was skipped: the reason's icon and words, drawn side by side */
export type SkipLabel = { icon: IconName; text: string };

/** "Pain: Left elbow 5", "Protecting: Traps" with the reason's icon; null with no spots. */
export const skipLabel = (skip: SkipPain | null | undefined): SkipLabel | null => {
  if (!skip?.spots.length) return null;
  const spots = skip.spots.map(spot => {
    const name = painSpotLabel(spot);
    const label = name.charAt(0).toUpperCase() + name.slice(1);
    return skip.reason === "pain" ? `${label} ${spot.score}` : label;
  });
  return {
    icon: REASON_ICON[skip.reason],
    text: `${REASON_WORD[skip.reason]}: ${spots.join(", ")}`,
  };
};

/**
 * The fingers that hurt or are being protected on `date`, per hand, in DIGITS order: from every
 * fingers row that day (a set's, a skip's, the day's, a body log's). A row without digits is all
 * five, one without a side both hands. Feels off and massage rows don't count. For a guardrail
 * such as skipping grip-heavy exercises while the thumb hurts.
 */
export const injuredDigits = (
  rows: Pick<SelectPain, "date" | "kind" | "part" | "side" | "score" | "reason" | "digits">[],
  date: string
): Record<PainSide, Digit[]> => {
  const hurt = { left: new Set<Digit>(), right: new Set<Digit>() };
  for (const r of rows) {
    if (r.date !== date || r.kind !== "joint" || r.part !== "fingers") continue;
    const hurts = r.reason !== "massage" && reasonOf(r) === "pain" && r.score > 0;
    if (!hurts && r.reason !== "protect") continue;
    const digits = digitsOf({
      kind: "joint",
      part: "fingers",
      side: null,
      digits: parseDigits(r.digits),
    });
    const sides: PainSide[] =
      r.side === "left" || r.side === "right" ? [r.side] : ["left", "right"];
    for (const side of sides) digits.forEach(d => hurt[side].add(d));
  }
  return {
    left: DIGITS.filter(d => hurt.left.has(d)),
    right: DIGITS.filter(d => hurt.right.has(d)),
  };
};

/** Pain this strong stops the workout: training through it can make it worse */
export const STOP_PAIN = 7;

type PainHolder = { pain?: PainEntry[]; skipPain: SkipPain | null };

/**
 * Every pain of STOP_PAIN or more in a workout: on a set, a skipped set or a skipped exercise.
 * Each has a key that stays the same across reloads, so only a newly logged one stops the workout.
 */
export const severePain = (
  exercises: (PainHolder & { id: string; sets: (PainHolder & { id: string })[] })[]
) => {
  const spotKey = (e: PainEntry) => `${e.kind}:${e.part}:${e.side ?? ""}`;
  const found = (id: string, h: PainHolder) => [
    ...(h.pain ?? []).map(entry => ({ key: `${id}:${spotKey(entry)}`, entry })),
    ...(h.skipPain?.reason === "pain" ? h.skipPain.spots : []).map(entry => ({
      key: `${id}:skip:${spotKey(entry)}`,
      entry,
    })),
  ];
  return exercises
    .flatMap(we => [...found(we.id, we), ...we.sets.flatMap(s => found(s.id, s))])
    .filter(f => f.entry.score >= STOP_PAIN);
};
