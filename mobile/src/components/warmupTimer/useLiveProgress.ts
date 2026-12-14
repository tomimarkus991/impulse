import { useEffect } from "react";
import { Easing, useFrameCallback, useSharedValue, withTiming } from "react-native-reanimated";

/** A jump forward bigger than this (0–1) is a skip, not the clock running: it eases in */
const JUMP = 0.02;
/** Seconds of motion a step back may be and still count as render lag, not a real step back */
const LAG_SEC = 0.8;

/**
 * A 0–1 value that moves on its own between the timer's ticks: from `value`, read at `at` (ms since
 * epoch), it grows by `rate` per second, up to `cap`, on the UI thread every frame. So it keeps
 * moving while the JS thread is busy (logging a set at a step's end used to stall it). A new
 * tick re-anchors it; a skip forward eases over 400 ms; going back eases too, or snaps with
 * `snapBack` (a ring starting a new step). A step back of under LAG_SEC of motion (a pause landing
 * a render late) holds still instead.
 */
export const useLiveProgress = ({
  value,
  at,
  rate,
  cap = 1,
  snapBack = false,
}: {
  value: number;
  at: number;
  rate: number;
  cap?: number;
  snapBack?: boolean;
}) => {
  const base = useSharedValue(value);
  const baseAt = useSharedValue(at);
  const speed = useSharedValue(rate);
  const limit = useSharedValue(cap);
  /** What a jump still owes: eases to 0, so the shown value slides instead of leaping */
  const offset = useSharedValue(0);
  const shown = useSharedValue(value);

  useEffect(() => {
    const before = shown.value;
    const delta = value - before;
    // A pause (or the switch, or a cap) reaches here a render after the clock stopped, while the
    // frames ran on: that small step back is lag, so it holds where it is instead of twitching back
    const lag = Math.max(speed.value, rate) * LAG_SEC;
    const held = delta < 0 && -delta <= lag;
    base.value = held ? before : value;
    baseAt.value = held ? Date.now() : at;
    speed.value = rate;
    limit.value = Math.max(base.value, cap);
    if (held) offset.value = 0;
    else if (delta < 0 && snapBack) offset.value = 0;
    else if (Math.abs(delta) > JUMP) {
      offset.value = -delta;
      offset.value = withTiming(0, { duration: 400, easing: Easing.out(Easing.cubic) });
    }
    // A small difference is the tick catching up with the frames: the frames carry on from here
  }, [value, at, rate, cap, snapBack, base, baseAt, speed, limit, offset, shown]);

  useFrameCallback(() => {
    const ran = Math.max(0, (Date.now() - baseAt.value) / 1000);
    const live = Math.min(limit.value, base.value + ran * speed.value);
    shown.value = Math.min(1, Math.max(0, live + offset.value));
  });

  return shown;
};
