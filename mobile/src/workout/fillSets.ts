import type { SegmentDraft, SetDraft } from "./types";

/**
 * "Set 1 is 20 reps · Same for sets 2–4?": after a set is saved in the editor, the exercise's
 * rows not logged yet can take what that edit changed.
 */

/** The fields an edit can change on a segment and Apply copies. */
const FIELDS = ["reps", "seconds", "loadKg", "bands", "distanceM"] as const;

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** Same number of segments, each of the same kind and side. */
const sameShape = (a: SetDraft, b: SetDraft) =>
  a.segments.length === b.segments.length &&
  a.segments.every((s, i) => s.kind === b.segments[i].kind && s.side === b.segments[i].side);

/** The set as Apply hands it on: its numbers and bands, no tags, note or style. */
const bare = (d: SetDraft): SetDraft => ({ warmup: false, segments: d.segments });

/**
 * Each row with what changed from `before` to `after`: a changed field goes onto the row's segment
 * at the same place, the rest of the row stays. A row of another shape (a drop set, per side), an
 * empty row, or an edit with nothing before takes the whole set. A row keeps its own pending tags.
 */
export const fillRows = (
  before: SetDraft | null,
  after: SetDraft,
  rows: (SetDraft | null)[]
): (SetDraft | null)[] => {
  const shaped = before && sameShape(before, after);
  const changed = shaped
    ? after.segments.map(
        (s, i) =>
          FIELDS.filter(f => !same(s[f], before.segments[i][f])) as (typeof FIELDS)[number][]
      )
    : null;
  if (changed && changed.every(c => !c.length)) return rows;
  return rows.map(row => {
    if (!row || !changed || !sameShape(row, after))
      return row?.pending ? { ...bare(after), pending: row.pending } : bare(after);
    return {
      ...row,
      segments: row.segments.map((s, i) => {
        const copy: Partial<SegmentDraft> = {};
        for (const f of changed[i]) (copy as Record<string, unknown>)[f] = after.segments[i][f];
        return { ...s, ...copy };
      }),
    };
  });
};

/** "set 2", "sets 2–4", "sets 2 and 4", from row indexes (0 is set 1). */
export const setsLabel = (indexes: number[]) => {
  const n = indexes.map(i => i + 1);
  if (n.length === 1) return `set ${n[0]}`;
  const run = n.every((v, i) => i === 0 || v === n[i - 1] + 1);
  if (run) return `sets ${n[0]}–${n.at(-1)}`;
  return `sets ${n.slice(0, -1).join(", ")} and ${n.at(-1)}`;
};
