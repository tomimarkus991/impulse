import { replaceLoad } from "./ghostValues";
import { regionOf } from "./guardrails/regions";
import type { FixSpot } from "./guardrails/types";
import { STOP_PAIN, type PainEntry } from "./pain";
import { DEFAULT_REST_SEC } from "./restInput";
import { sortLayout, type LayoutChange } from "./templateLayout";
import type { SetDraft } from "./types";

/**
 * Milder pain (1–6) logged on a set opens "<Spot> hurt just now": rest longer, do the other
 * exercises first, and go lighter on the sets left, and the exercises still to do that load the
 * same spot go easier, are skipped or stay as they are. The score picks what is ticked and how
 * much. Pain of STOP_PAIN or more opens the stop sheet instead.
 */

type Holder = {
  id: string;
  pain?: PainEntry[] | null;
  sets: { id: string; pain?: PainEntry[] | null }[];
};

/** Every milder pain on a logged set, keyed so a reload doesn't open the sheet again */
export const mildSetPain = (exercises: Holder[]) =>
  exercises.flatMap(we =>
    we.sets.flatMap(s =>
      (s.pain ?? [])
        .filter(e => e.score > 0 && e.score < STOP_PAIN)
        .map(entry => ({
          key: `${s.id}:${entry.kind}:${entry.part}:${entry.side ?? ""}`,
          weId: we.id,
          entry,
        }))
    )
  );

/** 4–6 is "strong": more rest, a bigger cut, and every row ticked */
const strong = (score: number) => score >= 4;

export const isHead = (entry: PainEntry) => entry.kind === "joint" && entry.part === "head";

/** Rest longer is always ticked; the other two only at 4–6 */
export const easeDefaults = (score: number) => ({
  rest: true,
  move: strong(score),
  lighter: strong(score),
});

/** Seconds added to the rest: a minute at 1–3, two at 4–6 */
export const extraRestSec = (score: number) => (strong(score) ? 120 : 60);

/** "+60 s", "+2 min" */
export const extraRestText = (sec: number) =>
  sec < 120 ? `+${sec} s` : `+${Math.round(sec / 60)} min`;

/** About 75% of the last reps (60% at 4–6), rounded, at least 1 */
export const lighterReps = (lastReps: number, score: number) =>
  Math.max(1, Math.round(lastReps * (strong(score) ? 0.6 : 0.75)));

/** The share of the kg taken off: 10%, or 20% at 4–6 */
export const kgCut = (score: number) => (strong(score) ? 0.2 : 0.1);

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * `kg` less the cut, rounded to the exercise's load step (0.5 kg when it has none). At least one
 * step lighter, never below 0.
 */
export const lighterKg = (kg: number, score: number, step: number | null) => {
  const s = step && step > 0 ? step : 0.5;
  let next = round2(Math.round((kg * (1 - kgCut(score))) / s) * s);
  if (next >= kg) next = round2(kg - s);
  return Math.max(0, next);
};

const kgText = (kg: number) => `${round2(kg)} kg`;

/** "Dip", "Dip and Row", "Dip, Row and Curl", "Dip, Row and 2 more" */
export const joinNames = (names: string[]) => {
  if (names.length <= 1) return names[0] ?? "";
  if (names.length > 3) return `${names.slice(0, 2).join(", ")} and ${names.length - 2} more`;
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
};

export type EaseItem = {
  id: string;
  name: string;
  section: string;
  position: number;
  supersetGroup: string | null;
  /** Sets not logged yet; 0 once done or skipped */
  setsLeft: number;
  restSec: number | null;
};

/** The section's cards in order: a superset is one card */
const cardsOf = (items: EaseItem[], section: string) => {
  const out: EaseItem[][] = [];
  for (const i of sortLayout(items.filter(x => x.section === section))) {
    const prev = out.at(-1);
    if (prev && i.supersetGroup && prev[0].supersetGroup === i.supersetGroup) prev.push(i);
    else out.push([i]);
  }
  return out;
};

/**
 * Do accessories first: the sore exercise's card moves after the later cards in its section that
 * still have sets left. Null when none is left after it.
 */
