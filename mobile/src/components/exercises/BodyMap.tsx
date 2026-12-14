import React, { memo, type ReactNode, useId } from "react";
import { View } from "react-native";
import Svg, {
  Circle,
  ClipPath,
  Defs,
  G,
  Line,
  LinearGradient,
  Path,
  Rect,
  Stop,
} from "react-native-svg";
import type { Area, Muscle } from "../../db/types";
import { AREA_LABEL, MUSCLE_LABEL } from "../../workout/labels";
import { isPainLit, TAG_COLOR, type PainSide, type PainSpot } from "../../workout/setTags";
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
import { handSide, musclePathSides, sideAt } from "./bodySides";

const OFF = "#4a4a49";
const SEAM = "#262625";
const ALSO_FILL = "#FFB34799";
/** Main muscles fill with an amber-to-red gradient; pills use the colour halfway. */
const MAIN_START = "#FFB347";
const MAIN_END = "#FF453A";
export const MAIN_COLOR = "#FF7A45";
export const ALSO_COLOR = "#FFB347";
export const JOINT_COLOR = "#FF453A";

export const PAIN_COLOR = TAG_COLOR.pain;

/** Mirrors the viewer's left half onto the right. */
const MIRROR = `translate(${BODY_WIDTH} 0) scale(-1 1)`;

const NECK = "trapezius_neck" as const;
/** The source art only rings the neck on the back; picking pain rings the throat too */
const FRONT_NECK = { area: NECK, x: 330.26, y: 172 };
/**
 * The back of the neck, between the hairline and the traps: the art draws no muscle there, so a
 * picked neck fills this in place of a ring on the traps
 */
const BACK_NECK =
  "M289.6,135.5 C294,138.5 297.5,141.5 300.8,140.8 C310,138 320,131.3 330.26,131.3 C340.5,131.3 350.5,138 359.7,140.8 C363,141.5 366.5,138.5 370.9,135.5 L371.6,175.2 C371.9,178.3 375,182 386.3,189.9 C368,187.5 350,188 335,188.3 L325.5,188.3 C310,188 292,187.5 274.2,189.9 C285.5,182 288.6,178.3 288.9,175.2 Z";
/** The bare neck between the head and the traps, which has no muscle of its own to tap */
const NECK_TAP = { x: 290, y: 132, width: 80, height: 50 };

/** The figure's halves, for a muscle drawn once across the middle */
const HALVES = ["left", "right"] as const;

