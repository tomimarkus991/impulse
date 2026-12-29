import React from "react";
import { Pressable, View } from "react-native";
import { P } from "../P";
import { Icon, type IconName, iconHue } from "../ui/Icon";
import { Lip } from "../ui/Lip";
import { RealButton } from "../ui/RealButton";
import { ARROW } from "./hintPlace";

export const MARK_FACE = "#2c2c2b";
export const MARK_BLUE = "#0A84FF";
const MARK_LIP = "#0a3d7a";
const BORDER = 2;

/** The icon's own colour, soft (about 18%), behind it; a faint grey for a one-colour icon */
export const tileColor = (icon: IconName) => {
  const hue = iconHue(icon);
  return hue && /^#[0-9a-f]{6}$/i.test(hue) ? `${hue}2e` : "rgba(255,255,255,0.08)";
};
const LIP = 4;
const RADIUS = 16;

/**
 * A square turned 45°, half of it showing: the bubble's point toward its target. It is the face's
 * colour with the blue edge on its two outer sides, and reaches `overlap` into the bubble so it
 * covers the bubble's edge (and lip) where they meet, reading as one shape.
 */
const Arrow = ({ x, up, overlap }: { x: number; up: boolean; overlap: number }) => {
  const reach = ARROW + overlap;
  const side = reach * Math.SQRT2;
  return (
    <View
      style={{
        height: reach,
        overflow: "hidden",
        zIndex: 1,
        ...(up ? { marginBottom: -overlap } : { marginTop: -overlap }),
      }}
    >
      <View
        style={{
          position: "absolute",
          left: x - side / 2,
          top: up ? reach - side / 2 : -side / 2,
          width: side,
          height: side,
          backgroundColor: MARK_FACE,
          borderColor: MARK_BLUE,
          // Turned 45° clockwise, the top and left sides meet at the upper point
          borderTopWidth: up ? BORDER : 0,
          borderLeftWidth: up ? BORDER : 0,
          borderBottomWidth: up ? 0 : BORDER,
          borderRightWidth: up ? 0 : BORDER,
          transform: [{ rotate: "45deg" }],
        }}
      />
    </View>
  );
};

/**
 * A tour's progress: one dot per step, the current one a wider blue bar. A plain function, not a
 * component, so the bubble's test sees its label without a renderer.
 */
const stepDots = ({ at, of }: { at: number; of: number }) => (
  <View
    accessible
    accessibilityLabel={`Tip ${at} of ${of}`}
    className="flex-row items-center gap-[5px]"
  >
    {Array.from({ length: of }, (_, i) => (
      <View
        key={i}
        style={{
          width: i + 1 === at ? 18 : 7,
          height: 7,
          borderRadius: 3,
          backgroundColor: i + 1 === at ? MARK_BLUE : "#48484a",
        }}
      />
    ))}
  </View>
);

/**
 * The coach mark itself, without its placing (CoachMark does that): a dark card with a blue edge,
 * glow and lip. Its header has the hint's icon, a bold title and close; then a line or two; then
 * a tour's step dots and an optional action ("Got it", "Next"). It points up at a target under it
 * or down at one above it.
 */
export const CoachMarkBubble = ({
  title,
  body,
  icon,
  step,
  action,
  onClose,
  below,
  arrowX,
}: {
  title: string;
  body: string;
  /** Shown in its own colours in a tile before the title; no tile without one */
  icon?: IconName;
  /** In a tour: this step (from 1) of how many */
  step?: { at: number; of: number };
  action?: { label: string; onPress: () => void };
  onClose: () => void;
  /** Under its target: the arrow points up */
  below: boolean;
  arrowX: number;
}) => (
  <View accessibilityLiveRegion="polite">
    {below && <Arrow x={arrowX} up overlap={BORDER} />}
    <Lip
      lip={LIP}
      color={MARK_FACE}
      lipColor={MARK_LIP}
      under={MARK_LIP}
      radius={RADIUS}
      style={{ boxShadow: "0px 0px 24px rgba(10,132,255,0.33)" }}
      faceStyle={{ borderWidth: BORDER, borderColor: MARK_BLUE, padding: 12 }}
    >
      <View className="flex-row items-center gap-2.5">
        {icon && (
          <View
            className="items-center justify-center"
            style={{
              width: 32,
              height: 32,
              borderRadius: 10,
              backgroundColor: tileColor(icon),
            }}
          >
            <Icon name={icon} size={22} />
          </View>
        )}
        <P
          className="flex-1"
          fontFamily="Rubik-Bold"
          style={{ fontSize: 15, lineHeight: 19, color: "#f2f2f7" }}
        >
          {title}
        </P>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close tip"
          onPress={onClose}
          hitSlop={16}
        >
          <Icon name="close" size={16} color="#8e8e93" />
        </Pressable>
      </View>
      <P style={{ marginTop: 6, fontSize: 13.5, lineHeight: 19, color: "#c7c7cc" }}>{body}</P>
      {(step || action) && (
        <View className="mt-3 flex-row items-center justify-between">
          {step ? stepDots(step) : <View />}
          {action && <RealButton size="pillSm" title={action.label} onPress={action.onPress} />}
        </View>
      )}
    </Lip>
    {!below && <Arrow x={arrowX} up={false} overlap={LIP + BORDER} />}
  </View>
);
