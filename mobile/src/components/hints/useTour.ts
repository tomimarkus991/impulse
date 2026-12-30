import { useEffect, useState, useSyncExternalStore } from "react";
import { useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { HintId } from "../../workout/hints";
import type { HintRef, HintTarget } from "./hintController";
import { createTour } from "./tour";

/** After the screen turns ready, before the first step: the cards below mount a frame later */
const START_MS = 300;

/**
 * A tour of coach marks, one per id in order (roadmap 9 ②; see createTour). Put `refs[id]` on each
 * step's View (`collapsable={false}`), render `<CoachMark>` for `step` at `anchor`, and call
 * `stop()` from the list's onScrollBeginDrag: a scroll by hand ends the tour. `scrollBy` scrolls
 * the list by that much. `edges` are what covers the window's top and bottom, as in useHint.
 * `outside` steps point at something outside the list (a tab above it): they only need to fit
 * inside the safe area, and the list isn't scrolled for them.
 */
export const useTour = <Id extends HintId>(
  ids: readonly Id[],
  ready: boolean,
  scrollBy: (dy: number) => void,
  edges?: { top?: number; bottom?: number },
  outside?: readonly Id[]
) => {
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [{ tour, refs }] = useState(() => {
    const nodes = new Map<HintId, HintTarget>();
    const tour = createTour(ids, {
      target: id => nodes.get(id) ?? null,
      wait: (ms, then) => {
        const t = setTimeout(then, ms);
        return () => clearTimeout(t);
      },
    });
    // One ref per step, made once, so the step's View never re-attaches
    const refs = Object.fromEntries(
      ids.map(id => [
        id,
        (node: HintTarget | null) => {
          if (node) nodes.set(id, node);
          else nodes.delete(id);
        },
      ])
    ) as Record<Id, HintRef>;
    return { tour, refs };
  });
  const { step, anchor } = useSyncExternalStore(tour.subscribe, tour.view);
  const top = edges?.top ?? insets.top;
  const bottom = edges?.bottom ?? insets.bottom;
  useEffect(() => {
    const { width, height } = window;
    tour.update({
      bounds: { width, height, top, bottom },
      scrollBy,
      outside: outside && {
        ids: outside,
        bounds: { width, height, top: insets.top, bottom: insets.bottom },
      },
    });
  });
  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(tour.start, START_MS);
    return () => {
      clearTimeout(t);
      tour.stop();
    };
  }, [tour, ready]);
  return {
    step: step as Id | null,
    anchor,
    refs,
    next: tour.next,
    close: tour.close,
    stop: tour.stop,
  };
};
