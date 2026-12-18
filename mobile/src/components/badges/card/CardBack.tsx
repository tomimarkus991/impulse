import { Canvas, Group, LinearGradient, Rect, RoundedRect, vec } from "@shopify/react-native-skia";
import React from "react";
import { View } from "react-native";
import { LEVEL_NAME, type Level } from "../../../achievements/levels";
import { P } from "../../P";
import { RADIUS as CARD_RADIUS, RATIO } from "../BadgeCard";
import { useCardMotion } from "../effects/useCardMotion";
import { EdgeLight } from "./layers";

const RADIUS = CARD_RADIUS.large;

/**
 * A large card face down: a dark slab, the Expert or Elite edge light running, the white rim and
 * only the level word. The Elite reveal shows it until the tap turns the card over.
 */
export const CardBack = ({ level, width }: { level: Level; width: number }) => {
  const height = Math.round(width * RATIO);
  const edge = level === "elite" ? 2 : level === "expert" ? 1 : 0;
  const m = useCardMotion({ animate: true, tilt: false });
  return (
    <View style={{ width, height }} accessibilityLabel={`${LEVEL_NAME[level]} badge, face down`}>
      <Canvas style={{ width, height }} pointerEvents="none">
        <Group clip={{ rect: { x: 0, y: 0, width, height }, rx: RADIUS, ry: RADIUS }}>
          <Rect x={0} y={0} width={width} height={height}>
            <LinearGradient
              start={vec(0, 0)}
              end={vec(0, height)}
              colors={["#26262a", "#111113"]}
            />
          </Rect>
          {edge > 0 && (
            <EdgeLight level={edge as 1 | 2} width={width} height={height} radius={RADIUS} m={m} />
          )}
        </Group>
        <RoundedRect
          x={0.75}
          y={0.75}
          width={width - 1.5}
          height={height - 1.5}
          r={RADIUS}
          style="stroke"
          strokeWidth={1.5}
          color="#FFFFFF"
          opacity={0.25}
        />
      </Canvas>
      <View className="absolute inset-0 items-center justify-center" pointerEvents="none">
        <P
          className="text-[13px] uppercase"
          fontFamily="Rubik-SemiBold"
          style={{ letterSpacing: 2, color: "rgba(255,255,255,0.55)" }}
        >
          {LEVEL_NAME[level]}
        </P>
      </View>
    </View>
  );
};
