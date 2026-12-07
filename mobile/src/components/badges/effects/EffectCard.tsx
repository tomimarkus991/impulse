import {
  Canvas,
  ColorMatrix,
  Group,
  Image as SkiaImage,
  LinearGradient,
  Rect,
} from "@shopify/react-native-skia";
import React from "react";
import type { ImageSourcePropType } from "react-native";
import { useDerivedValue } from "react-native-reanimated";
import { hueMatrix, SHINY_HUE, tierLayers, type Tier } from "../../../achievements/tiers";
import { Foil } from "./Foil";
import { Frame } from "./Frame";
import { Holo } from "./Holo";
import { useBadgeImage } from "./images";
import { Backlight, Shine, Sweep } from "./Light";
import { PrismBack } from "./Prism";
import { ShinyBurst } from "./ShinyBurst";
import { Sparks } from "./Sparks";
import type { CardMotion } from "./useCardMotion";

const BACKGROUND: Record<"rainbow" | "gold" | "prism", string[]> = {
  rainbow: ["#2c2c2b", "#121212"],
  gold: ["#5A4114", "#1C1406"],
  prism: ["#1D1235", "#06040E"],
};
const SHINY_MATRIX = hueMatrix(SHINY_HUE);

/**
 * A badge card drawn in one Skia canvas (spec 1): background or scene, the Prism aura and stars,
 * the art, Holo, Foil, sparks and shine, the light sweep, the frame, the Shiny burst. Which layers
 * show comes from `tierLayers`; how they move from `m` (frozen under reduced motion).
 */
export const EffectCard = ({
  tier,
  color,
  width,
  height,
  radius,
  stroke,
  art,
  scene,
  shiny,
  m,
}: {
  /** The tier as drawn (`visualTier`) */
  tier: Tier;
  /** The frame colour, already hue-shifted for a Shiny */
  color: string;
  width: number;
  height: number;
  radius: number;
  stroke: number;
  art: ImageSourcePropType | null;
  scene: ImageSourcePropType | null;
  shiny: boolean;
  m: CardMotion;
}) => {
  const layers = tierLayers(tier);
  const artImage = useBadgeImage(art);
  const sceneImage = useBadgeImage(layers.mural ? scene : null);
  const artSize = width * 0.92;
  const artX = (width - artSize) / 2;
  const artY = (height - artSize) / 2;
  const cx = width / 2;
  const cy = height / 2;
  // Prism: the character moves on its own against the background; Living Mural: the scene drifts
  const artMove = useDerivedValue(() =>
    layers.prism ? [{ translateX: m.tx.value * 6 }, { translateY: m.ty.value * 6 }] : []
  );
  const sceneMove = useDerivedValue(() =>
    layers.drift
      ? [
          { translateX: Math.sin((2 * Math.PI * m.t.value) / 12) * width * 0.03 - m.tx.value * 8 },
          { translateY: -m.ty.value * 6 },
          { scale: 1.08 },
        ]
      : []
  );
  const clip = { rect: { x: 0, y: 0, width, height }, rx: radius, ry: radius };

  return (
    <Canvas style={{ width, height }} pointerEvents="none">
      <Group clip={clip}>
        {sceneImage ? (
          <Group transform={sceneMove} origin={{ x: cx, y: cy }}>
            <SkiaImage image={sceneImage} x={0} y={0} width={width} height={height} fit="cover" />
          </Group>
        ) : (
          <Rect x={0} y={0} width={width} height={height}>
            <LinearGradient
              start={{ x: 0, y: 0 }}
              end={{ x: 0, y: height }}
              colors={BACKGROUND[layers.palette]}
            />
          </Rect>
        )}
        {layers.prism && (
          <PrismBack width={width} height={height} cx={cx} cy={cy} r={artSize * 0.42} m={m} />
        )}
        {layers.glow && !layers.prism && (
          <Backlight cx={cx} cy={cy} r={artSize * 0.55} color={color} m={m} />
        )}
        {artImage && (
          <Group transform={artMove}>
            <SkiaImage
              image={artImage}
              x={artX}
              y={artY}
              width={artSize}
              height={artSize}
              fit="contain"
            >
              {shiny && <ColorMatrix matrix={SHINY_MATRIX} />}
            </SkiaImage>
          </Group>
        )}
        {layers.holo && <Holo x={artX} y={artY} size={artSize} m={m} />}
        {layers.foil && <Foil width={width} height={height} palette={layers.palette} m={m} />}
        {layers.sparks && (
          <>
            <Sparks
              width={width}
              height={height}
              color={layers.palette === "gold" ? "#FFD66B" : "#FFFFFF"}
              m={m}
            />
            <Shine width={width} height={height} m={m} />
          </>
        )}
        {layers.sweep && <Sweep width={width} height={height} m={m} />}
      </Group>
      {!layers.frameless && (
        <Frame
          width={width}
          height={height}
          radius={radius}
          stroke={stroke}
          color={color}
          layers={layers}
          m={m}
        />
      )}
      {shiny && <ShinyBurst cx={cx} cy={cy} reach={width * 0.55} m={m} />}
    </Canvas>
  );
};
