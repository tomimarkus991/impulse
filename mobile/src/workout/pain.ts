import type { SelectPain } from "../db/types";
import { AREAS, MUSCLES, type Area, type Muscle } from "../db/types";
import type { PainSpot } from "./setTags";

/**
 * A spot that hurt with how much, 1–10. Stored one row per spot in the pain table: a set's pain,
 * an injured day's, or pain logged on any day. The guardrails read only that table.
 */
export type PainEntry = PainSpot & { score: number };

/** A spot picked on the body starts here, so marking one stays a single tap */
export const DEFAULT_PAIN_SCORE = 3;

const clamp = (n: number) => Math.min(10, Math.max(1, Math.round(n)));

const sameSpot = (a: PainSpot, b: PainSpot) =>
  a.kind === b.kind && a.part === b.part && a.side === b.side;

/** The list with `spot`'s score set to `score` (1–10). */
export const withScore = <T extends PainEntry>(entries: T[], spot: PainSpot, score: number): T[] =>
  entries.map(e => (sameSpot(e, spot) ? { ...e, score: clamp(score) } : e));

/** Rows to insert for these entries on `date`, linked to a set and/or workout when given. */
export const painRows = (
  entries: PainEntry[],
  link: { date: string; setId?: string; workoutId?: string },
  newId: () => string
): SelectPain[] =>
  entries.map(e => ({
    id: newId(),
    date: link.date,
    kind: e.kind,
    part: e.part,
    side: e.side,
    score: clamp(e.score),
    setId: link.setId ?? null,
    workoutId: link.workoutId ?? null,
    note: null,
  }));

const isMuscle = (s: string): s is Muscle => (MUSCLES as readonly string[]).includes(s);
const isArea = (s: string): s is Area => (AREAS as readonly string[]).includes(s);

/** Stored rows as entries; a row with an unknown part or side is dropped. */
export const entriesFromRows = (rows: SelectPain[]): PainEntry[] =>
  rows.flatMap((r): PainEntry[] => {
    const side = r.side === "left" || r.side === "right" ? r.side : null;
    if (r.side != null && side === null) return [];
    const score = clamp(r.score);
    if (r.kind === "muscle" && isMuscle(r.part))
      return [{ kind: "muscle", part: r.part, side, score }];
    if (r.kind === "joint" && isArea(r.part)) return [{ kind: "joint", part: r.part, side, score }];
    return [];
  });
