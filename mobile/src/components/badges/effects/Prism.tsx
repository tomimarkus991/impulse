import { BlurMask, Circle, Group, SweepGradient } from "@shopify/react-native-skia";
import React from "react";
import { useDerivedValue } from "react-native-reanimated";
import type { CardMotion } from "./useCardMotion";

const AURA = ["#FF375F", "#FF9F0A", "#FFD60A", "#30D158", "#64D2FF", "#BF5AF2", "#FF375F"];
const STARS = 36;
const rand = (i: number, salt: number) => {
  const v = Math.sin(i * 91.17 + salt * 17.31) * 24634.6345;
  return v - Math.floor(v);
};

const Star = ({
  i,
  width,
  height,
  m,
}: {
  i: number;
  width: number;
  height: number;
  m: CardMotion;
}) => {
  const x = rand(i, 1) * width;
  const y = rand(i, 2) * height;
  const speed = 1 + rand(i, 3) * 2;
  const opacity = useDerivedValue(
    () => 0.25 + 0.75 * Math.abs(Math.sin(m.t.value * speed * 0.5 + i))
  );
  return <Circle cx={x} cy={y} r={0.6 + rand(i, 4)} color="#FFFFFF" opacity={opacity} />;
};

/**
 * Spec 1 Prism, behind the character: a star field that moves against the tilt, and a turning
 * rainbow aura.
 */
export const PrismBack = ({
  width,
  height,
  cx,
  cy,
  r,
  m,
}: {
  width: number;
  height: number;
  cx: number;
  cy: number;
  r: number;
  m: CardMotion;
}) => {
  const stars = useDerivedValue(() => [
    { translateX: -m.tx.value * 4 },
    { translateY: -m.ty.value * 4 },
  ]);
  const aura = useDerivedValue(() => [
    { translateX: cx },
    { translateY: cy },
    { rotate: (2 * Math.PI * m.t.value) / 12 },
    { translateX: -cx },
    { translateY: -cy },
  ]);
  return (
    <Group>
      <Group transform={stars}>
        {/* A small card draws a third of the stars: each one is a worklet per frame */}
        {Array.from({ length: width < 160 ? STARS / 3 : STARS }, (_, i) => (
          <Star key={i} i={i} width={width} height={height} m={m} />
        ))}
      </Group>
      <Group transform={aura} opacity={0.55}>
        <Circle cx={cx} cy={cy} r={r}>
          <SweepGradient c={{ x: cx, y: cy }} colors={AURA} />
          <BlurMask blur={r * 0.35} style="normal" />
        </Circle>
      </Group>
    </Group>
  );
};
