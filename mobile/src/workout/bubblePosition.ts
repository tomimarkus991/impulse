export type BubbleSide = "left" | "right";
export type BubblePosition = { side: BubbleSide; y: number };
export type BubbleBounds = {
  width: number;
  height: number;
  size: number;
  margin: number;
  top: number;
  bottom: number;
};

export const BUBBLE_KEY = "workout.bubble";

const clampY = (y: number, b: BubbleBounds) => {
  "worklet";
  const min = b.top + b.margin;
  const max = b.height - b.bottom - b.margin - b.size;
  return Math.min(Math.max(y, min), Math.max(min, max));
};

/** Where a dropped bubble settles: the nearest side edge, at its height kept on screen. */
export const snapBubble = (x: number, y: number, b: BubbleBounds): BubblePosition => {
  "worklet";
  const side: BubbleSide = x + b.size / 2 < b.width / 2 ? "left" : "right";
  return { side, y: clampY(y, b) };
};

/** The top-left point of a settled bubble. */
export const bubblePoint = (p: BubblePosition, b: BubbleBounds) => {
  "worklet";
  return {
    x: p.side === "left" ? b.margin : b.width - b.margin - b.size,
    y: clampY(p.y, b),
  };
};

/** A stored position, or the right edge two thirds down when none (or a bad one) is stored. */
export const parseBubble = (raw: string | null, b: BubbleBounds): BubblePosition => {
  try {
    const p = raw ? (JSON.parse(raw) as Partial<BubblePosition>) : null;
    if (p && (p.side === "left" || p.side === "right") && typeof p.y === "number")
      return { side: p.side, y: clampY(p.y, b) };
  } catch {
    // fall through to the default
  }
  return { side: "right", y: clampY(b.height * 0.66, b) };
};