/**
 * One view of the body. With `allJoints`, every joint shows as a grey ring (red when stressed),
 * and `onToggleJoint` makes the rings and hands tappable. With `pain`, each side of a muscle or
 * joint is its own spot, lit in the pain colour; it replaces the other colouring and taps.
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
  pain,
  viewBox = [0, 0, BODY_WIDTH, BODY_HEIGHT],
  overlay,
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
  /** Picking where it hurt. With `joints` the rings and hands take the taps, else the muscles */
  pain?: { spots: PainSpot[]; joints: boolean; onPick: (spot: PainSpot) => void };
  /** The part of the body to show, [x, y, width, height] in the paths' coordinates */
  viewBox?: [number, number, number, number];
  /** Drawn last, inside the Svg, in the same coordinates */
  overlay?: ReactNode;
}) {
  // useId gives ":r1:"; colons don't survive url(#…)
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const heat = `heat${id}`;
  const thigh = `thigh${id}`;
  const muscleSpot = (muscle: Muscle, side: PainSide | null): PainSpot => ({
    kind: "muscle",
    part: muscle,
    side,
  });
  const jointSpot = (area: Area, side: PainSide | null): PainSpot => ({
    kind: "joint",
    part: area,
    side,
  });
  const fill = (muscle: Muscle, side: PainSide | null) => {
    if (pain) return isPainLit(pain.spots, muscleSpot(muscle, side)) ? PAIN_COLOR : OFF;
    return selected.includes(muscle)
      ? `url(#${heat})`
      : secondary.includes(muscle)
        ? ALSO_FILL
        : OFF;
  };
  const press = (muscle: Muscle, side: PainSide | null) => {
    if (pain) return pain.joints ? undefined : () => pain.onPick(muscleSpot(muscle, side));
    return onToggle ? () => onToggle(muscle) : undefined;
  };
  const pressJoint = (area: Area, side: PainSide | null) => {
    if (pain) return pain.joints ? () => pain.onPick(jointSpot(area, side)) : undefined;
    return onToggleJoint ? () => onToggleJoint(area) : undefined;
  };
  const jointLit = (area: Area, side: PainSide | null) =>
    pain ? isPainLit(pain.spots, jointSpot(area, side)) : stressed.includes(area);
  const jointsTappable = pain ? pain.joints : !!onToggleJoint;
  const showAllJoints = pain ? pain.joints : allJoints;
  const pathSides = musclePathSides(view);
  // Picking muscles, the back shows a picked neck as a lit neck (BACK_NECK), not a ring
  const backNeckLit = !!pain && view === BACK && jointLit(NECK, null);
  const joints =
    pain && view === FRONT
      ? [...view.joints, FRONT_NECK]
      : backNeckLit && !pain.joints
        ? view.joints.filter(j => j.area !== NECK)
        : view.joints;
  // The extras are drawn on the figure's left thigh, then mirrored onto its right
  const extrasFor = (side: PainSide | null) =>
    THIGH_EXTRAS.map(({ muscle, d }) => (
      <Path
        key={muscle}
        d={d}
        fill={fill(muscle, side)}
        stroke={SEAM}
        strokeWidth={3.5}
        clipPath={`url(#${thigh})`}
        onPress={press(muscle, side)}
      />
    ));

  return (
    <View className="items-center gap-1">
      {/* As wide as the shown part's own shape, so a zoomed-in part fills its frame */}
      <Svg width={(height * viewBox[2]) / viewBox[3]} height={height} viewBox={viewBox.join(" ")}>
        <Defs>
          <LinearGradient id={heat} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={MAIN_START} />
            <Stop offset="1" stopColor={MAIN_END} />
          </LinearGradient>
          <ClipPath id={thigh}>
            <Path d={QUAD_LEFT} />
          </ClipPath>
          <ClipPath id={`left${id}`}>
            <Rect x={0} y={0} width={BODY_WIDTH / 2} height={BODY_HEIGHT} />
          </ClipPath>
          <ClipPath id={`right${id}`}>
            <Rect x={BODY_WIDTH / 2} y={0} width={BODY_WIDTH / 2} height={BODY_HEIGHT} />
          </ClipPath>
          {/* Picking, each half of a muscle drawn across the middle is its own spot: a seam goes
              down the middle of it, kept inside the muscle */}
          {pain &&
            view.muscles.map(({ d }, i) =>
              pathSides[i] === null ? (
                <ClipPath key={i} id={`mid${i}${id}`}>
                  <Path d={d} />
                </ClipPath>
              ) : null
            )}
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
        {view.muscles.map(({ muscle, d }, i) =>
          pathSides[i] === null ? (
            // Drawn once across the middle (traps, back, abs): each half is its own side
            HALVES.map(half => {
              const side = sideAt(view, half === "left" ? 0 : BODY_WIDTH);
              return (
                <Path
                  key={`${i}${half}`}
                  d={d}
                  clipPath={`url(#${half}${id})`}
                  fill={fill(muscle, side)}
                  onPress={press(muscle, side)}
                />
              );
            })
          ) : (
            <Path
              key={i}
              d={d}
              fill={fill(muscle, pathSides[i])}
              onPress={press(muscle, pathSides[i])}
            />
          )
        )}
        {pain &&
          view.muscles.map((_, i) =>
            pathSides[i] === null ? (
              <Line
                key={`m${i}`}
                pointerEvents="none"
                x1={BODY_WIDTH / 2}
                y1={0}
                x2={BODY_WIDTH / 2}
                y2={BODY_HEIGHT}
                stroke={SEAM}
                strokeWidth={3.5}
                clipPath={`url(#mid${i}${id})`}
              />
            ) : null
          )}
        {view.hands.map((d, i) => {
          const side = handSide(view, d);
          return (
            <Path
              key={`h${i}`}
              d={d}
              fill={jointLit("fingers", side) ? (pain ? PAIN_COLOR : JOINT_COLOR) : OFF}
              onPress={pressJoint("fingers", side)}
            />
          );
        })}
        {withThighExtras && (
          <>
            <G>{extrasFor(sideAt(view, 0))}</G>
            <G transform={MIRROR}>{extrasFor(sideAt(view, BODY_WIDTH))}</G>
          </>
        )}
        {backNeckLit && <Path pointerEvents="none" d={BACK_NECK} fill={PAIN_COLOR} />}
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
        {joints
          .map(j => ({ ...j, side: sideAt(view, j.x) }))
          .filter(j => showAllJoints || jointLit(j.area, j.side))
          .map((j, i) => {
            const on = jointLit(j.area, j.side);
            const color = pain ? PAIN_COLOR : JOINT_COLOR;
            return (
              <G key={`j${i}`} onPress={pressJoint(j.area, j.side)}>
                {/* A wider see-through ring, so the small joint is easy to hit */}
                {jointsTappable && <Circle cx={j.x} cy={j.y} r={40} fill="transparent" />}
                {on && <Circle cx={j.x} cy={j.y} r={26} fill={color} opacity={0.25} />}
                <Circle
                  cx={j.x}
                  cy={j.y}
                  r={13}
                  fill="#1b1b1a"
                  stroke={on ? color : "#8e8e93"}
                  strokeWidth={on ? 6 : 4}
                />
              </G>
            );
          })}
        {/* Last, so it takes the tap over the neck ring under it */}
        {pain && !pain.joints && (
          <Rect
            {...NECK_TAP}
            fill="transparent"
            onPress={() => pain.onPick(jointSpot(NECK, null))}
          />
        )}
        {overlay}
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
