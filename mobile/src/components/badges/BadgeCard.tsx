import { Canvas, Group, RoundedRect } from "@shopify/react-native-skia";
import { LinearGradient } from "expo-linear-gradient";
import React from "react";
import { View, type TextStyle } from "react-native";
import { materialOf, type Material } from "../../achievements/material";
import type { BadgeState } from "../../achievements/types";
import { P } from "../P";
import { Icon } from "../ui/Icon";
import { EdgeLight, GlintLayer, MaterialLayer } from "./card/layers";
import { GlyphMark } from "./card/GlyphMark";
import { Plate } from "./card/Plate";
import { useCardMotion } from "./effects/useCardMotion";

export type BadgeSize = "thumb" | "grid" | "large";
/** A card's height over its width. */
export const RATIO = 1434 / 1024;
/** Corner radius per size. */
export const RADIUS: Record<BadgeSize, number> = { thumb: 6, grid: 14, large: 22 };
const LOCKED_INK = "#8e8e93";

/** The star a Shiny thumb shows in its corner (larger cards put it on the plate). */
const ShinyStar = () => (
  <View
    className="absolute"
    style={{
      top: 1,
      right: 1,
      // A soft shadow so the star reads on any material
      shadowColor: "#000",
      shadowOpacity: 0.6,
      shadowRadius: 3,
      shadowOffset: { width: 0, height: 0 },
    }}
  >
    <Icon name="star" size={10} />
  </View>
);

/** The text's engraving: the light edge 1.5 under the ink, or a glow for materials with a halo. */
const engraveOf = (mat: Material): TextStyle =>
  mat.halo
    ? { textShadowColor: mat.halo, textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 8 }
    : {
        textShadowColor: mat.light,
        textShadowOffset: { width: 0, height: 1.5 },
        textShadowRadius: 0.5,
      };

type CardProps = { state: BadgeState; size: BadgeSize; width: number; height: number };

/** An earned badge: its material in Skia, the engraved mark, the level plate. */
const UnlockedCard = ({ state, size, width, height, mat }: CardProps & { mat: Material }) => {
  const { badge } = state;
  const level = badge.level;
  const edge = level === "elite" ? 2 : level === "expert" ? 1 : 0;
  const shiny = state.shinyAt != null;
  const radius = RADIUS[size];
  const m = useCardMotion({
    animate: size === "large" || (size === "grid" && edge > 0),
    tilt: size === "large",
  });
  const engrave = engraveOf(mat);
  return (
    <View style={{ width, height }}>
      <Canvas style={{ width, height }} pointerEvents="none">
        <Group clip={{ rect: { x: 0, y: 0, width, height }, rx: radius, ry: radius }}>
          <MaterialLayer
            material={mat.name}
            width={width}
            height={height}
            m={m}
            still={size !== "large"}
          />
          {shiny && size === "large" && <GlintLayer width={width} height={height} m={m} />}
          {edge > 0 && size !== "thumb" && (
            <EdgeLight level={edge as 1 | 2} width={width} height={height} radius={radius} m={m} />
          )}
        </Group>
        <RoundedRect
          x={0.75}
          y={0.75}
          width={width - 1.5}
          height={height - 1.5}
          r={radius}
          style="stroke"
          strokeWidth={1.5}
          color="#FFFFFF"
          opacity={0.25}
        />
      </Canvas>
      {m.tiltSource}
      {/* The mark: what you did, engraved (a light edge under the ink) */}
      <View
        className="absolute inset-0 items-center justify-center"
        style={{ paddingHorizontal: width * 0.08 }}
        pointerEvents="none"
      >
        {size === "thumb" ? (
          <GlyphMark
            glyph={badge.mark.glyph}
            size={width * 0.75}
            ink={mat.ink}
            light={mat.light}
            halo={mat.halo}
            bold
          />
        ) : (
          <>
            <GlyphMark
              glyph={badge.mark.glyph}
              size={width * 0.27}
              ink={mat.ink}
              light={mat.light}
              halo={mat.halo}
            />
            <P
              className="text-center"
              fontFamily="Rubik-Black"
              numberOfLines={2}
              adjustsFontSizeToFit
              style={{
                color: mat.ink,
                fontSize: width * 0.18,
                lineHeight: width * 0.21,
                marginTop: width * 0.02,
                ...engrave,
              }}
            >
              {badge.mark.main}
            </P>
            {size === "large" && (
              <P
                className="text-center"
                fontFamily="Rubik-Bold"
                numberOfLines={1}
                adjustsFontSizeToFit
                style={{ color: mat.ink, fontSize: width * 0.07, ...engrave }}
              >
                {badge.mark.sub}
              </P>
            )}
          </>
        )}
      </View>
      {size === "thumb" ? (
        shiny && <ShinyStar />
      ) : (
        <View
          className={`absolute left-0 right-0 items-center ${size === "large" ? "bottom-4" : "bottom-2"}`}
          pointerEvents="none"
        >
          <Plate level={level} material={mat} word={size === "large"} shiny={shiny} />
        </View>
      )}
    </View>
  );
};

