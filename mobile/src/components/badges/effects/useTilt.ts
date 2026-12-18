import React, { useEffect } from "react";
import {
  SensorType,
  useAnimatedSensor,
  useFrameCallback,
  useSharedValue,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";

/** Radians of tilt from the starting pose that reach the edge (-1 or 1). */
const RANGE = 0.45;
/** How quickly the shared values catch up with the sensor, in ms (time constant). */
const SMOOTH_MS = 60;
const clamp = (v: number) => {
  "worklet";
  return Math.max(-1, Math.min(1, v));
};

type Tilt = { x: SharedValue<number>; y: SharedValue<number> };

/**
 * Reads the rotation sensor while mounted and eases `x` and `y` towards it, all on the UI thread,
 * so a busy JS thread can't stall the card. The pose of the first reading is neutral. Its own
 * component because the sensor stays registered as long as its hook is mounted.
 */
const TiltSource = ({ x, y }: Tilt) => {
  const { sensor } = useAnimatedSensor(SensorType.ROTATION, { interval: "auto" });
  const base = useSharedValue<{ pitch: number; roll: number } | null>(null);
  useFrameCallback(({ timeSincePreviousFrame }) => {
    "worklet";
    const r = sensor.value;
    // Before the first reading the quaternion is all zeros
    if (r.qw === 0 && r.qx === 0 && r.qy === 0 && r.qz === 0) return;
    if (base.value == null) base.value = { pitch: r.pitch, roll: r.roll };
    const tx = clamp((r.roll - base.value.roll) / RANGE);
    const ty = clamp((r.pitch - base.value.pitch) / RANGE);
    const k = 1 - Math.exp(-(timeSincePreviousFrame ?? 16) / SMOOTH_MS);
    x.value += (tx - x.value) * k;
    y.value += (ty - y.value) * k;
  });
  return null;
};

/**
 * The phone's tilt as two shared values in -1…1: x left/right, y towards/away. The pose when it
 * starts is neutral. While `enabled` is false (or the phone has no rotation sensor) they rest at 0.
 * Render `source` somewhere in the card: it holds the sensor and only mounts while enabled.
 */
export const useTilt = (enabled: boolean) => {
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  useEffect(() => {
    if (enabled) return;
    x.value = withTiming(0);
    y.value = withTiming(0);
  }, [enabled, x, y]);
  const source = enabled ? React.createElement(TiltSource, { x, y }) : null;
  return { x, y, source };
};
