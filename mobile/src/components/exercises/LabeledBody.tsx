import React, { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  FadeIn,
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Polyline } from "react-native-svg";
import { GLUTE_PARTS, type Area, type GlutePart, type Muscle } from "../../db/types";
import { CHIP_HEIGHT, figureBox, placeLabels, SUB_INDENT, type Spot } from "../../utils/bodyLabels";
import { AREA_LABEL, MUSCLE_LABEL } from "../../workout/labels";
import { P } from "../P";
import { BACK_ANCHORS, EDGE_STEP, FRONT_ANCHORS } from "./bodyAnchors";
import { Figure, JOINT_COLOR, MAIN_COLOR } from "./BodyMap";
import { BACK, FRONT } from "./bodyPaths";

export type BodySide = "front" | "back";
export type BodyMode = "muscles" | "joints";

/** The figure's labels: on the muscles view, "muscles" goes without saying */
const MUSCLE_SHORT: Record<Muscle, string> = { ...MUSCLE_LABEL, lower_back: "Lower back" };
const LINE = "#8e8e93";
/** One shared empty list, so the memoised figure sees the same prop every render */
const NONE: never[] = [];

/** Under the Glutes label, so "Glute" goes without saying */
const PART_SHORT: Record<GlutePart, string> = { max: "Max", side: "Med & min" };
const PART_KEY = "part:";
const partOf = (key: string) =>
  key.startsWith(PART_KEY) ? (key.slice(PART_KEY.length) as GlutePart) : null;

const SHOW = { duration: 260, easing: Easing.out(Easing.cubic) };

/** One side's figure: fades in growing slightly, fades out shrinking */
const FigureLayer = ({
  shown,
  active,
  left,
  children,
}: {
  shown: SharedValue<number>;
  active: boolean;
  left: number;
  children: React.ReactNode;
}) => {
  const style = useAnimatedStyle(() => ({
    opacity: shown.value,
    transform: [{ scale: 0.94 + 0.06 * shown.value }],
  }));
  return (
    <Animated.View
      pointerEvents={active ? "auto" : "none"}
      style={[{ position: "absolute", left, top: 0 }, style]}
    >
      {children}
    </Animated.View>
  );
};

type Item = { key: string; name: string; count?: number; on: boolean; dim: boolean };

/**
 * One big figure with a label for every muscle (or joint) around it, each with a line to its
 * spot. Labels sit as close to their spot's height as they can without overlapping each other or
 * the figure's arms (utils/bodyLabels). Tapping a label or the body toggles it.
 */
