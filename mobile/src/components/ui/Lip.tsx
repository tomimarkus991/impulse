import React, { ReactNode } from "react";
import { StyleProp, View, ViewStyle } from "react-native";

/**
 * The RealButton lip, for anything pressable: a solid block in the darker `lipColor` with the
 * face on top, so the lip shows as a strip under the face with rounded corners.
 *
 * Don't draw a lip as a bottom border: on Android a bottom border on a rounded view thins out at
 * the corners and reads as a thin curved line.
 *
 * Pressing sinks the whole thing by `sink` and thins the lip by as much, so it takes the same
 * room pressed or not and nothing around it moves. A translucent `lipColor` (e.g.
 * rgba(0,0,0,0.35)) darkens the face colour beneath it, giving a darker shade of the face.
 */
export const Lip = ({
  pressed = false,
  lip,
  sink = 0,
  color,
  lipColor,
  radius,
  height,
  width,
  under,
  style,
  faceStyle,
  faceClassName,
  children,
}: {
  pressed?: boolean;
  /** Lip height while raised */
  lip: number;
  /** How far a press pushes it down */
  sink?: number;
  /** The face colour */
  color: string;
  lipColor: string;
  radius: number;
  /** Total height, lip included; leave out to fit the content */
  height?: number;
  width?: number;
  /** What the lip colour is laid over; the face colour unless the face is see-through */
  under?: string;
  /** Outer box: margins, opacity, shadows (Android needs this view's background for elevation) */
  style?: StyleProp<ViewStyle>;
  faceStyle?: StyleProp<ViewStyle>;
  faceClassName?: string;
  children?: ReactNode;
}) => {
  const down = pressed ? sink : 0;
  return (
    <View
      style={[
        {
          borderRadius: radius,
          backgroundColor: under ?? color,
          marginTop: down,
          paddingBottom: lip - down,
          height: height != null ? height - down : undefined,
          width,
        },
        style,
      ]}
    >
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          borderRadius: radius,
          backgroundColor: lipColor,
        }}
      />
      <View
        className={faceClassName}
        style={[
          { borderRadius: radius, backgroundColor: color },
          height != null && { flex: 1 },
          faceStyle,
        ]}
      >
        {children}
      </View>
    </View>
  );
};
