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

const circle = (size: number, alpha: number) => ({
  position: "absolute" as const,
  width: size,
  height: size,
  borderRadius: size / 2,
  backgroundColor: `rgba(255,255,255,${alpha})`,
});

/**
 * A blue-to-indigo gradient with soft circles, like the workout cards, filling its parent.
 * The parent clips it: give it `overflow: "hidden"` and the same radius.
 */
export const LivingFace = ({ radius }: { radius: number }) => (
  <LinearGradient
    pointerEvents="none"
    colors={[LIVING.from, LIVING.to]}
    start={{ x: 0, y: 0 }}
    end={{ x: 1, y: 1 }}
    style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: "hidden" }]}
  >
    <View style={[circle(44, 0.14), { right: -10, top: -18 }]} />
    <View style={[circle(20, 0.1), { left: 14, bottom: -8 }]} />
    <View style={[circle(12, 0.12), { right: "34%", top: 6 }]} />
  </LinearGradient>
);