export const moveAfterOthers = (
  items: EaseItem[],
  id: string
): { names: string[]; changes: LayoutChange[] } | null => {
  const own = items.find(i => i.id === id);
  if (!own) return null;
  const cards = cardsOf(items, own.section);
  const from = cards.findIndex(c => c.some(i => i.id === id));
  const later = cards.slice(from + 1);
  const open = later.filter(c => c.some(i => i.setsLeft > 0));
  if (!open.length) return null;
  const last = later.lastIndexOf(open.at(-1)!);
  const ordered = [
    ...cards.slice(0, from),
    ...later.slice(0, last + 1),
    cards[from],
    ...later.slice(last + 1),
  ].flat();
  const changes = ordered.flatMap((i, position) =>
    i.position === position
      ? []
      : [{ id: i.id, position, section: i.section, supersetGroup: i.supersetGroup }]
  );
  return { names: open.map(c => c.map(i => i.name).join(" + ")), changes };
};

/** Where the rest is kept: a superset rests after its last member */
export const restHolder = (items: EaseItem[], id: string) => {
  const own = items.find(i => i.id === id);
  if (!own?.supersetGroup) return own ?? null;
  return (
    items
      .filter(i => i.supersetGroup === own.supersetGroup && i.section === own.section)
      .sort((a, b) => a.position - b.position)
      .at(-1) ?? own
  );
};

export type PlannedRow = { index: number; draft: SetDraft };

export type LighterPlan = { text: string; rows: PlannedRow[] };

/**
 * Lighter sets for the open rows: with added kg, the cut off it; reps-only, an aim of about 75%
 * (60% at 4–6) of the last logged reps. Null for timed rows, band rows or none open.
 */
export const lighterPlan = ({
  score,
  open,
  lastReps,
  targetMin,
  targetMax,
  loadStepKg,
}: {
  score: number;
  open: PlannedRow[];
  lastReps: number | null;
  targetMin: number | null;
  targetMax: number | null;
  loadStepKg: number | null;
}): LighterPlan | null => {
  const rows = open.filter(({ draft }) => !draft.segments.some(s => s.bands.length > 0));
  const first = rows[0]?.draft.segments[0];
  if (!first) return null;
  const kg = first.loadKg ?? 0;
  if (kg > 0) {
    const next = lighterKg(kg, score, loadStepKg);
    const pct = Math.round(kgCut(score) * 100);
    return {
      text: `−${pct}%: ${kgText(next)}`,
      rows: rows.map(({ index, draft }) => ({ index, draft: replaceLoad(draft, next || null) })),
    };
  }
  if (first.reps == null) return null;
  const aim = lighterReps(lastReps ?? first.reps, score);
  const goal =
    targetMax != null && targetMin != null && targetMin !== targetMax
      ? `${targetMin}–${targetMax}`
      : String(targetMax ?? targetMin ?? first.reps);
  return {
    text: `Aim for ${aim} reps, not ${goal}`,
    rows: rows.map(({ index, draft }) => ({
      index,
      draft: {
        ...draft,
        segments: draft.segments.map(s => (s.reps == null ? s : { ...s, reps: aim })),
      },
    })),
  };
};

/** The line under the title: a headache gets its own words */
export const easeCopy = (entry: PainEntry) => {
  if (isHead(entry))
    return strong(entry.score)
      ? "Upside-down work is pushing the headache. Rest more, go lighter, and come back to it later."
      : "Mild headache. More rest between sets usually settles it.";
  return strong(entry.score)
    ? "This exercise is pushing the pain. Rest more, go lighter, and come back to it later."
    : "Mild pain. More rest between sets usually settles it.";
};

/** An exercise of the workout, as spotOthers needs it; `regions` from exerciseRegions */
export type SpotRow = {
  weId: string;
  exerciseId: string;
  name: string;
  section: string;
  status: string;
  regions: string[];
  /** A work set is logged on it */
  started: boolean;
  /** Sets not logged yet */
  setsLeft: number;
};

/** One exercise still to do that loads the sore spot */
export type SpotOther = {
  weId: string;
  exerciseId: string;
  name: string;
  sets: number;
  /** The easier step "Easier" swaps in; null goes to 60% instead */
  easier: { id: string; name: string } | null;
};

