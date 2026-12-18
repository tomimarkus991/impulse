import { useIsFocused } from "expo-router";
import { useEffect } from "react";
import {
  cancelAnimation,
  Easing,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { useTilt } from "./useTilt";

/** The clock's loop in seconds; every looping effect's period divides it. */
export const LOOP = 12;
const OPEN_MS = 1200;

/**
 * What drives a card's effects, all shared values read on the UI thread:
 * - `t`: seconds, looping 0 → LOOP
 * - `open`: 0 → 1 once when the card appears (the light sweep, the Shiny burst)
 * - `tx`, `ty`: the tilt, -1…1, driven by `tiltSource`, which the card renders
 * With reduced motion on (spec 1) or `animate` false, everything stays frozen at a neutral
 * angle: t 0, open 1 (the one-off effects don't show), tilt 0. A screen out of focus (the grid
 * under a badge's detail) freezes too, so hidden cards don't spend frames.
 */
export const useCardMotion = ({ animate, tilt }: { animate: boolean; tilt: boolean }) => {
  const reduceMotion = useReducedMotion();
  const focused = useIsFocused();
  const live = animate && !reduceMotion && focused;
  const t = useSharedValue(0);
  const open = useSharedValue(live ? 0 : 1);
  useEffect(() => {
    if (!live) {
      t.value = 0;
      open.value = 1;
      return;
    }
    t.value = 0;
    t.value = withRepeat(
      withTiming(LOOP, { duration: LOOP * 1000, easing: Easing.linear }),
      -1,
      false
    );
    open.value = 0;
    open.value = withTiming(1, { duration: OPEN_MS, easing: Easing.out(Easing.cubic) });
    return () => {
      cancelAnimation(t);
      cancelAnimation(open);
    };
  }, [live, t, open]);
  const { x: tx, y: ty, source: tiltSource } = useTilt(live && tilt);
  return { t, open, tx, ty, live, tiltSource };
};

export type CardMotion = ReturnType<typeof useCardMotion>;
