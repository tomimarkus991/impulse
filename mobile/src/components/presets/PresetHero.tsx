import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import React from "react";
import { Pressable, View, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { P } from "../P";

// Thin bands of rising black fake a vertical gradient without a native gradient module
const SHADE_BANDS = 24;
const SHADE_MAX = 0.22;

// Translucent white circles bleeding off the right edge (service-permission-admin modal header)
const circle = (r: number, opacity: number, place: ViewStyle): ViewStyle => ({
  position: "absolute",
  width: r * 2,
  height: r * 2,
  borderRadius: r,
  backgroundColor: `rgba(255,255,255,${opacity})`,
  ...place,
});
const BUBBLES: ViewStyle[] = [
  circle(90, 0.16, { right: -110, top: -120 }),
  circle(46, 0.12, { right: 104, bottom: -63 }),
  circle(9, 0.22, { right: 201, top: "22%", marginTop: -9 }),
  circle(5, 0.14, { right: 255, top: "70%", marginTop: -5 }),
];

const HeroIconButton = ({
  icon,
  label,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
}) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={label}
    onPress={onPress}
    hitSlop={6}
    className="items-center justify-center rounded-full size-11"
    style={({ pressed }) => ({
      backgroundColor: `rgba(255,255,255,${pressed ? 0.3 : 0.18})`,
      transform: [{ scale: pressed ? 0.92 : 1 }],
    })}
  >
    <Ionicons name={icon} size={22} color="#FFFFFF" />
  </Pressable>
);

/** The preset page header: a block in the preset's colour that runs under the status bar. */
export const PresetHero = ({
  title,
  subtitle,
  color,
  onMenu,
}: {
  title: string;
  subtitle: string;
  color: string;
  onMenu?: () => void;
}) => {
  const insets = useSafeAreaInsets();
  return (
    <View
      className="overflow-hidden rounded-b-[28px] px-5 pb-6"
      style={{ backgroundColor: color, paddingTop: insets.top + 8 }}
    >
      <View pointerEvents="none" className="absolute inset-0">
        {Array.from({ length: SHADE_BANDS }, (_, i) => (
          <View
            key={i}
            className="flex-1"
            style={{
              backgroundColor: `rgba(0,0,0,${((i + 1) / SHADE_BANDS) * SHADE_MAX})`,
            }}
          />
        ))}
      </View>
      {BUBBLES.map((style, i) => (
        <View key={i} pointerEvents="none" style={style} />
      ))}

      <View className="flex-row items-center justify-between">
        <HeroIconButton
          icon="chevron-back"
          label="Back"
          onPress={() => router.back()}
        />
        {onMenu && (
          <HeroIconButton
            icon="ellipsis-horizontal"
            label="More options"
            onPress={onMenu}
          />
        )}
      </View>
      <P
        className="mt-5 text-[34px] leading-[40px] text-white"
        fontFamily="Rubik-ExtraBold"
        numberOfLines={2}
        accessibilityRole="header"
      >
        {title}
      </P>
      <P className="mt-0.5 text-[15px] text-white/75" fontFamily="Rubik-Medium">
        {subtitle}
      </P>
    </View>
  );
};
