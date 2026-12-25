import type { ExerciseKind } from "../db/types";
import { formatSeconds } from "./formatTarget";
import type { SegmentDraft } from "./types";
import { formatKm } from "./run";
import { isActivity } from "./activityClock";

/** `skipped`: skipped this once; it holds its row but counts as neither done nor planned */
type FlowSet = { warmup: boolean; skipped?: boolean };
type FlowExercise = {
  id: string;
  status: string;
  plannedSets: number;
  sets: FlowSet[];
  /** A duration or distance exercise logs one set when its clock ends (see activityClock) */
  exercise?: { kind: string };
  timed?: boolean;
};

/** One row on a card: a confirmed set, or a planned row showing ghost `ghostIndex`. */
export type CardRow = {
  index: number;
  /** "W" for warm-ups, otherwise the work set number */
  label: string;
  confirmed: boolean;
  ghostIndex: number | null;
};

const workSets = (we: { sets: FlowSet[] }) => we.sets.filter(s => !s.warmup).length;

/**
 * Rows of one exercise. Rows map to confirmed sets in the order they were confirmed; a warm-up adds
 * a row, so the planned work rows stay. Unconfirmed rows take the next ghosts in turn.
 */
export const exerciseRows = (sets: FlowSet[], ghostCount: number): CardRow[] => {
  const warmups = sets.filter(s => s.warmup).length;
  const count = Math.max(ghostCount + warmups, sets.length);
  let work = 0;
  return Array.from({ length: count }, (_, i) => {
    const set = sets[i];
    if (set) {
      if (!set.warmup) work++;
      return { index: i, label: set.warmup ? "W" : `${work}`, confirmed: true, ghostIndex: null };
    }
    const ghostIndex = i - warmups;
    return { index: i, label: `${ghostIndex + 1}`, confirmed: false, ghostIndex };
  });
};

/** The sets planned: an activity is one, whatever its routine says, even when added today */
const plannedOf = (we: FlowExercise) =>
  we.exercise && isActivity(we.exercise.kind, we.timed) ? 1 : we.plannedSets;

/** Done once its confirmed work sets reach the plan. Exercises added in the session never auto-complete. */
export const isDone = (we: FlowExercise) =>
  we.status !== "skipped" && plannedOf(we) > 0 && workSets(we) >= plannedOf(we);

export type CardState = "open" | "done" | "skipped";

/** Every work set was skipped one by one (e.g. through the warm-up timer's Skip) */
const allSetsSkipped = (we: { sets: FlowSet[] }) => {
  const work = we.sets.filter(s => !s.warmup);
  return work.length > 0 && work.every(s => s.skipped);
};

/**
 * A card (one exercise or a superset) is done when every member that isn't skipped is done. A
 * member whose sets were all skipped counts as skipped once its rows are filled.
 */
export const cardState = (members: FlowExercise[]): CardState => {
  const active = members.filter(m => m.status !== "skipped" && !(isDone(m) && allSetsSkipped(m)));
  if (!active.length) return "skipped";
  return active.every(isDone) ? "done" : "open";
};

/** A superset row: the member's row index, and the round it is done in (0 is the first). */
export type OrderedRow = { memberId: string; row: number; tag: string; round: number };

/**
 * Superset rows in the order performed: round by round, members in card order (A1, A2, A1, A2…).
 * A member's warm-ups (its first `warmups` rows) come in the first round right before its set 1,
 * so they don't push its work sets a round later. A member with fewer rows sits out later rounds.
 */
export const supersetOrder = (
  group: string,
  members: { id: string; rows: number; warmups?: number }[]
): OrderedRow[] => {
  const work = (m: { rows: number; warmups?: number }) => m.rows - (m.warmups ?? 0);
  const rounds = Math.max(0, ...members.map(work));
  const order: OrderedRow[] = [];
  for (let round = 0; round < rounds; round++) {
    members.forEach((m, i) => {
      const tag = `${group}${i + 1}`;
      const warmups = m.warmups ?? 0;
      if (round === 0)
        for (let row = 0; row < warmups; row++) order.push({ memberId: m.id, row, tag, round });
      if (round < work(m)) order.push({ memberId: m.id, row: warmups + round, tag, round });
    });
  }
  return order;
};

/** The first row still to do, passing over skipped members; null when everything is confirmed. */
export const nextRow = (
  order: OrderedRow[],
  members: { id: string; status: string; sets: FlowSet[] }[]
): OrderedRow | null =>
  order.find(r => {
    const m = members.find(x => x.id === r.memberId);
    return !!m && m.status !== "skipped" && r.row >= m.sets.length;
  }) ?? null;

/**
 * Confirmed work sets over planned ones. Skipped exercises don't count; sets beyond the plan raise
 * both sides, so the bar never passes full.
 */
