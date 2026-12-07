import { Group, LinearGradient, Rect } from "@shopify/react-native-skia";
import React from "react";
import { useDerivedValue } from "react-native-reanimated";
import type { CardMotion } from "./useCardMotion";

const RAINBOW = ["#FF375F", "#FF9F0A", "#FFD60A", "#30D158", "#64D2FF", "#BF5AF2", "#FF375F"];

/** Spec 1 Holo: a rainbow band over the art window that slides as the phone tilts. */
export const Holo = ({ x, y, size, m }: { x: number; y: number; size: number; m: CardMotion }) => {
  const start = useDerivedValue(() => ({
    x: x - size * (0.6 + m.tx.value * 0.5),
    y: y - size * (0.6 + m.ty.value * 0.5),
  }));
  const end = useDerivedValue(() => ({
    x: x + size * (1.6 - m.tx.value * 0.5),
    y: y + size * (1.6 - m.ty.value * 0.5),
  }));
  return (
    <Group clip={{ x, y, width: size, height: size }} blendMode="overlay" opacity={0.55}>
      <Rect x={x} y={y} width={size} height={size}>
        <LinearGradient start={start} end={end} colors={RAINBOW} />
      </Rect>
    </Group>
  );
};
