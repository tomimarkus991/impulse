import Ionicons from "@expo/vector-icons/Ionicons";
import React from "react";
import { Pressable, View } from "react-native";
import { P } from "../P";

/**
 * The pressable button (design-library RealButton, ported to React Native): a solid colour
 * with a darker bottom lip. Pressing sinks it and thins the lip with an instant snap, so it
 * feels physically pushed. Disabled buttons stay raised but turn muted grey and do not press.
 */
export type RealButtonVariant = "primary" | "neutral" | "danger" | "success" | "outline";
export type RealButtonSize = "lg" | "pill" | "pillSm";

const VARIANTS: Record<
  RealButtonVariant,
  { bg: string; lip: string; text: string; glow: string; glowOpacity: number; glowRadius: number }
> = {
  primary: {
    bg: "#0A84FF",
    lip: "#0060c0",
    text: "#FFFFFF",
    glow: "#0A84FF",
    glowOpacity: 0.5,
    glowRadius: 10,
  },
  neutral: {
    bg: "#3a3a39",
    lip: "#1f1f1e",
    text: "#E5E5E7",
    glow: "#000",
    glowOpacity: 0.4,
    glowRadius: 6,
  },
  danger: {
    bg: "#3a2321",
    lip: "#22120f",
    text: "#ff6961",
    glow: "#000",
    glowOpacity: 0.4,
    glowRadius: 6,
  },
  // Transparent fill with a primary rim; the thicker bottom rim is its lip
  outline: {
    bg: "transparent",
    lip: "#0A84FF",
    text: "#0A84FF",
    glow: "#000",
    glowOpacity: 0,
    glowRadius: 0,
  },
  success: {
    bg: "#14532d",
    lip: "#0b2e19",
    text: "#FFFFFF",
    glow: "#14532d",
    glowOpacity: 0.55,
    glowRadius: 10,
  },
};

const SIZES: Record<
  RealButtonSize,
  { height: number; radius: number; px: number; lip: number; sink: number; text: string }
> = {
  // full-width action buttons (forms, sheets, bottom bars)
  lg: { height: 52, radius: 14, px: 16, lip: 6, sink: 3, text: "text-base" },
  // compact header / inline pills
  pill: { height: 44, radius: 12, px: 16, lip: 4, sink: 2, text: "text-base" },
  // smaller inline pill (banners)
  pillSm: { height: 36, radius: 10, px: 14, lip: 4, sink: 2, text: "text-[15px]" },
};

const DISABLED = { bg: "#3a3a39", lip: "#1f1f1e", text: "#8e8e93" };

export const RealButton = ({
  title,
  children,
  onPress,
  variant = "primary",
  size = "lg",
  disabled,
  icon,
  className,
  accessibilityLabel,
}: {
  title?: string;
  children?: React.ReactNode;
  onPress?: () => void;
  variant?: RealButtonVariant;
  size?: RealButtonSize;
  disabled?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  className?: string;
  accessibilityLabel?: string;
}) => {
  const v = VARIANTS[variant];
  const s = SIZES[size];
  const textColor = disabled ? DISABLED.text : v.text;
  // An icon on its own: a rounded square, never a circle (a lip on a circle looks off)
  const iconOnly = !!icon && title == null && children == null;
  const outline = variant === "outline";
  const colors = disabled ? DISABLED : v;
  return (
    // NativeWind turns `className` + a style callback into a style array, and Pressable only calls
    // a callback, not one inside an array: the colour and lip were dropped. So the look lives on
    // inner Views with plain style objects, rendered from Pressable's `pressed` state.
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      className={className}
    >
      {({ pressed }) => {
        const down = pressed && !disabled;
        return (
          // Two layers: the lip is a solid block in the darker colour, with the face on top of it.
          // A bottom border on a rounded view thins out at the corners on Android, so it read as a
          // thin line instead of a lip. Pressing slides the face down over the lip.
          <View
            style={{
              height: s.height,
              width: iconOnly ? s.height : undefined,
              borderRadius: s.radius,
              backgroundColor: outline ? "transparent" : colors.lip,
              paddingTop: down ? s.sink : 0,
              paddingBottom: outline ? 0 : down ? s.lip - s.sink : s.lip,
              opacity: disabled ? 0.6 : 1,
              ...(!disabled && {
                shadowColor: v.glow,
                shadowOpacity: v.glowOpacity,
                shadowRadius: v.glowRadius,
                shadowOffset: { width: 0, height: 4 },
                elevation: outline ? 0 : down ? 1 : 5,
              }),
            }}
          >
            <View
              style={{
                flex: 1,
                borderRadius: s.radius,
                backgroundColor: colors.bg,
                paddingHorizontal: iconOnly ? 0 : s.px,
                alignItems: "center",
                justifyContent: "center",
                // The outline has no fill to stack on, so its thicker bottom rim stays its lip
                ...(outline && {
                  borderWidth: 2,
                  borderColor: colors.lip,
                  borderBottomWidth: down ? s.lip - s.sink : s.lip,
                }),
              }}
            >
              {children ?? (
                <View className="flex-row items-center gap-2">
                  {icon && <Ionicons name={icon} size={18} color={textColor} />}
                  {title != null && (
                    <P
                      className={s.text}
                      fontFamily={
                        variant === "primary" || variant === "success" || outline
                          ? "Rubik-SemiBold"
                          : "Rubik-Medium"
                      }
                      style={{ color: textColor }}
                    >
                      {title}
                    </P>
                  )}
                </View>
              )}
            </View>
          </View>
        );
      }}
    </Pressable>
  );
};

/** Subtle lift for static cards and panels: a drop shadow, no lip (they aren't buttons). */
export const cardLift = {
  shadowColor: "#000",
  shadowOpacity: 0.35,
  shadowRadius: 8,
  shadowOffset: { width: 0, height: 4 },
  elevation: 4,
} as const;
