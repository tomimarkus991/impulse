import type { PainSide } from "../../workout/setTags";
import { BACK, BODY_WIDTH, type BodyView } from "./bodyPaths";

const MIDDLE = BODY_WIDTH / 2;

/**
 * The person's side for a point drawn at `x`, or null in the middle. The front figure faces you,
 * so its left half is the person's right; the back figure's left half is their left.
 */
export const sideAt = (view: BodyView, x: number): PainSide | null => {
  if (Math.abs(x - MIDDLE) < 5) return null;
  return x < MIDDLE === (view !== BACK) ? "right" : "left";
};

/** Where a path starts drawing; always on its own outline */
const startX = (d: string) => Number(/^M\s*(-?[\d.]+)/.exec(d)?.[1] ?? MIDDLE);

const muscleSides = new Map<BodyView, (PainSide | null)[]>();

/**
 * The side of each of the view's muscle paths, by index. A muscle drawn once spans the middle (abs,
 * the back's traps) and has none here; Figure draws it as two halves, one per side. One drawn
 * twice is a left and right pair, and the copy that starts further left is on the figure's left
 * half. Pairs that start near the middle (quads,
 * chest) are why it compares the two rather than each with the middle.
 */
export const musclePathSides = (view: BodyView): (PainSide | null)[] => {
  const known = muscleSides.get(view);
  if (known) return known;
  const sides = view.muscles.map(({ muscle, d }) => {
    const copies = view.muscles.filter(m => m.muscle === muscle).map(m => startX(m.d));
    if (copies.length < 2) return null;
    return sideAt(view, startX(d) === Math.min(...copies) ? 0 : BODY_WIDTH);
  });
  muscleSides.set(view, sides);
  return sides;
};

/** The side of each hand path, by index */
export const handSide = (view: BodyView, d: string): PainSide | null => sideAt(view, startX(d));
