import { Group, Path } from "@shopify/react-native-skia";
import React from "react";
import { useDerivedValue } from "react-native-reanimated";
import type { CardMotion } from "./useCardMotion";

const RAYS = 10;

/** A four-point sparkle of radius 1 at the origin, scaled per ray. */
const SPARKLE = "M0 -1 Q0.15 -0.15 1 0 Q0.15 0.15 0 1 Q-0.15 0.15 -1 0 Q-0.15 -0.15 0 -1 Z";

const Ray = ({
  i,
  cx,
  cy,
  reach,
  m,
}: {
  i: number;
  cx: number;
  cy: number;
  reach: number;
  m: CardMotion;
}) => {
  const a = (2 * Math.PI * i) / RAYS;
  const size = 5 + (i % 3) * 2;
  const transform = useDerivedValue(() => {
    const d = m.open.value * reach;
    return [
      { translateX: cx + Math.cos(a) * d },
      { translateY: cy + Math.sin(a) * d },
      { scale: size * (1 - m.open.value * 0.5) },
    ];
  });
  return (
    <Group transform={transform}>
      <Path path={SPARKLE} color="#FFF6C8" />
    </Group>
  );
};

/** Spec 3.6: a burst of sparkles from the middle as a Shiny card opens. */
export const ShinyBurst = ({
  cx,
  cy,
  reach,
  m,
}: {
  cx: number;
  cy: number;
  reach: number;
  m: CardMotion;
}) => {
  const opacity = useDerivedValue(() => (m.open.value >= 1 ? 0 : 1 - m.open.value));
  return (
    <Group opacity={opacity} blendMode="screen">
      {Array.from({ length: RAYS }, (_, i) => (
        <Ray key={i} i={i} cx={cx} cy={cy} reach={reach} m={m} />
      ))}
    </Group>
  );
};
