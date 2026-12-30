import { useEffect, useState } from "react";

type Measured = { dismiss: () => void; measure: () => void };

/** After a drag ends, how long to wait: a fling's momentum starts right after and cancels it */
export const HINT_SETTLE_MS = 150;

/**
 * A list's coach marks while it scrolls (roadmap 9 ②): hidden, not seen, as soon as it moves, and
 * measured again once it rests, so one whose target is still fully on screen comes back.
 */
export const createHintScroll = (hints: readonly Measured[]) => {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const clear = () => {
    if (timer) clearTimeout(timer);
    timer = null;
  };
  const settled = () => {
    clear();
    hints.forEach(h => h.measure());
  };
  const moving = () => {
    clear();
    hints.forEach(h => h.dismiss());
  };
  return {
    moving,
    endDrag: () => {
      clear();
      timer = setTimeout(settled, HINT_SETTLE_MS);
    },
    settled,
    stop: clear,
  };
};

/**
 * The scroll handlers for a list with coach marks. Spread `props` on a ScrollView; an animated
 * scroll handler calls `moving`, `endDrag` and `settled` through runOnJS instead.
 */
export const useHintScroll = (...hints: Measured[]) => {
  // A hint's dismiss and measure never change, so the first render's are kept
  const [scroll] = useState(() => createHintScroll(hints));
  useEffect(() => scroll.stop, [scroll]);
  return {
    ...scroll,
    props: {
      onScrollBeginDrag: scroll.moving,
      onScrollEndDrag: scroll.endDrag,
      onMomentumScrollBegin: scroll.moving,
      onMomentumScrollEnd: scroll.settled,
    },
  };
};
