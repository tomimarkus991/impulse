import type { LabelSide, LabelSpot } from "../components/exercises/bodyAnchors";

/** Body art size (bodyPaths.ts). Repeated here so this file stays free of the big path data. */
const BODY_WIDTH = 660.46;
const BODY_HEIGHT = 1206.46;

export const CHIP_HEIGHT = 26;
/** Centre-to-centre distance between two labels in the same column */
export const LABEL_GAP = 30;
/** How far a sub-label sits in from its column's edge, leaving room for the pipe to its label */
export const SUB_INDENT = 14;
/** Extra room after a group of sub-labels, so the next label doesn't read as one of them */
export const GROUP_GAP = 14;
/** Room kept clear around a label, so it doesn't touch the body */
const PAD = 3;
/** Width set aside for a label column; the figure may reach this far into it */
const COLUMN = 96;
const COLUMN_OVERLAP = 6;
const MAX_FIGURE_WIDTH = 240;

/** Where the figure sits in a stage of this width: scale is points per body unit. */
export type FigureBox = { width: number; height: number; figX: number; scale: number };

export const figureBox = (stageWidth: number): FigureBox => {
  const figWidth = Math.max(
    0,
    Math.min(stageWidth - 2 * (COLUMN - COLUMN_OVERLAP), MAX_FIGURE_WIDTH)
  );
  const scale = figWidth / BODY_WIDTH;
  return {
    width: stageWidth,
    height: BODY_HEIGHT * scale,
    figX: (stageWidth - figWidth) / 2,
    scale,
  };
};

/** The body's outer edges, in body units: left[i] and right[i] for y = i × step, -1 where empty */
export type BodyEdges = { step: number; left: number[]; right: number[] };

/**
 * A spot to label. `follows` marks a sub-label that hangs under the label before it (glute max
 * under glutes): it has no line of its own and never swaps places.
 */
export type Spot<K extends string> = LabelSpot<K> & { follows?: boolean };

export type PlacedLabel<K extends string> = {
  key: K;
  side: LabelSide;
  /** Label's left edge and vertical centre, in stage points */
  x: number;
  y: number;
  w: number;
  /** Where its line ends, in stage points */
  ax: number;
  ay: number;
  follows?: boolean;
};

const crosses = (
  p: [number, number],
  q: [number, number],
  r: [number, number],
  t: [number, number]
) => {
  const turn = (a: [number, number], b: [number, number], c: [number, number]) =>
    Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
  return turn(p, q, r) * turn(p, q, t) < 0 && turn(r, t, p) * turn(r, t, q) < 0;
};

/**
 * Lays out the labels around the figure: each column top to bottom, every label as close to its
 * spot's height as it can get, at least LABEL_GAP below the one above, and never on a row where
 * the body (an outstretched arm) reaches into the label. Neighbours whose lines would cross swap.
 */
export const placeLabels = <K extends string>(
  spots: Spot<K>[],
  widths: Partial<Record<K, number>>,
  box: FigureBox,
  edges: BodyEdges
): PlacedLabel<K>[] => {
  const { width, height, figX, scale } = box;
  const half = CHIP_HEIGHT / 2;

  // Is a label of width w in this column free at centre y?
  const free = (side: LabelSide, w: number, y: number) => {
    const from = Math.max(0, Math.floor((y - half - PAD) / scale / edges.step));
    const to = Math.min(edges.left.length - 1, Math.ceil((y + half + PAD) / scale / edges.step));
    for (let i = from; i <= to; i++) {
      if (side === "L") {
        const x = edges.left[i];
        if (x >= 0 && figX + x * scale < w + PAD) return false;
      } else {
        const x = edges.right[i];
        if (x >= 0 && figX + x * scale > width - w - PAD) return false;
      }
    }
    return true;
  };

  const placed: PlacedLabel<K>[] = [];
  for (const side of ["L", "R"] as const) {
    const column = spots
      .filter(s => s.side === side)
      .map(s => {
        const w = widths[s.key] ?? 0;
        return {
          key: s.key,
          side,
          w,
          x: side === "L" ? (s.follows ? SUB_INDENT : 0) : width - w - (s.follows ? SUB_INDENT : 0),
          ax: figX + s.x * scale,
          ay: s.y * scale,
          y: 0,
          follows: s.follows,
        };
      })
      .sort((a, b) => a.ay - b.ay);

    let previous = -Infinity;
    let previousFollows = false;
    for (const label of column) {
      const gap = previousFollows && !label.follows ? LABEL_GAP + GROUP_GAP : LABEL_GAP;
      const lowest = Math.max(half, previous + gap);
      let best: number | null = null;
      for (let y = lowest; y <= height - half; y++) {
        if (!free(side, label.w, y)) continue;
        if (best == null || Math.abs(y - label.ay) < Math.abs(best - label.ay)) best = y;
        if (y >= label.ay) break;
      }
      // Nowhere free: as close as the gap allows, over the body if it must
      label.y = best ?? Math.min(Math.max(lowest, label.ay), height - half);
      previous = label.y;
      previousFollows = !!label.follows;
    }

    const inner = (l: (typeof column)[number]): [number, number] => [
      side === "L" ? l.x + l.w : l.x,
      l.y,
    ];
    for (let pass = 0; pass < column.length; pass++) {
      for (let i = 0; i + 1 < column.length; i++) {
        const a = column[i];
        const b = column[i + 1];
        if (
          !a.follows &&
          !b.follows &&
          crosses(inner(a), [a.ax, a.ay], inner(b), [b.ax, b.ay]) &&
          free(side, a.w, b.y) &&
          free(side, b.w, a.y)
        ) {
          [a.y, b.y] = [b.y, a.y];
          column[i] = b;
          column[i + 1] = a;
        }
      }
    }
    placed.push(...column);
  }
  return placed;
};
