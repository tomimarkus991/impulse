import { isHintSeen, markHintSeen, markHintsSeen } from "../../settings/hintsSeen";
import type { HintId } from "../../workout/hints";
import type { MenuAnchor } from "../ui/PopoverMenu";
import type { HintTarget } from "./hintController";
import { insideBounds, type HintBounds } from "./hintPlace";
import { claimHintSlot, hintSlotHolder, releaseHintSlot, subscribeHintSlot } from "./hintSlot";

/** How long a scroll to the next step takes to settle before it is measured */
export const TOUR_SETTLE_MS = 400;

export type TourView = { step: HintId | null; anchor: MenuAnchor | null };

export type TourDeps = {
  /** The step's target View; null when it isn't rendered */
  target: (id: HintId) => HintTarget | null;
  /** Runs `then` after `ms`; returns a cancel */
  wait: (ms: number, then: () => void) => () => void;
};

/**
 * The screen's side: where targets must sit, and how to scroll its list (down for positive).
 * `outside` steps' targets sit outside the list (a tab above it): they must fit their own bounds,
 * and are never scrolled to.
 */
export type TourScreen = {
  bounds: HintBounds;
  scrollBy: (dy: number) => void;
  outside?: { ids: readonly HintId[]; bounds: HintBounds };
};

const NONE: TourView = { step: null, anchor: null };

/**
 * A run of coach marks, one after another (the Progress tour, roadmap 9 ②), without React
 * (useTour wraps it). Each step's target is scrolled into view, measured once the scroll settles,
 * then shown. A step whose target isn't rendered, has no size or can't be brought fully into
 * view is skipped and not marked seen; steps seen before are passed over. `next` marks the step
 * seen and goes on; `close` (✕) ends the tour and marks every step seen; `stop` (a scroll by hand,
 * the screen going) ends it and marks nothing.
 */
export const createTour = (ids: readonly HintId[], deps: TourDeps) => {
  let running = false;
  let index = -1;
  let view: TourView = NONE;
  let waitingSlot = false;
  let cancelWait: (() => void) | null = null;
  let offSlot: (() => void) | null = null;
  let screen: TourScreen = {
    bounds: { width: 0, height: 0, top: 0, bottom: 0 },
    scrollBy: () => {},
  };
  const listeners = new Set<() => void>();

  const set = (next: TourView) => {
    if (next.step === view.step && next.anchor === view.anchor) return;
    view = next;
    listeners.forEach(l => l());
  };
  const hideStep = () => {
    if (view.step) releaseHintSlot(view.step);
    set(NONE);
  };
  const finish = () => {
    running = false;
    waitingSlot = false;
    cancelWait?.();
    cancelWait = null;
    offSlot?.();
    offSlot = null;
    hideStep();
  };

  const tryStep = (scrolled: boolean) => {
    const id = ids[index];
    const node = deps.target(id);
    if (!node) return advance();
    node.measureInWindow((x, y, width, height) => {
      if (!running || ids[index] !== id) return;
      const anchor = { x, y, width, height };
      // Rendered as nothing (NextWorkoutCard with no group behind): skipped
      if (!width || !height) return advance();
      const outside = screen.outside?.ids.includes(id) ? screen.outside.bounds : null;
      const b = outside ?? screen.bounds;
      if (insideBounds(anchor, b)) {
        if (!claimHintSlot(id)) {
          waitingSlot = true;
          return;
        }
        set({ step: id, anchor });
        return;
      }
      if (scrolled || outside) return advance();
      // Its top a third of the way down the part of the list that shows
      screen.scrollBy(y - (b.top + (b.height - b.top - b.bottom) / 3));
      // A measure left over from a stopped run could get here too: never keep two waits
      cancelWait?.();
      cancelWait = deps.wait(TOUR_SETTLE_MS, () => {
        cancelWait = null;
        tryStep(true);
      });
    });
  };

  const advance = () => {
    hideStep();
    index++;
    while (index < ids.length && isHintSeen(ids[index])) index++;
    if (index >= ids.length) return finish();
    tryStep(false);
  };

  const onSlot = () => {
    if (!waitingSlot || hintSlotHolder() !== null) return;
    waitingSlot = false;
    tryStep(false);
  };

  return {
    view: () => view,
    subscribe: (l: () => void) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    /** The latest bounds and scroll; read when a step is measured */
    update: (next: TourScreen) => {
      screen = next;
    },
    /** From the first step not seen yet; nothing while it runs */
    start: () => {
      if (running) return;
      running = true;
      index = -1;
      offSlot = subscribeHintSlot(onSlot);
      advance();
    },
    /** Next, or Got it on the last step */
    next: () => {
      if (!view.step) return;
      markHintSeen(view.step);
      advance();
    },
    /** ✕: ends the tour, every step seen */
    close: () => {
      if (!running) return;
      markHintsSeen(ids);
      finish();
    },
    /** A scroll by hand, or the screen going: ends the tour, nothing seen */
    stop: () => {
      if (running) finish();
    },
  };
};

export type Tour = ReturnType<typeof createTour>;
