import { LinearGradient } from "expo-linear-gradient";
import React from "react";
import { Image, View } from "react-native";
import { artFor, FALLBACK_ICON, sceneFor } from "../../achievements/art";
import {
  animates,
  hueShift,
  LEVEL_LOOK,
  SHINY_HUE,
  TIER_COLOR,
  tierLayers,
  tilts,
  visualTier,
  type Place,
} from "../../achievements/tiers";
import type { BadgeState } from "../../achievements/types";
import { P } from "../P";
import { Icon } from "../ui/Icon";
import { EffectCard } from "./effects/EffectCard";
import { useCardMotion } from "./effects/useCardMotion";

export type BadgeSize = Place;
const RATIO = 1434 / 1024;
const BORDER: Record<BadgeSize, number> = { thumb: 2, grid: 2, large: 3 };

/** The star a Shiny shows on every size of card (spec 1). */
const ShinyStar = ({ size }: { size: BadgeSize }) => (
  <View
    className="absolute"
    style={{
      top: size === "thumb" ? 1 : 5,
      right: size === "thumb" ? 1 : 5,
      // A soft shadow so the star reads on any art
      shadowColor: "#000",
      shadowOpacity: 0.6,
      shadowRadius: 3,
      shadowOffset: { width: 0, height: 0 },
    }}
  >
    <Icon name="star" size={size === "thumb" ? 10 : size === "grid" ? 15 : 22} />
  </View>
);

/** Skia effects, animated or frozen per spec 1 "Where it animates". Its own component: hooks. */
const EffectsCardView = ({
  state,
  size,
  width,
  height,
}: {
  state: BadgeState;
  size: BadgeSize;
  width: number;
  height: number;
}) => {
  const { badge } = state;
  const scene = sceneFor(badge.art);
  const tier = visualTier(LEVEL_LOOK[badge.level], scene != null);
  const shiny = state.shinyAt != null;
  const m = useCardMotion({ animate: animates(tier, size), tilt: tilts(size) });
  const art = artFor(badge.art);
  return (
    <View>
      <EffectCard
        tier={tier}
        color={shiny ? hueShift(TIER_COLOR[tier], SHINY_HUE) : TIER_COLOR[tier]}
        width={width}
        height={height}
        radius={size === "thumb" ? 8 : 14}
        stroke={tierLayers(tier).brushed ? BORDER[size] * 2 : BORDER[size]}
        art={art}
        scene={scene}
        shiny={shiny}
        m={m}
      />
      {m.tiltSource}
      {!art && (
        <View className="absolute inset-0 items-center justify-center" pointerEvents="none">
          <Icon name={FALLBACK_ICON[badge.kind]} size={width * 0.4} color="#FFFFFF" />
        </View>
      )}
    </View>
  );
};

/**
 * A badge card: tier frame, art on a dark gradient, the name on large cards. Large cards, and Gold
 * and Prism in the grid, draw the tier's Skia effects; every other card (and every locked one) is
 * the plain view, so a grid of many cards stays cheap. Locked cards are greyscale at 40%.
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
  const { badge, unlockedAt } = state;
  const art = artFor(badge.art);
  const tier = visualTier(LEVEL_LOOK[badge.level], sceneFor(badge.art) != null);
  const shiny = unlockedAt != null && state.shinyAt != null;
  const color = shiny ? hueShift(TIER_COLOR[tier], SHINY_HUE) : TIER_COLOR[tier];
  const height = Math.round(width * RATIO);
  const effects =
    unlockedAt != null && (size === "large" || (size === "grid" && animates(tier, "grid")));
  const lockedStyle = unlockedAt ? null : { opacity: 0.4, filter: [{ grayscale: 1 }] as const };
  const a11y = `${badge.name}${unlockedAt ? "" : ", locked"}${shiny ? ", Shiny" : ""}`;

  const name = size === "large" && (
    <View
      className="absolute bottom-0 left-0 right-0 px-3 py-2"
      style={{ backgroundColor: "rgba(0,0,0,0.55)" }}
      pointerEvents="none"
    >
      <P className="text-[17px] text-center" fontFamily="Rubik-SemiBold" numberOfLines={1}>
        {badge.name}
      </P>
    </View>
  );

  if (effects)
    return (
      <View
        style={{ width, height, borderRadius: 14, overflow: "hidden" }}
        accessibilityLabel={a11y}
      >
        <EffectsCardView state={state} size={size} width={width} height={height} />
        {name}
        {shiny && <ShinyStar size={size} />}
      </View>
    );

  return (
    <View
      style={[
        {
          width,
          height,
          borderRadius: size === "thumb" ? 8 : 14,
          borderWidth: BORDER[size],
          borderColor: color,
          overflow: "hidden",
        },
        lockedStyle,
      ]}
      accessibilityLabel={a11y}
    >
      <LinearGradient
        colors={["#2c2c2b", "#121212"]}
        style={{ flex: 1, alignItems: "center", justifyContent: "center" }}
      >
        {art ? (
          <Image
            source={art}
            style={[
              { width: width * 0.92, height: width * 0.92 },
              shiny ? { filter: [{ hueRotate: `${SHINY_HUE}deg` }] } : null,
            ]}
            resizeMode="contain"
          />
        ) : (
          <Icon name={FALLBACK_ICON[badge.kind]} size={width * 0.4} color="#FFFFFF" />
        )}
        {name}
      </LinearGradient>
      {shiny && <ShinyStar size={size} />}
    </View>
  );
};