export type OtherChoice = "easier" | "skip" | "asis";

/**
 * The exercises still to do, outside Warm-up, that load the pain spot's region, each once. One
 * started anywhere in the workout stays out: a skip or an easier step would change its done sets.
 * The sore exercise has its own rows.
 */
export const spotOthers = (
  spot: { kind: string; part: string },
  soreWeId: string,
  rows: SpotRow[]
): SpotRow[] => {
  const region = regionOf(spot);
  const sore = rows.find(r => r.weId === soreWeId);
  const started = new Set(rows.filter(r => r.started).map(r => r.exerciseId));
  const seen = new Set<string>();
  return rows.filter(r => {
    if (r.weId === soreWeId || r.exerciseId === sore?.exerciseId) return false;
    if (r.section === "warmup" || r.status === "skipped" || r.setsLeft === 0) return false;
    if (started.has(r.exerciseId) || seen.has(r.exerciseId)) return false;
    if (!r.regions.includes(region)) return false;
    seen.add(r.exerciseId);
    return true;
  });
};

/** "3 sets at 60%", "Pistol squat negative instead" */
export const easierText = (o: SpotOther) =>
  o.easier ? `${o.easier.name} instead` : `${o.sets} ${o.sets === 1 ? "set" : "sets"} at 60%`;

export type EaseOff = {
  weId: string;
  name: string;
  entry: PainEntry;
  /** The sore exercise's sets not logged yet */
  setsLeft: number;
  /**
   * Rest longer: each exercise that keeps a rest, its new rest and the exercise it is for (the
   * sore one while it has sets left, else the others); null in Warm-up or with none
   */
  rest: {
    holders: { holderId: string; restSec: number; forWeId: string }[];
    extraSec: number;
  } | null;
  /** Do accessories first; null when nothing is left after it */
  move: { text: string; changes: LayoutChange[] } | null;
  /** Lighter sets; null when there is nothing to lighten */
  lighter: LighterPlan | null;
  defaults: { rest: boolean; move: boolean; lighter: boolean };
  /** The exercises still to do that load the same spot (spotOthers) */
  others: SpotOther[];
};

/** The pain entry's spot, as a skip or an ease back in keeps it */
export const fixSpotOf = (entry: PainEntry): FixSpot => ({
  kind: entry.kind,
  part: entry.part,
  side: entry.side ?? null,
});

/**
 * What the sheet offers for one pain; null when no row applies. With no sets left on the sore
 * exercise, only the others (and resting longer between theirs) are offered.
 */
export const easeOffFor = (
  pain: { weId: string; entry: PainEntry },
  items: EaseItem[],
  lighter: Omit<Parameters<typeof lighterPlan>[0], "score">,
  others: SpotOther[] = []
): EaseOff | null => {
  const own = items.find(i => i.id === pain.weId);
  if (!own) return null;
  const left = own.setsLeft > 0;
  if (!left && !others.length) return null;
  const score = pain.entry.score;
  const extraSec = extraRestSec(score);
  const holderFor = (weId: string) => {
    const h = restHolder(items, weId);
    return h && h.section !== "warmup"
      ? [{ holderId: h.id, restSec: (h.restSec ?? DEFAULT_REST_SEC) + extraSec, forWeId: weId }]
      : [];
  };
  const holders = left ? holderFor(own.id) : others.flatMap(o => holderFor(o.weId));
  const rest = holders.length ? { holders, extraSec } : null;
  const moved = left ? moveAfterOthers(items, own.id) : null;
  const move = moved && {
    text: `Move ${own.name} after ${joinNames(moved.names)}`,
    changes: moved.changes,
  };
  const lighterSets = left ? lighterPlan({ score, ...lighter }) : null;
  if (!rest && !move && !lighterSets && !others.length) return null;
  return {
    weId: own.id,
    name: own.name,
    entry: pain.entry,
    setsLeft: own.setsLeft,
    rest,
    move,
    lighter: lighterSets,
    defaults: easeDefaults(score),
    others,
  };
};
