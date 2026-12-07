import { Circle, Group, LinearGradient, RadialGradient, Rect } from "@shopify/react-native-skia";
import React from "react";
import { useDerivedValue } from "react-native-reanimated";
import type { CardMotion } from "./useCardMotion";

type Box = { width: number; height: number };

/** Spec 1 Grip: a soft white band sweeping across once as the card opens. */
export const Sweep = ({ width, height, m }: Box & { m: CardMotion }) => {
  const opacity = useDerivedValue(() => Math.sin(Math.PI * m.open.value) * 0.55);
  const transform = useDerivedValue(() => [{ translateX: (m.open.value * 2 - 1) * width * 1.4 }]);
  return (
    <Group opacity={opacity} transform={transform} blendMode="screen">
      <Rect x={0} y={0} width={width} height={height}>
        <LinearGradient
          start={{ x: 0, y: 0 }}
          end={{ x: width, y: height * 0.6 }}
          colors={["#FFFFFF00", "#FFFFFF00", "#FFFFFFCC", "#FFFFFF00", "#FFFFFF00"]}
          positions={[0, 0.38, 0.5, 0.62, 1]}
        />
      </Rect>
    </Group>
  );
};

/** Spec 1 Iron: a slow pulsing backlight behind the art, in the frame colour. */
export const Backlight = ({
  cx,
  cy,
  r,
  color,
  m,
}: {
  cx: number;
  cy: number;
  r: number;
  color: string;
  m: CardMotion;
}) => {
  const opacity = useDerivedValue(() => 0.45 + 0.25 * Math.sin((2 * Math.PI * m.t.value) / 4));
  return (
    <Circle cx={cx} cy={cy} r={r} opacity={opacity}>
      <RadialGradient c={{ x: cx, y: cy }} r={r} colors={[`${color}AA`, `${color}00`]} />
    </Circle>
  );
};

/** Spec 1 Gold: a white shine across the card that follows the tilt and drifts with time. */
export const Shine = ({ width, height, m }: Box & { m: CardMotion }) => {
  const transform = useDerivedValue(() => [
    {
      translateX: m.tx.value * width * 0.5 + Math.sin((2 * Math.PI * m.t.value) / 6) * width * 0.15,
    },
    { translateY: m.ty.value * height * 0.2 },
  ]);
  return (
    <Group transform={transform} blendMode="screen" opacity={0.5}>
      <Rect x={-width} y={0} width={width * 3} height={height}>
        <LinearGradient
          start={{ x: 0, y: 0 }}
          end={{ x: width, y: height }}
          colors={["#FFFFFF00", "#FFF6D500", "#FFF6D599", "#FFF6D500", "#FFFFFF00"]}
          positions={[0, 0.42, 0.5, 0.58, 1]}
        />
      </Rect>
    </Group>
  );
};
