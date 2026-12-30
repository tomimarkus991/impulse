import type { MenuAnchor } from "../ui/PopoverMenu";

/**
 * The part of the window a target must sit in to get its coach mark: the window, less what covers
 * its edges (the status bar, a slim bar, a tab bar), as distances from the top and the bottom.
 */
export type HintBounds = { width: number; height: number; top: number; bottom: number };

// measureInWindow rounds to fractions of a pixel
const SLACK = 1;

/** Whether the whole target is on screen; a target with no size (not laid out, or gone) isn't */
export const insideBounds = (a: MenuAnchor, b: HintBounds) =>
  a.width > 0 &&
  a.height > 0 &&
  a.x >= -SLACK &&
  a.y >= b.top - SLACK &&
  a.x + a.width <= b.width + SLACK &&
  a.y + a.height <= b.height - b.bottom + SLACK;

/** The bubble's widest, and its gap from the screen's sides */
export const MARK_MAX_WIDTH = 300;
export const MARK_EDGE = 12;
/** Between the target and the arrow's tip */
export const MARK_GAP = 4;
/** The arrow's height, and how close its middle may come to the bubble's rounded corners */
export const ARROW = 8;
const ARROW_INSET = 18;
/** A rough bubble height (icon row, two or three lines, the button and its lip), to pick the side with room */
export const MARK_HEIGHT = 180;

export type MarkPlace = {
  left: number;
  width: number;
  /** Under the target, pointing up; else above it, pointing down */
  below: boolean;
  /** From the window's top when below, else from its bottom, so its height needn't be known */
  top?: number;
  bottom?: number;
  /** The arrow's middle, from the bubble's left */
  arrowX: number;
};

/**
 * Where the coach mark goes: under the target when there is room, else above it when there is
 * room, else on the roomier side. Never over the target; inside the screen's sides.
 */
export const placeMark = (a: MenuAnchor, b: HintBounds): MarkPlace => {
  const width = Math.min(MARK_MAX_WIDTH, b.width - 2 * MARK_EDGE);
  const centre = a.x + a.width / 2;
  const left = Math.min(Math.max(MARK_EDGE, centre - width / 2), b.width - MARK_EDGE - width);
  const arrowX = Math.min(Math.max(ARROW_INSET, centre - left), width - ARROW_INSET);
  const roomBelow = b.height - b.bottom - (a.y + a.height);
  const roomAbove = a.y - b.top;
  const need = MARK_HEIGHT + ARROW + MARK_GAP;
  const below = roomBelow >= need || (roomAbove < need && roomBelow >= roomAbove);
  return below
    ? { left, width, below, top: a.y + a.height + MARK_GAP + ARROW, arrowX }
    : { left, width, below, bottom: b.height - a.y + MARK_GAP + ARROW, arrowX };
};

/** Where the coach mark's host sits in the window (its measureInWindow) */
export type HostFrame = { x: number; y: number; height: number };

/**
 * The place in the host's own coordinates. A host needn't fill the window: a tab screen ends
 * above the tab bar, so a bubble placed from the window's bottom would float too high.
 */
export const inHost = (p: MarkPlace, host: HostFrame, windowHeight: number) => ({
  left: p.left - host.x,
  width: p.width,
  top: p.top != null ? p.top - host.y : undefined,
  bottom: p.bottom != null ? host.y + host.height - (windowHeight - p.bottom) : undefined,
});
