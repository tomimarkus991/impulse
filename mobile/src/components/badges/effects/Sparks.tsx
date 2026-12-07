import { Circle, Group } from "@shopify/react-native-skia";
import React from "react";
import { useDerivedValue } from "react-native-reanimated";
import { LOOP, type CardMotion } from "./useCardMotion";

/** Sparks on a large card; a small one draws half, each a worklet per frame */
const COUNT = 14;
/** A fixed scatter, so every card's sparks look the same frame to frame */
const rand = (i: number, salt: number) => {
  const v = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

const Spark = ({
  i,
  width,
  height,
  color,
  m,
}: {
  i: number;
  width: number;
  height: number;
  color: string;
  m: CardMotion;
}) => {
  const x = rand(i, 1) * width;
  // Whole rises per loop, so the loop has no seam
  const laps = 1 + Math.floor(rand(i, 2) * 3);
  const phase = rand(i, 3);
  const r = 0.8 + rand(i, 4) * 1.6;
  const cy = useDerivedValue(() => {
    const p = (m.t.value / LOOP) * laps + phase;
    return height + 6 - (p - Math.floor(p)) * (height + 12);
  });
  const opacity = useDerivedValue(() => Math.max(0, Math.min(1, cy.value / height)) * 0.9);
  const cx = useDerivedValue(() => x + Math.sin(m.t.value * 1.3 + i) * 3);
  return <Circle cx={cx} cy={cy} r={r} color={color} opacity={opacity} />;
};

/** Spec 1 Gold: sparks rising through the card. */
export const Sparks = ({
  width,
  height,
  color,
  m,
}: {
  width: number;
  height: number;
  color: string;
  m: CardMotion;
}) => (
  <Group blendMode="screen">
    {Array.from({ length: width < 160 ? COUNT / 2 : COUNT }, (_, i) => (
      <Spark key={i} i={i} width={width} height={height} color={color} m={m} />
    ))}
  </Group>
);