export const LabeledBody = ({
  side,
  mode,
  muscles,
  areas,
  muscleCounts,
  onToggleMuscle,
  onToggleArea,
  gluteParts,
  gluteCounts,
  onToggleGlutePart,
}: {
  side: BodySide;
  mode: BodyMode;
  muscles: Muscle[];
  areas: Area[];
  muscleCounts: Map<string, number>;
  onToggleMuscle: (muscle: Muscle) => void;
  onToggleArea: (area: Area) => void;
  /** With glutes picked, their parts hang under the Glutes label */
  gluteParts: GlutePart[];
  gluteCounts: Map<string, number>;
  onToggleGlutePart: (part: GlutePart) => void;
}) => {
  const [stageWidth, setStageWidth] = useState(0);
  // Measured label widths, keyed "mode:key" since a muscle and a joint can share a key
  const [widths, setWidths] = useState<Record<string, number>>({});
  const anchors = side === "front" ? FRONT_ANCHORS : BACK_ANCHORS;
  const joints = mode === "joints";
  const showParts = !joints && muscles.includes("glutes");
  const spots = useMemo((): Spot<string>[] => {
    if (joints) return anchors.joints;
    if (!showParts) return anchors.muscles;
    return anchors.muscles.flatMap(s =>
      s.key === "glutes"
        ? [
            s,
            // A hair below glutes, so they sort right after it in its column
            ...GLUTE_PARTS.map((part, i) => ({
              ...s,
              key: PART_KEY + part,
              y: s.y + 0.01 * (i + 1),
              follows: true,
            })),
          ]
        : [s]
    );
  }, [anchors, joints, showParts]);
  const color = joints ? JOINT_COLOR : MAIN_COLOR;

  // Start hidden, so the body animates in when the tab opens as well as on a flip
  const reduceMotion = useReducedMotion();
  const frontShown = useSharedValue(0);
  const backShown = useSharedValue(0);
  useEffect(() => {
    const to = (v: number) => (reduceMotion ? v : withTiming(v, SHOW));
    frontShown.value = to(side === "front" ? 1 : 0);
    backShown.value = to(side === "back" ? 1 : 0);
  }, [side, reduceMotion, frontShown, backShown]);

  const items: Item[] = spots.map(s => {
    const part = partOf(s.key);
    if (part) {
      const count = gluteCounts.get(part) ?? 0;
      const on = gluteParts.includes(part);
      return { key: s.key, name: PART_SHORT[part], count, on, dim: count === 0 && !on };
    }
    if (joints) {
      const area = s.key as Area;
      return { key: area, name: AREA_LABEL[area], on: areas.includes(area), dim: false };
    }
    const muscle = s.key as Muscle;
    const count = muscleCounts.get(muscle) ?? 0;
    const on = muscles.includes(muscle);
    // A muscle no exercise would match stays, faded, so the body keeps its shape
    return { key: muscle, name: MUSCLE_SHORT[muscle], count, on, dim: count === 0 && !on };
  });

  const box = figureBox(stageWidth);
  const measured = stageWidth > 0 && spots.every(s => widths[`${mode}:${s.key}`] != null);
  const placed = useMemo(
    () =>
      measured
        ? placeLabels(
            spots,
            Object.fromEntries(spots.map(s => [s.key, widths[`${mode}:${s.key}`]])),
            figureBox(stageWidth),
            { step: EDGE_STEP, left: anchors.left, right: anchors.right }
          )
        : [],
    [measured, spots, widths, stageWidth, anchors, mode]
  );
  const at = new Map(placed.map(p => [p.key as string, p]));
  const toggle = (key: string) => {
    const part = partOf(key);
    if (part) onToggleGlutePart(part);
    else if (joints) onToggleArea(key as Area);
    else onToggleMuscle(key as Muscle);
  };

  return (
    <View
      onLayout={e => setStageWidth(Math.round(e.nativeEvent.layout.width))}
      style={{ height: box.height || 300 }}
    >
      {/* Both sides stay mounted, so flipping only swaps which one shows: building the body
          from its paths is the slow part */}
      {stageWidth > 0 &&
        (["front", "back"] as const).map(s => (
          <FigureLayer
            key={s}
            shown={s === "front" ? frontShown : backShown}
            active={s === side}
            left={box.figX}
          >
            <Figure
              view={s === "front" ? FRONT : BACK}
              height={box.height}
              selected={joints ? NONE : muscles}
              secondary={NONE}
              stressed={joints ? areas : NONE}
              onToggle={joints ? undefined : onToggleMuscle}
              withThighExtras={s === "front"}
              allJoints={joints}
              onToggleJoint={joints ? onToggleArea : undefined}
              rim="#6a6a69"
            />
          </FigureLayer>
        ))}
      {/* Labels and lines fade in again on every switch: a new key mounts them fresh */}
      <Animated.View
        key={`${side}:${mode}`}
        entering={reduceMotion ? undefined : FadeIn.duration(220).delay(80)}
        pointerEvents="box-none"
        style={StyleSheet.absoluteFill}
      >
        {measured && (
          <Svg
            width={stageWidth}
            height={box.height}
            style={{ position: "absolute", left: 0, top: 0 }}
            pointerEvents="none"
          >
            {placed.map(p => {
              // A glute part hangs under its Glutes label: a pipe from under that label, not a line
              // to the body
              if (p.follows) {
                const lead = placed[placed.indexOf(p) - 1];
                const above = lead?.follows ? lead.y : (lead?.y ?? p.y) + CHIP_HEIGHT / 2;
                const pipe = p.side === "L" ? SUB_INDENT / 2 : stageWidth - SUB_INDENT / 2;
                const edge = p.side === "L" ? p.x : p.x + p.w;
                return (
                  <Polyline
                    key={p.key}
                    points={`${pipe},${above} ${pipe},${p.y} ${edge},${p.y}`}
                    fill="none"
                    stroke={color}
                    strokeWidth={1.5}
                  />
                );
              }
              const on = items.find(i => i.key === p.key)?.on;
              const edge = p.side === "L" ? p.x + p.w : p.x;
              const elbow = p.side === "L" ? edge + 10 : edge - 10;
              const stroke = on ? color : LINE;
              return (
                <React.Fragment key={p.key}>
                  <Polyline
                    points={`${edge},${p.y} ${elbow},${p.y} ${p.ax},${p.ay}`}
                    fill="none"
                    stroke={stroke}
                    strokeWidth={on ? 1.5 : 1}
                  />
                  {/* A joint already has its ring */}
                  {!joints && (
                    <Circle
                      cx={p.ax}
                      cy={p.ay}
                      r={3}
                      fill={stroke}
                      stroke="#222221"
                      strokeWidth={1.5}
                    />
                  )}
                </React.Fragment>
              );
            })}
          </Svg>
        )}
        {items.map(item => {
          const p = at.get(item.key);
          const id = `${mode}:${item.key}`;
          return (
            <Pressable
              key={id}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: item.on }}
              accessibilityLabel={
                joints
                  ? `Go easy on ${AREA_LABEL[item.key as Area]}`
                  : `${partOf(item.key) ? `Glutes, ${item.name}` : item.name}, ${item.count} exercises`
              }
              onPress={() => toggle(item.key)}
              hitSlop={{ top: 2, bottom: 2 }}
              onLayout={e => {
                const w = Math.ceil(e.nativeEvent.layout.width);
                if (widths[id] !== w) setWidths(prev => ({ ...prev, [id]: w }));
              }}
              style={{
                position: "absolute",
                // A right-hand label hangs from the right edge: positioned by its own width from the
                // left, it would get exactly that width to lay out in, measure a hair narrower and
                // move again, every frame
                ...(p?.side === "R"
                  ? { right: p.follows ? SUB_INDENT : 0 }
                  : { left: p?.follows ? SUB_INDENT : 0 }),
                top: (p?.y ?? CHIP_HEIGHT / 2) - CHIP_HEIGHT / 2,
                // Hidden until every label is measured and placed
                opacity: p ? (item.dim ? 0.45 : 1) : 0,
              }}
            >
              {({ pressed }) => (
                <View
                  style={{
                    height: CHIP_HEIGHT,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 5,
                    paddingHorizontal: 9,
                    borderRadius: 10,
                    backgroundColor: item.on ? color : "#3a3a39",
                    transform: [{ scale: pressed ? 0.92 : 1 }],
                  }}
                >
                  <P
                    className="text-[12px]"
                    fontFamily="Rubik-SemiBold"
                    numberOfLines={1}
                    style={{ color: item.on ? (joints ? "#fff" : "#111") : "#E5E5E7" }}
                  >
                    {item.name}
                  </P>
                  {item.count != null && (
                    <P
                      className="text-[11px]"
                      style={{
                        color: item.on ? "#111111aa" : "#8e8e93",
                        fontVariant: ["tabular-nums"],
                      }}
                    >
                      {item.count}
                    </P>
                  )}
                </View>
              )}
            </Pressable>
          );
        })}
      </Animated.View>
    </View>
  );
};
