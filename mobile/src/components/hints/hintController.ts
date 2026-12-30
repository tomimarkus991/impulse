import { isHintSeen, markHintSeen, subscribeHintsSeen } from "../../settings/hintsSeen";
import type { HintId } from "../../workout/hints";
import type { MenuAnchor } from "../ui/PopoverMenu";
import { insideBounds, type HintBounds } from "./hintPlace";
import { claimHintSlot, hintSlotHolder, releaseHintSlot, subscribeHintSlot } from "./hintSlot";

/** What a hint needs of its target: a View, in the app */
export type HintTarget = {
  measureInWindow: (done: (x: number, y: number, width: number, height: number) => void) => void;
};

/** What goes on the target's `ref` (useHint's `targetRef`, useTour's `refs`) */
export type HintRef = (node: HintTarget | null) => void;

export type HintView = { show: boolean; anchor: MenuAnchor | null };

const HIDDEN: HintView = { show: false, anchor: null };

/**
 * One coach mark's rules, without React (useHint wraps it). It shows when it is ready, not seen,
 * its target measures fully inside the bounds and it holds the one-at-a-time slot. `close` marks
 * it seen; `dismiss` (a scroll), the target going and the screen going only hide it, so it shows
 * again the next time it is ready. Hidden by `dismiss`, it waits for the next `measure` call.
 */
export const createHint = (id: HintId) => {
  let ready = false;
  let bounds: HintBounds = { width: 0, height: 0, top: 0, bottom: 0 };
  let target: HintTarget | null = null;
  let connected = false;
  /** Hidden by a scroll: no showing again until the screen measures once more */
  let dismissed = false;
  /** Measured inside the bounds, but another hint held the slot */
  let waiting = false;
  let view: HintView = HIDDEN;
  const listeners = new Set<() => void>();

  const live = () => connected && ready && !isHintSeen(id);
  const set = (next: HintView) => {
    if (next.show === view.show && next.anchor === view.anchor) return;
    view = next;
    listeners.forEach(l => l());
  };
  const hide = () => {
    waiting = false;
    releaseHintSlot(id);
    set(HIDDEN);
  };

  const measureNow = () => {
    const node = target;
    if (!live() || !node) return;
    node.measureInWindow((x, y, width, height) => {
      // Things may have moved on while the measure was on its way
      if (!live() || dismissed || target !== node) return;
      const anchor = { x, y, width, height };
      if (!insideBounds(anchor, bounds)) return hide();
      if (!claimHintSlot(id)) {
        waiting = true;
        return;
      }
      waiting = false;
      set({ show: true, anchor });
    });
  };

  const onSlot = () => {
    if (waiting && hintSlotHolder() === null) measureNow();
  };
  // Seen on another screen, or reset in Settings
  const onSeen = () => {
    if (view.show && isHintSeen(id)) hide();
  };

  return {
    view: () => view,
    subscribe: (l: () => void) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    /** While the screen is up; the returned function is for when it goes */
    connect: () => {
      connected = true;
      const offSlot = subscribeHintSlot(onSlot);
      const offSeen = subscribeHintsSeen(onSeen);
      measureNow();
      return () => {
        connected = false;
        offSlot();
        offSeen();
        hide();
      };
    },
    update: (next: { ready: boolean; bounds: HintBounds }) => {
      const was = ready;
      const moved = (Object.keys(bounds) as (keyof HintBounds)[]).some(
        k => bounds[k] !== next.bounds[k]
      );
      ready = next.ready;
      bounds = next.bounds;
      if (!ready) {
        dismissed = false;
        hide();
      } else if (!was) measureNow();
      // New bounds mean the screen's layout moved (the safe area arriving, a list's onLayout), so
      // a target measured before that is somewhere else now
      else if (moved && !dismissed) measureNow();
    },
    /** The target's View, or null when it goes */
    setTarget: ((node: HintTarget | null) => {
      target = node;
      if (!node) hide();
      else if (!dismissed) measureNow();
    }) as HintRef,
    /** Measures again (on layout, after a scroll settles) and shows if it fits */
    measure: () => {
      dismissed = false;
      measureNow();
    },
    /**
     * Measures again while it shows (content above the target changed size), so the mark follows
     * its target; a hint hidden by a scroll stays hidden
     */
    relayout: () => {
      if (view.show) measureNow();
    },
    /** ✕, Got it, or the control itself tapped: seen for good */
    close: () => {
      markHintSeen(id);
      hide();
    },
    /** Hidden, not seen: a scroll, or the hint isn't wanted right now */
    dismiss: () => {
      dismissed = true;
      hide();
    },
  };
};

export type Hint = ReturnType<typeof createHint>;
