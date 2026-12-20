import { Icon, isControlIcon, type IconName } from "./Icon";
import React from "react";
import { Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { FadeIn, useReducedMotion, ZoomIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { P } from "../P";
import { cardLift } from "./RealButton";

export type PopoverMenuItem = {
  key: string;
  label: string;
  icon: IconName;
  /** A short grey line under the label saying what the item does */
  description?: string;
  destructive?: boolean;
  /** A rounded square in this colour drawn in place of the icon (e.g. an event's colour) */
  swatch?: string;
  /**
   * A control under the label (e.g. SlidingTabs). The row then isn't a button: the control does
   * the work, and the menu stays open so its change shows.
   */
  control?: React.ReactNode;
  onPress: () => void;
};

/** The window rectangle of the button that opened the menu (measureInWindow) */
export type MenuAnchor = { x: number; y: number; width: number; height: number };

const GAP = 6;
const EDGE = 8;

/** Rough card height, to tell whether it fits under its button: rows plus the padding */
const cardHeight = (items: PopoverMenuItem[]) =>
  12 + items.reduce((h, i) => h + (i.control ? 96 : i.description ? 66 : 48), 0);

/**
 * A small menu card anchored under a top-right header button, or with `anchor` next to the
 * button that opened it: right-aligned to it, below it, or above it when there's no room below. It renders in the screen
 * (not a Modal), so an Alert opened from an item never races a modal dismissal.
 */
export const PopoverMenu = ({
  visible,
  onClose,
  items,
  top = 56,
  safeArea = true,
  anchor,
}: {
  visible: boolean;
  onClose: () => void;
  items: PopoverMenuItem[];
  /** Distance below the safe-area top where the card starts */
  top?: number;
  /** Off inside a sheet, where `top` counts from the sheet's top, not the safe area's */
  safeArea?: boolean;
  /** A button in the content (not the header): the card opens next to it, `top` is ignored */
  anchor?: MenuAnchor | null;
}) => {
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  if (!visible) return null;
  const place = (() => {
    if (!anchor)
      return { right: 16, top: (safeArea ? insets.top : 0) + top, transformOrigin: "top right" };
    const right = Math.max(EDGE, window.width - (anchor.x + anchor.width));
    const below = anchor.y + anchor.height + GAP;
    const height = cardHeight(items);
    const fitsBelow = below + height <= window.height - insets.bottom - EDGE;
    const fitsAbove = anchor.y - GAP - height >= insets.top + EDGE;
    // Below when it fits, else above when that fits, else below anyway: never off the top
    return fitsBelow || !fitsAbove
      ? { right, top: below, transformOrigin: "top right" }
      : { right, bottom: window.height - anchor.y + GAP, transformOrigin: "bottom right" };
  })();
  return (
    // Above anything the screen raises, like the routine hero (zIndex 10)
    <View style={[StyleSheet.absoluteFill, { zIndex: 100, elevation: 100 }]}>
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
            ...place,
            minWidth: 220,
            // Room for a description to wrap rather than stretch the card across the screen
            maxWidth: 300,
            borderRadius: 18,
            backgroundColor: "#2c2c2b",
            paddingVertical: 6,
          },
        ]}
      >
        {items.map((item, i) => {
          const color = item.destructive ? "#ff6961" : "#E5E5E7";
          if (item.control)
            return (
              <View
                key={item.key}
                className="px-4 py-3 gap-2.5"
                style={{
                  borderTopWidth: i > 0 ? StyleSheet.hairlineWidth : 0,
                  borderTopColor: "#3a3a39",
                }}
              >
                <View className="flex-row items-center gap-3">
                  <Icon
                    name={item.icon}
                    size={19}
                    color={isControlIcon(item.icon) ? color : undefined}
                  />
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
                </View>
                {item.control}
              </View>
            );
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
              {item.swatch ? (
                <View
                  className="size-[19px] rounded-[6px]"
                  style={{ backgroundColor: item.swatch }}
                />
              ) : (
                <Icon
                  name={item.icon}
                  size={19}
                  color={isControlIcon(item.icon) ? color : undefined}
                />
              )}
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