export const workoutProgress = (exercises: FlowExercise[]) => {
  let done = 0;
  let planned = 0;
  for (const we of exercises) {
    if (we.status === "skipped") continue;
    const skipped = we.sets.filter(s => s.skipped).length;
    const work = workSets(we) - skipped;
    done += work;
    planned += Math.max(plannedOf(we) - skipped, work);
  }
  return { done, planned, ratio: planned ? done / planned : 0 };
};

const blockValue = (s: SegmentDraft, kind: ExerciseKind) =>
  kind === "reps"
    ? `${s.reps ?? 0}`
    : kind === "time"
      ? formatSeconds(s.seconds ?? 0)
      : kind === "distance" && s.distanceM
        ? `${formatKm(s.distanceM)} km`
        : `${Math.round((s.seconds ?? 0) / 60)} min`;

/** A set in a few characters: blocks joined with "+", per-side sets as "5/5". */
export const shortSet = (segments: SegmentDraft[], kind: ExerciseKind) => {
  const side = (s: SegmentDraft["side"]) =>
    segments
      .filter(x => x.side === s)
      .map(x => blockValue(x, kind))
      .join("+");
  const both = side("both");
  const sided = [side("left"), side("right")].filter(Boolean).join("/");
  return [both, sided].filter(Boolean).join(" ");
};

/** The collapsed card line: "Chin-up · 10, 9, 8", "Chin-up · skipped · Protecting: Traps". */
export const summaryLine = (
  members: {
    name: string;
    kind: ExerciseKind;
    status: string;
    sets: { warmup: boolean; skipped?: boolean; segments: SegmentDraft[] }[];
    /** Why it was skipped, e.g. "Protecting: Traps": skipLabel's text, as the line is one string */
    skip?: string | null;
  }[]
) =>
  members
    .map(m => {
      if (m.status === "skipped") return [m.name, "skipped", m.skip].filter(Boolean).join(" · ");
      if (allSetsSkipped(m)) return `${m.name} · skipped`;
      const values = m.sets
        .filter(s => !s.warmup && !s.skipped)
        .map(s => shortSet(s.segments, m.kind));
      return values.length ? `${m.name} · ${values.join(", ")}` : m.name;
    })
    .join("   ");

type UpMember = { id: string; name: string; status: string; sets: FlowSet[]; rows: number };

/**
 * The set to do next, for the rest timer: the first open row from card `fromCardIndex` onward,
 * wrapping round to earlier cards. Superset rows go round by round. Null when every row is done.
 * `set` is the work set number shown on that row (warm-ups don't count).
 */
export const nextUp = (
  cards: UpMember[][],
  fromCardIndex: number
): { name: string; set: number } | null => {
  const r = nextSetAt(cards, fromCardIndex);
  if (!r) return null;
  const m = cards.flat().find(x => x.id === r.memberId)!;
  return { name: m.name, set: r.row - m.sets.filter(s => s.warmup).length + 1 };
};

/**
 * The row to ✓ next: the first open row from card `fromCardIndex` onward, wrapping round to
 * earlier cards, superset rows round by round. Null when every row is done.
 */
export const nextSetAt = (
  cards: Omit<UpMember, "name">[][],
  fromCardIndex: number
): { memberId: string; row: number } | null => {
  for (let i = 0; i < cards.length; i++) {
    const members = cards[(fromCardIndex + i) % cards.length];
    const order =
      members.length > 1
        ? supersetOrder(
            "",
            members.map(m => ({ ...m, warmups: m.sets.filter(s => s.warmup).length }))
          )
        : Array.from({ length: members[0].rows }, (_, row) => ({
            memberId: members[0].id,
            row,
            tag: "",
            round: row,
          }));
    const r = nextRow(order, members);
    if (r) return { memberId: r.memberId, row: r.row };
  }
  return null;
};

/** The card holding the set logged last (by its time), or the first card before any set */
export const lastLoggedCard = (cards: { sets: { completedAt?: string }[] }[][]) => {
  let best = 0;
  let latest = "";
  cards.forEach((members, i) =>
    members.forEach(m =>
      m.sets.forEach(s => {
        if (s.completedAt && s.completedAt > latest) {
          latest = s.completedAt;
          best = i;
        }
      })
    )
  );
  return best;
};

/** The rest timer's line: "Next: Chin-up · set 3", or "Last set done" when nothing is left. */
export const nextUpText = (up: { name: string; set: number } | null) =>
  up ? `Next: ${up.name} · set ${up.set}` : "Last set done";

/**
 * Warm-ups come before work sets: a set can be a warm-up only while every set before it is
 * one. `setId` is the set being edited; without it, a new set after the last.
 */
export const canWarmupAt = (sets: { id: string; warmup: boolean }[], setId?: string) => {
  const index = setId ? sets.findIndex(s => s.id === setId) : sets.length;
  return sets.slice(0, index < 0 ? sets.length : index).every(s => s.warmup);
};
