import { DeviceMotion } from "expo-sensors";
import { useEffect } from "react";
import { useSharedValue, withTiming } from "react-native-reanimated";

/** Radians of tilt from the starting pose that reach the edge (-1 or 1). */
const RANGE = 0.45;
const clamp = (v: number) => Math.max(-1, Math.min(1, v));

/**
 * The phone's tilt from DeviceMotion as two shared values in -1…1: x left/right, y towards/away.
 * The pose when it starts is neutral. Off (and back to 0) while `enabled` is false or the phone
 * has no motion sensor. Readings land on the JS thread and ease into the shared values, so the
 * drawing itself stays on the UI thread.
 */
export const useTilt = (enabled: boolean) => {
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    let sub: { remove: () => void } | null = null;
    let base: { beta: number; gamma: number } | null = null;
    DeviceMotion.isAvailableAsync()
      .then(ok => {
        if (!ok || !alive) return;
        DeviceMotion.setUpdateInterval(33);
        sub = DeviceMotion.addListener(({ rotation }) => {
          if (!rotation) return;
          base ??= { beta: rotation.beta, gamma: rotation.gamma };
          x.value = withTiming(clamp((rotation.gamma - base.gamma) / RANGE), { duration: 80 });
          y.value = withTiming(clamp((rotation.beta - base.beta) / RANGE), { duration: 80 });
        });
      })
      .catch(e => console.warn("Badge tilt: no device motion", e));
    return () => {
      alive = false;
      sub?.remove();
      x.value = withTiming(0);
      y.value = withTiming(0);
    };
  }, [enabled, x, y]);
  return { x, y };
};
