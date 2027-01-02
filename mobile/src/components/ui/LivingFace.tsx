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
 * Hand-placed circle layouts that all look right on a wide button and a small chip. Each face
 * picks one (maybe mirrored) when it mounts and keeps it, so buttons on the same screen differ
 * and the app looks a little different each launch.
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
/** Half the launches draw tilted squares with small rounded corners in place of circles */
const SQUARES = Math.floor(STARTED / 1000) % 2 === 1;

/** Every layout, plain and mirrored left to right */
const VARIANTS = LAYOUTS.length * 2;
let mounted = 0;

/**
 * The next face's layout. Steps by 3 through the 8 variants (3 and 8 share no factor), so faces
 * mounted one after another never repeat their neighbour, and the start time shifts where a
 * launch begins.
 */
export const nextLayout = (): readonly Circle[] => {
  const k = (STARTED + mounted++ * 3) % VARIANTS;
  const layout = LAYOUTS[k % LAYOUTS.length];
  return k < LAYOUTS.length ? layout : layout.map(c => ({ ...c, at: mirrored(c.at) }));
};

const mirrored = ({ left, right, ...rest }: Spot): Spot => ({ ...rest, left: right, right: left });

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
}) => {
  const [layout] = React.useState(nextLayout);
  return (
    <LinearGradient
      pointerEvents="none"
      colors={colors}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: "hidden" }]}
    >
      {(few ? layout.slice(0, 2) : layout).map((c, i) => {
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
};
