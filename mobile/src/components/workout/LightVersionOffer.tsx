import React, { useEffect } from "react";
import { Pressable, View } from "react-native";
import Animated, { Easing, FadeInDown, FadeOut } from "react-native-reanimated";
import type { LightVersion } from "../../workout/lightVersion";
import { P } from "../P";
import { RealButton } from "../ui/RealButton";

const ORANGE = "#ff9f0a";

export type LightOption = {
  version: LightVersion;
  title: string;
  /** "1 set per exercise · 50% load" */
  rule: string;
  /** The first exercise before and after; null when there's nothing to show */
  example: { name: string; before: string; after: string } | null;
};

/**
 * After a Wrecked or Tired answer to "How ready are you?", or while feeling unwell: a lighter
 * take on the workout instead of skipping it. The first option is the suggested one and is
 * outlined. Unwell brings its own `title` and `sub`.
 */
export const LightVersionOffer = ({
  options,
  title = "Rough day? Do a light version instead of skipping",
  sub,
  onShow,
  onUse,
  onKeep,
}: {
  options: LightOption[];
  title?: string;
  /** A grey line under the title: why the first option fits */
  sub?: string;
  /** Once, when the card appears */
  onShow?: () => void;
  onUse: (version: LightVersion) => void;
  onKeep: () => void;
}) => {
  useEffect(() => {
    onShow?.();
    // Only on appearing: a new callback each render must not count as showing again
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <Animated.View
      entering={FadeInDown.duration(280).easing(Easing.out(Easing.cubic))}
      exiting={FadeOut.duration(180)}
      className="rounded-[18px] p-3 gap-2.5"
      style={{ backgroundColor: "#2a2116", borderWidth: 1, borderColor: "#ff9f0a33" }}
    >
      <View className="px-1 gap-0.5">
        <P className="text-[16px]" fontFamily="Rubik-SemiBold">
          {title}
        </P>
        {sub && <P className="text-[13px] text-[#a1a1a6]">{sub}</P>}
      </View>
      {options.map((o, i) => (
        <View
          key={o.version}
          className="flex-row items-center gap-3 rounded-[14px] p-3 bg-[#222221]"
          style={{ borderWidth: 1.5, borderColor: i === 0 ? ORANGE : "transparent" }}
        >
          <View className="flex-1 gap-0.5">
            <P className="text-[15px]" fontFamily="Rubik-SemiBold">
              {o.title}
            </P>
            <P className="text-[13px] text-[#a1a1a6]">{o.rule}</P>
            {o.example && (
              <P className="text-[13px] text-[#a1a1a6] mt-0.5" numberOfLines={1}>
                {`${o.example.name}: `}
                <P
                  className="text-[13px] text-[#8e8e93]"
                  style={{ textDecorationLine: "line-through" }}
                >
                  {o.example.before}
                </P>
                {" → "}
                <P className="text-[13px]" fontFamily="Rubik-SemiBold" style={{ color: ORANGE }}>
                  {o.example.after}
                </P>
              </P>
            )}
          </View>
          <RealButton
            title="Use"
            size="pillSm"
            color={ORANGE}
            accessibilityLabel={`Use the ${o.title.toLowerCase()} version`}
            onPress={() => onUse(o.version)}
          />
        </View>
      ))}
      <Pressable
        accessibilityRole="button"
        onPress={onKeep}
        hitSlop={6}
        className="self-center px-3 py-1.5"
      >
        <P className="text-[15px] text-[#a1a1a6]" fontFamily="Rubik-Medium">
          Keep the full plan
        </P>
      </Pressable>
    </Animated.View>
  );
};
