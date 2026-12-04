import Ionicons from "@expo/vector-icons/Ionicons";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeIn, useReducedMotion, ZoomIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { P } from "../P";
import { cardLift } from "./RealButton";

export type PopoverMenuItem = {
  key: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  /** A short grey line under the label saying what the item does */
  description?: string;
  destructive?: boolean;
  onPress: () => void;
};

/**
 * A small menu card anchored under a top-right header button. It renders in the screen
 * (not a Modal), so an Alert opened from an item never races a modal dismissal.
 */
export const PopoverMenu = ({
  visible,
  onClose,
  items,
  top = 56,
}: {
  visible: boolean;
  onClose: () => void;
  items: PopoverMenuItem[];
  /** Distance below the safe-area top where the card starts */
  top?: number;
}) => {
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  if (!visible) return null;
  return (
    <View style={StyleSheet.absoluteFill}>
      <Animated.View
        entering={reduceMotion ? undefined : FadeIn.duration(150)}
        style={StyleSheet.absoluteFill}
      >
        <Pressable
          accessibilityLabel="Close menu"
          onPress={onClose}
          className="flex-1 bg-black/30"
        />
      </Animated.View>
      <Animated.View
        entering={
          reduceMotion
            ? undefined
            : // Timed, not sprung: the card settles without bouncing
              ZoomIn.duration(150).withInitialValues({ transform: [{ scale: 0.95 }] })
        }
        accessibilityRole="menu"
        style={[
          cardLift,
          {
            position: "absolute",
            right: 16,
            top: insets.top + top,
            minWidth: 220,
            // Room for a description to wrap rather than stretch the card across the screen
            maxWidth: 300,
            borderRadius: 18,
            backgroundColor: "#2c2c2b",
            paddingVertical: 6,
            transformOrigin: "top right",
          },
        ]}
      >
        {items.map((item, i) => {
          const color = item.destructive ? "#ff6961" : "#E5E5E7";
          return (
            <Pressable
              key={item.key}
              accessibilityRole="menuitem"
              onPress={() => {
                onClose();
                item.onPress();
              }}
              className={`flex-row items-center gap-3 px-4 ${item.description ? "py-3" : "h-12"}`}
              style={({ pressed }) => ({
                backgroundColor: pressed ? "#3a3a39" : "transparent",
                borderTopWidth: i > 0 ? StyleSheet.hairlineWidth : 0,
                borderTopColor: "#3a3a39",
              })}
            >
              <Ionicons name={item.icon} size={19} color={color} />
              <View className="shrink">
                <P className="text-base" fontFamily="Rubik-Medium" style={{ color }}>
                  {item.label}
                </P>
                {item.description ? (
                  <P className="text-[13px] leading-[17px] text-[#8e8e93] mt-0.5">
                    {item.description}
                  </P>
                ) : null}
              </View>
            </Pressable>
          );
        })}
      </Animated.View>
    </View>
  );
};
