import React, { memo, useId } from "react";
import { View } from "react-native";
import Svg, { Circle, ClipPath, Defs, G, LinearGradient, Path, Stop } from "react-native-svg";
import type { Area, Muscle } from "../../db/types";
import { AREA_LABEL, MUSCLE_LABEL } from "../../workout/labels";
import { P } from "../P";
import {
  BACK,
  BODY_HEIGHT,
  BODY_WIDTH,
  type BodyView,
  FRONT,
  QUAD_LEFT,
  THIGH_EXTRAS,
} from "./bodyPaths";

const OFF = "#4a4a49";
const SEAM = "#262625";
const ALSO_FILL = "#FFB34799";
/** Main muscles fill with an amber-to-red gradient; pills use the colour halfway. */
const MAIN_START = "#FFB347";
const MAIN_END = "#FF453A";
export const MAIN_COLOR = "#FF7A45";
export const ALSO_COLOR = "#FFB347";
export const JOINT_COLOR = "#FF453A";

/** Mirrors the viewer's left half onto the right. */
const MIRROR = `translate(${BODY_WIDTH} 0) scale(-1 1)`;

/**
 * One view of the body. With `allJoints`, every joint shows as a grey ring (red when stressed),
 * and `onToggleJoint` makes the rings and hands tappable.
 */
export const Figure = memo(function Figure({
  view,
  label,
  height,
  selected,
  secondary,
  stressed,
  onToggle,
  withThighExtras,
  allJoints,
  onToggleJoint,
  rim,
}: {
  view: BodyView;
  label?: string;
  height: number;
  selected: Muscle[];
  secondary: Muscle[];
  stressed: Area[];
  onToggle?: (muscle: Muscle) => void;
  withThighExtras?: boolean;
  allJoints?: boolean;
  onToggleJoint?: (area: Area) => void;
  /**
   * Draws the outline once more in this colour under the muscles, so the parts with no muscle
   * (head, neck, knees, feet) show against the background; the seams between muscles stay dark.
   */
  rim?: string;
}) {
  // useId gives ":r1:"; colons don't survive url(#…)
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const heat = `heat${id}`;
  const thigh = `thigh${id}`;
  const fill = (muscle: Muscle) =>
    selected.includes(muscle) ? `url(#${heat})` : secondary.includes(muscle) ? ALSO_FILL : OFF;
  const press = (muscle: Muscle) => (onToggle ? () => onToggle(muscle) : undefined);
  const extras = THIGH_EXTRAS.map(({ muscle, d }) => (
    <Path
      key={muscle}
      d={d}
      fill={fill(muscle)}
      stroke={SEAM}
      strokeWidth={3.5}
      clipPath={`url(#${thigh})`}
      onPress={press(muscle)}
    />
  ));
  const handsLit = stressed.includes("fingers");

  return (
    <View className="items-center gap-1">
      <Svg
        width={(height * BODY_WIDTH) / BODY_HEIGHT}
        height={height}
        viewBox={`0 0 ${BODY_WIDTH} ${BODY_HEIGHT}`}
      >
        <Defs>
          <LinearGradient id={heat} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={MAIN_START} />
            <Stop offset="1" stopColor={MAIN_END} />
          </LinearGradient>
          <ClipPath id={thigh}>
            <Path d={QUAD_LEFT} />
          </ClipPath>
        </Defs>
        {rim &&
          view.outline.map((d, i) => (
            <Path
              key={`r${i}`}
              pointerEvents="none"
              d={d}
              fill="none"
              stroke={rim}
              strokeWidth={6}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}
        {view.muscles.map(({ muscle, d }, i) => (
          <Path key={i} d={d} fill={fill(muscle)} onPress={press(muscle)} />
        ))}
        {view.hands.map((d, i) => (
          <Path
            key={`h${i}`}
            d={d}
            fill={handsLit ? JOINT_COLOR : OFF}
            onPress={onToggleJoint ? () => onToggleJoint("fingers") : undefined}
          />
        ))}
        {withThighExtras && (
          <>
            <G>{extras}</G>
            <G transform={MIRROR}>{extras}</G>
          </>
        )}
        {/* Drawn over the muscles, so on Android its closed shapes (around the glutes) would catch
            taps meant for them, fill or not */}
        {view.outline.map((d, i) => (
          <Path
            key={`o${i}`}
            pointerEvents="none"
            d={d}
            fill="none"
            stroke={SEAM}
            strokeWidth={3.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}
        {view.joints
          .filter(j => allJoints || stressed.includes(j.area))
          .map((j, i) => {
            const on = stressed.includes(j.area);
            return (
              <G key={`j${i}`} onPress={onToggleJoint ? () => onToggleJoint(j.area) : undefined}>
                {/* A wider see-through ring, so the small joint is easy to hit */}
                {onToggleJoint && <Circle cx={j.x} cy={j.y} r={40} fill="transparent" />}
                {on && <Circle cx={j.x} cy={j.y} r={26} fill={JOINT_COLOR} opacity={0.25} />}
                <Circle
                  cx={j.x}
                  cy={j.y}
                  r={13}
                  fill="#1b1b1a"
                  stroke={on ? JOINT_COLOR : "#8e8e93"}
                  strokeWidth={on ? 6 : 4}
                />
              </G>
            );
          })}
      </Svg>
      {label != null && <P className="text-[11px] text-[#8e8e93]">{label}</P>}
    </View>
  );
});

/**
 * Front and back figure. With `onToggle`, tapping a muscle toggles it (muscles on both sides
 * light up together). Without it the figure only shows: main muscles in the heat gradient,
 * `secondary` ones faint amber, and `stressed` joints as red rings.
 */
export const BodyMap = ({
  selected,
  secondary = [],
  stressed = [],
  onToggle,
  scale = 0.9,
}: {
  selected: Muscle[];
  secondary?: Muscle[];
  stressed?: Area[];
  onToggle?: (muscle: Muscle) => void;
  scale?: number;
}) => {
  // Outlined like the filter's body, or the grey figure sinks into the dark card
  const shared = { height: 188 * scale, selected, secondary, stressed, onToggle, rim: "#6a6a69" };
  return (
    <View
      className="flex-row justify-around rounded-2xl bg-[#1b1b1a] pt-3 pb-2"
      // Read-only, the pills under the figure say the same in words
      {...(onToggle
        ? {}
        : {
            accessible: true,
            accessibilityRole: "image" as const,
            accessibilityLabel: [
              selected.length && `Main muscles: ${selected.map(m => MUSCLE_LABEL[m]).join(", ")}`,
              stressed.length && `Stressed: ${stressed.map(a => AREA_LABEL[a]).join(", ")}`,
            ]
              .filter(Boolean)
              .join(". "),
          })}
    >
      <Figure view={FRONT} label="Front" withThighExtras {...shared} />
      <Figure view={BACK} label="Back" {...shared} />
    </View>
  );
};
