import { Group, Rect, Shader } from "@shopify/react-native-skia";
import React from "react";
import { useDerivedValue } from "react-native-reanimated";
import type { Layers } from "../../../achievements/tiers";
import { foilEffect } from "./shaders";
import type { CardMotion } from "./useCardMotion";

const PALETTE: Record<Layers["palette"], number> = { rainbow: 0, gold: 1, prism: 2 };

/** Spec 1 Foil: the etched foil over the whole card, following the tilt. */
export const Foil = ({
  width,
  height,
  palette,
  m,
}: {
  width: number;
  height: number;
  palette: Layers["palette"];
  m: CardMotion;
}) => {
  const effect = foilEffect();
  const uniforms = useDerivedValue(() => ({
    size: [width, height],
    tilt: [m.tx.value, m.ty.value],
    time: m.t.value,
    palette: PALETTE[palette],
  }));
  if (!effect) return null;
  return (
    <Group blendMode="screen">
      <Rect x={0} y={0} width={width} height={height}>
        <Shader source={effect} uniforms={uniforms} />
      </Rect>
    </Group>
  );
};
