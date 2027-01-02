import { Icon, isControlIcon, type IconName } from "./Icon";
import React from "react";
import { Pressable, View } from "react-native";
import { P } from "../P";
import { Lip } from "./Lip";
import { LIVING, LivingFace } from "./LivingFace";
import { isLight, rgbOf, shiftHue } from "../../utils/color";
import { textColorOn } from "../../utils/presets";

/**
 * The pressable button (design-library RealButton, ported to React Native): a solid colour
 * with a darker bottom lip. Pressing sinks it and thins the lip with an instant snap, so it
 * feels physically pushed. Disabled buttons stay raised but turn muted grey and do not press.
 */
export type RealButtonVariant = "primary" | "neutral" | "danger" | "success" | "outline";
export type RealButtonSize = "lg" | "pill" | "md" | "pillSm";

const VARIANTS: Record<
  RealButtonVariant,
  { bg: string; lip: string; text: string; glow: string; glowOpacity: number; glowRadius: number }
> = {
  // Its face is the living gradient (LivingFace); bg is what shows before it draws
  primary: {
    bg: LIVING.from,
    lip: LIVING.lip,
    text: "#FFFFFF",
    glow: LIVING.glow,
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
    bg: "#166534",
    lip: "#0b2e19",
    text: "#FFFFFF",
    glow: "#166534",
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
  // side-by-side buttons inside a card banner
  md: { height: 42, radius: 11, px: 14, lip: 4, sink: 2, text: "text-[15px]" },
  // smaller inline pill (banners)
  pillSm: { height: 36, radius: 10, px: 14, lip: 4, sink: 2, text: "text-[15px]" },
};

const DISABLED = { bg: "#3a3a39", lip: "#1f1f1e", text: "#8e8e93" };

type Face = React.ComponentProps<typeof LivingFace>;
/** Each kind's living face: a two-colour gradient with circles, quieter on grey */
const FACES: Partial<Record<RealButtonVariant, Omit<Face, "radius">>> = {
  primary: {},
  neutral: { colors: ["#3a3a39", "#33333d"], circles: 0.45 },
  danger: { colors: ["#3a2321", "#3d1d2c"], circles: 0.9, tint: "255,105,97" },
  success: { colors: ["#166534", "#0f5c4d"] },
};
const DISABLED_FACE: Omit<Face, "radius"> = { colors: ["#3a3a39", "#343438"], circles: 0.3 };

export const RealButton = ({
  title,
  children,
  onPress,
  onPressIn,
  onPressOut,
  onLongPress,
  variant = "primary",
  size = "lg",
  disabled,
  icon,
  className,
  accessibilityLabel,
  color,
  textColor: textOverride,
  square = false,
}: {
  title?: string;
  children?: React.ReactNode;
  onPress?: () => void;
  /** For hold-to-repeat (see useRepeatPress) */
  onPressIn?: () => void;
  onPressOut?: () => void;
  /** A hold, in place of the press (e.g. the water button opens the water sheet) */
  onLongPress?: () => void;
  variant?: RealButtonVariant;
  size?: RealButtonSize;
  disabled?: boolean;
  icon?: IconName;
  className?: string;
  accessibilityLabel?: string;
  /** A preset colour in place of the variant's (e.g. Start workout); the lip is a darker shade of it */
  color?: string;
  /** Text and icon colour over `color`, when the default (white, dark on yellow) isn't wanted */
  textColor?: string;
  /** A rounded square as wide as it is tall, for custom `children` (e.g. a colour dot) */
  square?: boolean;
}) => {
  const v = color
    ? {
        bg: color,
        lip: "rgba(0,0,0,0.35)",
        text: textOverride ?? textColorOn(color),
        glow: color,
        glowOpacity: 0.45,
        glowRadius: 10,
      }
    : VARIANTS[variant];
  const s = SIZES[size];
  const textColor = disabled ? DISABLED.text : v.text;
  // An icon on its own: a rounded square, never a circle (a lip on a circle looks off)
  const iconOnly = square || (!!icon && title == null && children == null);
  const outline = variant === "outline";
  const colors = disabled ? DISABLED : v;
  // A routine colour runs into its neighbour on the colour wheel
  const face = disabled
    ? DISABLED_FACE
    : color
      ? {
          colors: [color, shiftHue(color, 18)] as const,
          // White circles vanish on a white face: they take the text's colour there instead
          ...(isLight(color) && { tint: rgbOf(textColor) ?? "0,0,0" }),
        }
      : FACES[variant];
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
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      onLongPress={onLongPress}
      className={className}
    >
      {({ pressed }) => {
        const down = pressed && !disabled;
        return (
          // The look lives in Lip: a solid lip layer under the face (see Lip for why)
          <Lip
            pressed={down}
            lip={outline ? 0 : s.lip}
            sink={outline ? 0 : s.sink}
            color={colors.bg}
            lipColor={outline ? "transparent" : colors.lip}
            // A translucent lip darkens the face colour under it
            under={color && !disabled ? color : undefined}
            radius={s.radius}
            height={s.height}
            width={iconOnly ? s.height : undefined}
            style={{
              opacity: disabled ? 0.6 : 1,
              // A real blurred shadow: Android's elevation shadow bands into rings at the corners
              ...(!disabled &&
                !outline && {
                  boxShadow: `0px ${down ? 1 : 4}px ${down ? v.glowRadius / 2 : v.glowRadius}px ${withAlpha(v.glow, v.glowOpacity)}`,
                }),
            }}
            faceStyle={{
              paddingHorizontal: iconOnly ? 0 : s.px,
              alignItems: "center",
              justifyContent: "center",
              ...(face && { overflow: "hidden" }),
              // The outline has no fill to stack on, so its thicker bottom rim stays its lip
              ...(outline && {
                borderWidth: 2,
                borderColor: colors.lip,
                borderBottomWidth: down ? s.lip - s.sink : s.lip,
                transform: [{ translateY: down ? s.sink : 0 }],
              }),
            }}
          >
            {face && <LivingFace radius={s.radius} few={iconOnly} {...face} />}
            {children ?? (
              <View className="flex-row items-center gap-2">
                {icon && (
                  <Icon
                    name={icon}
                    size={18}
                    // On a grey button an object icon keeps its own colours
                    color={
                      variant === "neutral" && !color && !disabled && !isControlIcon(icon)
                        ? undefined
                        : textColor
                    }
                  />
                )}
                {title != null && (
                  <P
                    className={s.text}
                    fontFamily={
                      color || variant === "primary" || variant === "success" || outline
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
          </Lip>
        );
      }}
    </Pressable>
  );
};

/** `#rrggbb` (or `#rgb`) at the given opacity, as an rgba() string for boxShadow */
const withAlpha = (hex: string, alpha: number) => {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? [...h].map(c => c + c).join("") : h.slice(0, 6);
  const n = parseInt(full, 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
};

/** Subtle lift for static cards and panels: a drop shadow, no lip (they aren't buttons). */
export const cardLift = {
  shadowColor: "#000",
  shadowOpacity: 0.35,
  shadowRadius: 8,
  shadowOffset: { width: 0, height: 4 },
  elevation: 4,
} as const;
