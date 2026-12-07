import { LinearGradient } from "expo-linear-gradient";
import React from "react";
import { Image, View } from "react-native";
import { artFor, FALLBACK_ICON } from "../../achievements/art";
import { TIER_COLOR } from "../../achievements/tiers";
import type { BadgeState } from "../../achievements/types";
import { P } from "../P";
import { Icon } from "../ui/Icon";

export type BadgeSize = "thumb" | "grid" | "large";
const RATIO = 1434 / 1024;
const BORDER: Record<BadgeSize, number> = { thumb: 2, grid: 2, large: 3 };

/** A badge card: tier frame, art on a dark gradient, the name on large cards. Static (v1). */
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
  const color = TIER_COLOR[badge.tier];
  const height = Math.round(width * RATIO);
  const lockedStyle = unlockedAt ? null : { opacity: 0.4, filter: [{ grayscale: 1 }] as const };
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
      accessibilityLabel={`${badge.name}${unlockedAt ? "" : ", locked"}`}
    >
      <LinearGradient
        colors={["#2c2c2b", "#121212"]}
        style={{ flex: 1, alignItems: "center", justifyContent: "center" }}
      >
        {art ? (
          <Image
            source={art}
            style={{ width: width * 0.92, height: width * 0.92 }}
            resizeMode="contain"
          />
        ) : (
          <Icon name={FALLBACK_ICON[badge.kind]} size={width * 0.4} color="#FFFFFF" />
        )}
        {size === "large" && (
          <View
            className="absolute bottom-0 left-0 right-0 px-3 py-2"
            style={{ backgroundColor: "rgba(0,0,0,0.55)" }}
          >
            <P className="text-[17px] text-center" fontFamily="Rubik-SemiBold" numberOfLines={1}>
              {badge.name}
            </P>
          </View>
        )}
      </LinearGradient>
    </View>
  );
};
