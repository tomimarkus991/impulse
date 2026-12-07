import {
  BlurMask,
  Group,
  LinearGradient,
  RoundedRect,
  SweepGradient,
} from "@shopify/react-native-skia";
import React from "react";
import { useDerivedValue } from "react-native-reanimated";
import type { Layers } from "../../../achievements/tiers";
import type { CardMotion } from "./useCardMotion";

const STEEL = ["#6E737C", "#E9ECF2", "#8C929C", "#F7F9FC", "#7A808A", "#D5D9E0", "#6E737C"];
const GOLD = ["#8A5A12", "#FFE08A", "#B8811E", "#FFF3C4", "#9C6914", "#F5C84C", "#8A5A12"];
const PRISM = [
  "#FF375F",
  "#FF9F0A",
  "#FFD60A",
  "#30D158",
  "#64D2FF",
  "#5E5CE6",
  "#BF5AF2",
  "#FF375F",
];

/**
 * The card's frame: a stroke in the tier colour; brushed metal from Steel up (gold for Gold), a
 * rainbow for Prism, with a glowing edge from Iron up (spec 1). Metal shifts with the tilt.
 */
export const Frame = ({
  width,
  height,
  radius,
  stroke,
  color,
  layers,
  m,
}: {
  width: number;
  height: number;
  radius: number;
  stroke: number;
  color: string;
  layers: Layers;
  m: CardMotion;
}) => {
  const inset = stroke / 2;
  const rect = {
    x: inset,
    y: inset,
    width: width - stroke,
    height: height - stroke,
    r: radius - inset,
  };
  const start = useDerivedValue(() => ({
    x: m.tx.value * width * 0.4,
    y: m.ty.value * height * 0.2,
  }));
  const end = useDerivedValue(() => ({
    x: width + m.tx.value * width * 0.4,
    y: height + m.ty.value * height * 0.2,
  }));
  const metal = layers.palette === "gold" ? GOLD : STEEL;
  return (
    <Group>
      {layers.glow && (
        <RoundedRect {...rect} style="stroke" strokeWidth={stroke * 2} color={color} opacity={0.8}>
          <BlurMask blur={stroke * 2.5} style="solid" />
        </RoundedRect>
      )}
      <RoundedRect {...rect} style="stroke" strokeWidth={stroke} color={color}>
        {layers.prism ? (
          <SweepGradient c={{ x: width / 2, y: height / 2 }} colors={PRISM} />
        ) : layers.brushed ? (
          <LinearGradient start={start} end={end} colors={metal} />
        ) : null}
      </RoundedRect>
    </Group>
  );
};
