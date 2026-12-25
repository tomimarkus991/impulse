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

type Spot = {
  right?: number | `${number}%`;
  left?: number | `${number}%`;
  top?: number;
  bottom?: number;
};
/** One circle: its size and strength at scale 1, and where it sits */
type Circle = { size: number; alpha: number; at: Spot };

/**
 * Hand-placed circle layouts that all look right on a wide button and a small chip. One is picked
 * when the app starts (the module loads once per launch or reload), so faces look a little
 * different each time without any work while the app runs. Every face uses the same one.
 */
export const LAYOUTS: readonly (readonly Circle[])[] = [
  [
    { size: 44, alpha: 0.14, at: { right: -10, top: -18 } },
    { size: 20, alpha: 0.1, at: { left: 14, bottom: -8 } },
    { size: 12, alpha: 0.12, at: { right: "34%", top: 6 } },
  ],
  [
    { size: 44, alpha: 0.14, at: { left: -12, top: -20 } },
    { size: 20, alpha: 0.1, at: { right: 18, bottom: -8 } },
    { size: 12, alpha: 0.12, at: { left: "40%", top: 8 } },
  ],
  [
    { size: 44, alpha: 0.14, at: { right: "30%", bottom: -26 } },
    { size: 20, alpha: 0.1, at: { left: -6, top: -6 } },
    { size: 12, alpha: 0.12, at: { right: 12, top: 8 } },
  ],
  [
    { size: 44, alpha: 0.14, at: { left: "35%", top: -24 } },
    { size: 20, alpha: 0.1, at: { right: -6, bottom: -6 } },
    { size: 12, alpha: 0.12, at: { left: 12, bottom: 6 } },
  ],
];

// From the start time, not Math.random: the first random number after a cold start can repeat
const STARTED = Date.now();
const LAYOUT = LAYOUTS[STARTED % LAYOUTS.length];
/** Half the launches draw tilted squares with small rounded corners in place of circles */
const SQUARES = Math.floor(STARTED / LAYOUTS.length) % 2 === 1;

/** A spot at `scale`: pixel offsets shrink with the circles, percentages stay */
const scaled = (at: Spot, scale: number) =>
  Object.fromEntries(
    Object.entries(at).map(([side, v]) => [side, typeof v === "number" ? v * scale : v])
  );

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
  few = false,
}: {
  radius: number;
  colors?: readonly [string, string];
  /** How strong the circles are: 1 as on the blue, less on a quiet face */
  circles?: number;
  /** The circles' colour as "r,g,b" */
  tint?: string;
  /** Circle size, smaller on a small chip */
  scale?: number;
  /** The two bigger circles, for a face too small for three (an icon-only button) */
  few?: boolean;
}) => (
  <LinearGradient
    pointerEvents="none"
    colors={colors}
    start={{ x: 0, y: 0 }}
    end={{ x: 1, y: 1 }}
    style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: "hidden" }]}
  >
    {(few ? LAYOUT.slice(0, 2) : LAYOUT).map((c, i) => {
      // A square a little smaller than its circle, so it covers about as much of the face
      const size = c.size * scale * (SQUARES ? 0.9 : 1);
      return (
        <View
          key={i}
          style={{
            position: "absolute",
            width: size,
            height: size,
            borderRadius: SQUARES ? size / 4 : size / 2,
            backgroundColor: `rgba(${tint},${c.alpha * circles})`,
            ...scaled(c.at, scale),
            ...(SQUARES && { transform: [{ rotate: "20deg" }] }),
          }}
        />
      );
    })}
  </LinearGradient>
);
