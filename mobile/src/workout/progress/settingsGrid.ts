import { setValues } from "./assist";
import { compareBySettings, settingRank, type ExerciseSetting } from "../settings";
import type { ProgressSet } from "./types";

export type GridCell = { row: number; col: number; count: number; lastAt: string };
export type SettingsGridData = {
  /** The first setting's options, easiest first (top row) */
  rows: string[];
  /** The second setting's options, easiest first */
  cols: string[];
  cells: GridCell[];
  /** The hardest set's cell and its reps or seconds */
  best: { row: number; col: number; text: string } | null;
};

const workOf = (s: ProgressSet) => {
  const v = setValues(s.segments, new Map());
  return {
    work: v.anyReps ?? v.anySeconds,
    text: v.anyReps != null ? `${v.anyReps} reps` : v.anySeconds != null ? `${v.anySeconds} s` : "",
  };
};

/** Spec 26's grid, for an exercise with exactly 2 list settings; null otherwise. */
export const settingsGrid = (
  sets: ProgressSet[],
  settings: ExerciseSetting[]
): SettingsGridData | null => {
  if (settings.length !== 2) return null;
  const [a, b] = settings;
  if (a.type !== "list" || b.type !== "list") return null;
  const cells = new Map<string, GridCell>();
  let best: { s: ProgressSet; work: number | null; row: number; col: number } | null = null;
  for (const s of sets) {
    const row = settingRank(a, s.settings?.[a.id]);
    const col = settingRank(b, s.settings?.[b.id]);
    if (row == null || col == null) continue;
    const key = `${row}:${col}`;
    const cell = cells.get(key) ?? { row, col, count: 0, lastAt: s.startedAt };
    cell.count += 1;
    if (s.startedAt > cell.lastAt) cell.lastAt = s.startedAt;
    cells.set(key, cell);
    const { work } = workOf(s);
    if (
      !best ||
      compareBySettings(
        { values: s.settings, work },
        { values: best.s.settings, work: best.work },
        settings
      ) > 0
    )
      best = { s, work, row, col };
  }
  return {
    rows: a.options.map(o => o.name),
    cols: b.options.map(o => o.name),
    cells: [...cells.values()],
    best: best && { row: best.row, col: best.col, text: workOf(best.s).text },
  };
};