/** A badge not yet earned: a dark slab, the symbol and main line greyed, no Skia. */
const LockedCard = ({ state, size, width, height }: CardProps) => {
  const { badge } = state;
  const thumb = size === "thumb";
  return (
    <LinearGradient
      colors={["#2c2c2b", "#121212"]}
      style={{
        width,
        height,
        borderRadius: RADIUS[size],
        borderWidth: 1,
        borderColor: "#FFFFFF40",
        overflow: "hidden",
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: width * 0.08,
      }}
    >
      <View className="items-center" style={{ opacity: 0.5 }}>
        <GlyphMark
          glyph={badge.mark.glyph}
          size={thumb ? width * 0.75 : width * 0.27}
          ink={LOCKED_INK}
          light="#00000000"
          bold={thumb}
        />
        {!thumb && (
          <P
            className="text-center"
            fontFamily="Rubik-Black"
            numberOfLines={2}
            adjustsFontSizeToFit
            style={{
              color: LOCKED_INK,
              fontSize: width * 0.18,
              lineHeight: width * 0.21,
              marginTop: width * 0.02,
            }}
          >
            {badge.mark.main}
          </P>
        )}
      </View>
      {size === "large" && state.label !== "" && (
        <View className="absolute bottom-4 left-0 right-0 items-center" pointerEvents="none">
          <View className="rounded-xl px-3 py-1.5" style={{ backgroundColor: "#00000080" }}>
            <P className="text-[12px]" fontFamily="Rubik-Bold" style={{ color: LOCKED_INK }}>
              {state.label}
            </P>
          </View>
        </View>
      )}
    </LinearGradient>
  );
};

/**
 * A badge card, drawn in code (spec 3): an earned badge shows its fixed random material, the
 * engraved symbol and lines, the level plate and, for Expert and Elite, an edge light. Large
 * cards move and tilt; grid and thumb cards are one still frame (Expert and Elite grid cards keep
 * their edge light moving). A locked card is a plain dark slab.
 */
export const BadgeCard = ({
  state,
  size,
  width,
}: {
  state: BadgeState;
  size: BadgeSize;
  width: number;
}) => {
  const { badge } = state;
  const mat = materialOf(state);
  const shiny = mat != null && state.shinyAt != null;
  const height = Math.round(width * RATIO);
  const a11y = `${badge.name}${mat ? "" : ", locked"}${shiny ? ", Shiny" : ""}`;
  return (
    <View style={{ width, height }} accessibilityLabel={a11y}>
      {mat ? (
        <UnlockedCard state={state} size={size} width={width} height={height} mat={mat} />
      ) : (
        <LockedCard state={state} size={size} width={width} height={height} />
      )}
    </View>
  );
};
