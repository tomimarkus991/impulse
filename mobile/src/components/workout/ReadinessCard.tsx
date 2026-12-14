import { Icon } from "../ui/Icon";
import React from "react";
import { Pressable, View } from "react-native";
import Animated, { FadeOut } from "react-native-reanimated";

import { READINESS } from "../../workout/readiness";
import { P } from "../P";
import { Lip } from "../ui/Lip";
import { Battery } from "./Battery";

type Props = {
  /** The current answer, outlined when the card is reopened to change it */
  value: number | null;
  onPick: (value: number) => void;
  onDismiss: () => void;
};

const TILE = "#2c2c2b";
const TILE_PRESSED = "#353534";
const TILE_LIP = "#1a1a19";

/** The five batteries, one tap each; the current answer is outlined in its colour */
export const ReadinessPicker = ({
  value,
  onPick,
  className = "",
}: {
  value: number | null;
  onPick: (value: number) => void;
  className?: string;
}) => (
  <View className={`flex-row gap-1.5 ${className}`}>
    {READINESS.map(r => (
      <Pressable
        key={r.value}
        className="flex-1"
        accessibilityRole="button"
        accessibilityLabel={r.label}
        accessibilityState={{ selected: r.value === value }}
        onPress={() => onPick(r.value)}
      >
        {({ pressed }) => (
          <Lip
            pressed={pressed}
            lip={4}
            sink={2}
            radius={12}
            height={66}
            color={pressed ? TILE_PRESSED : TILE}
            lipColor={TILE_LIP}
            faceStyle={{
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
              paddingHorizontal: 2,
              borderWidth: 1.5,
              borderColor: r.value === value ? r.color : "transparent",
            }}
          >
            <Battery level={r} width={28} />
            <P
              className="text-[11px] text-[#c7c7cc]"
              fontFamily="Rubik-Medium"
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {r.label}
            </P>
          </Lip>
        )}
      </Pressable>
    ))}
  </View>
);

/** Asks "How ready are you to train?" at the start of a workout: one tap on a battery saves it, × skips. */
export const ReadinessCard = ({ value, onPick, onDismiss }: Props) => (
  <Animated.View exiting={FadeOut.duration(180)} className="rounded-[18px] bg-[#222221] p-3">
    <View className="flex-row items-center justify-between">
      <P className="text-[16px]" fontFamily="Rubik-SemiBold">
        How ready are you to train?
      </P>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Not now"
        onPress={onDismiss}
        hitSlop={8}
      >
        <Icon name="close" size={20} color="#8e8e93" />
      </Pressable>
    </View>
    <ReadinessPicker value={value} onPick={onPick} className="mt-3" />
  </Animated.View>
);
