import { replaceLoad } from "./ghostValues";
import type { SetDraft } from "./types";

/**
 * The exercise menu's kg (Change kg): what the sets not logged yet will use. A workout starts
 * each row at the routine's kg or last time's, whichever is heavier (progression/startingRows), so
 * the routine's kg alone can say "none" while every set carries 11 kg.
 */

type MenuExercise = { sets: { warmup: boolean }[] };

/** The planned rows not logged yet, by their planned-row index (0 is the first work set) */
export const openRows = (we: MenuExercise, ghosts: (SetDraft | null)[]) => {
  const logged = we.sets.filter(s => !s.warmup).length;
  return ghosts.flatMap((draft, index) =>
    index >= logged && draft && !draft.warmup ? [{ index, draft }] : []
  );
};

/** The next open row's kg; null when it has none or every row is logged */
export const nextRowKg = (we: MenuExercise, ghosts: (SetDraft | null)[]) => {
  const kg = openRows(we, ghosts)[0]?.draft.segments[0]?.loadKg ?? null;
  return kg && kg > 0 ? kg : null;
};

/**
 * The open rows at `kg`, to keep as planned rows: they win over last time's heavier kg, so a
 * lighter kg sticks. A band row keeps its bands.
 */
export const rowsAtKg = (we: MenuExercise, ghosts: (SetDraft | null)[], kg: number | null) =>
  openRows(we, ghosts)
    .filter(({ draft }) => !draft.segments.some(s => s.bands.length > 0))
    .map(({ index, draft }) => ({ index, draft: replaceLoad(draft, kg) }));
