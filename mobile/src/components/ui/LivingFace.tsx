import { LinearGradient } from "expo-linear-gradient";
import React from "react";
import { StyleSheet, View } from "react-native";

/** The living blue: face, lip and glow of the primary pill and button */
export const LIVING = {
  from: "#0A84FF",
  to: "#5E5CE6",
  lip: "#3a35b0",
  glow: "#5E5CE6",
} as const;

const circle = (size: number, alpha: number, tint: string) => ({
  position: "absolute" as const,
  width: size,
  height: size,
  borderRadius: size / 2,
  backgroundColor: `rgba(${tint},${alpha})`,
});

/**
 * A two-colour gradient with soft circles, like the workout cards, filling its parent. The
 * living blue unless `colors` says otherwise. The parent clips it: give it `overflow: "hidden"`
 * and the same radius.
 */
export const LivingFace = ({
  radius,
  colors = [LIVING.from, LIVING.to],
  circles = 1,
  tint = "255,255,255",
  scale = 1,
}: {
  radius: number;
  colors?: readonly [string, string];
  /** How strong the circles are: 1 as on the blue, less on a quiet face */
  circles?: number;
  /** The circles' colour as "r,g,b" */
  tint?: string;
  /** Circle size, smaller on a small chip */
  scale?: number;
}) => (
  <LinearGradient
    pointerEvents="none"
    colors={colors}
    start={{ x: 0, y: 0 }}
    end={{ x: 1, y: 1 }}
    style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: "hidden" }]}
  >
    <View
      style={[circle(44 * scale, 0.14 * circles, tint), { right: -10 * scale, top: -18 * scale }]}
    />
    <View
      style={[circle(20 * scale, 0.1 * circles, tint), { left: 14 * scale, bottom: -8 * scale }]}
    />
    <View style={[circle(12 * scale, 0.12 * circles, tint), { right: "34%", top: 6 * scale }]} />
  </LinearGradient>
);
