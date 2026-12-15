import React, { useEffect } from "react";
import { View } from "react-native";
import Animated, {
  Easing,
  useAnimatedProps,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { Circle, Ellipse, G, Path, Text as SvgText } from "react-native-svg";
import { type Band, SITES, type SiteKey, siteOf } from "../../measure/sites";
import { Figure } from "../exercises/BodyMap";
import { FRONT } from "../exercises/bodyPaths";

const TAPE = "#F5C542";
const WRONG = "#E5E5E7";
const NO = "#FF453A";
const PRIMARY = "#0A84FF";
const RIM = "#5a5a59";
/** Zoom boxes differ in size; marks are sized for one this wide and scaled for the rest */
const BASE_ZOOM_WIDTH = 260;

const AnimatedEllipse = Animated.createAnimatedComponent(Ellipse);

/** An ellipse's circumference (Ramanujan), the length of the dash that draws the tape on */
const perimeter = ({ rx, ry }: Band) =>
  Math.PI * (3 * (rx + ry) - Math.sqrt((3 * rx + ry) * (rx + 3 * ry)));

/** The point `gap` past one end of a band, along its long axis; side 1 is the end at angle 0 */
const endOf = (b: Band, side: 1 | -1, gap: number) => {
  const a = (b.angle * Math.PI) / 180;
  return {
    x: b.cx + side * Math.cos(a) * (b.rx + gap),
    y: b.cy + side * Math.sin(a) * (b.rx + gap),
  };
};

const rotate = (b: Band) => `rotate(${b.angle} ${b.cx} ${b.cy})`;

/** The tape wraps on: one dash the ellipse's length, pulled in from fully hidden */
const Tape = ({ band, width }: { band: Band; width: number }) => {
  const length = perimeter(band);
  const still = useReducedMotion();
  const drawn = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (!still) drawn.value = withTiming(1, { duration: 700, easing: Easing.out(Easing.cubic) });
  }, [drawn, still]);
  const props = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - drawn.value) }));
  return (
    <AnimatedEllipse
      cx={band.cx}
      cy={band.cy}
      rx={band.rx}
      ry={band.ry}
      fill="none"
      stroke={TAPE}
      strokeWidth={width}
      strokeDasharray={`${length} ${length}`}
      animatedProps={props}
      transform={rotate(band)}
    />
  );
};

type Props =
  | { mode: "pick"; height: number; picked: SiteKey[]; onToggle: (k: SiteKey) => void }
  | { mode: "site"; height: number; width: number; site: SiteKey };

/** A zoom box widened (or narrowed) around its centre to a frame's shape, so the body fills the frame */
export const fitZoom = (
  [x, y, w, h]: [number, number, number, number],
  frameWidth: number,
  frameHeight: number
): [number, number, number, number] => {
  const fitted = (h * frameWidth) / frameHeight;
  return [x + (w - fitted) / 2, y, fitted, h];
};

/**
 * The front figure with the measuring spots. `pick` shows the whole body with a dot per site to
 * toggle; `site` zooms to one site, with the tape wrapping on at the right spot and the common
 * wrong spots faded and crossed out.
 */
export const MeasureFigure = (props: Props) => {
  const shared = {
    view: FRONT,
    height: props.height,
    rim: RIM,
    selected: [],
    secondary: [],
    stressed: [],
  };

  if (props.mode === "pick") {
    const { picked, onToggle } = props;
    return (
      <Figure
        {...shared}
        overlay={SITES.map(({ key, dot }) => {
          const on = picked.includes(key);
          return (
            <G key={key} onPress={() => onToggle(key)}>
              {/* A wider see-through ring, so the dot is easy to hit */}
              <Circle cx={dot.x} cy={dot.y} r={40} fill="transparent" />
              {on && <Circle cx={dot.x} cy={dot.y} r={34} fill={PRIMARY} opacity={0.25} />}
              <Circle
                cx={dot.x}
                cy={dot.y}
                r={on ? 20 : 17}
                fill={on ? PRIMARY : "#1b1b1a"}
                stroke={on ? "#ffffff" : "#8e8e93"}
                strokeWidth={on ? 6 : 5}
              />
            </G>
          );
        })}
      />
    );
  }

  const site = siteOf(props.site);
  const unit = site.zoom[2] / BASE_ZOOM_WIDTH;
  // Labels go on the outer side of a limb; on the trunk "here" sits right and the ✕ left
  const outer: 1 | -1 = site.tape.cx < 300 ? -1 : 1;
  const crossSide: 1 | -1 = site.sided ? outer : -1;
  const here = endOf(site.tape, outer, 10 * unit);
  const fontSize = 22 * unit;
  const s = 6 * unit;
  return (
    // The Svg may draw past its box on some platforms; the zoom must not
    <View className="overflow-hidden">
      <Figure
        {...shared}
        viewBox={fitZoom(site.zoom, props.width, props.height)}
        overlay={
          <>
            {site.wrong.map((b, i) => {
              const x = endOf(b, crossSide, 20 * unit);
              return (
                <G key={i} pointerEvents="none">
                  <Ellipse
                    cx={b.cx}
                    cy={b.cy}
                    rx={b.rx}
                    ry={b.ry}
                    fill="none"
                    stroke={WRONG}
                    strokeWidth={5 * unit}
                    strokeDasharray={`${10 * unit} ${9 * unit}`}
                    opacity={0.35}
                    transform={rotate(b)}
                  />
                  <G transform={`translate(${x.x} ${x.y})`} opacity={0.9}>
                    <Circle r={13 * unit} fill="#151514" />
                    <Path
                      d={`M${-s},${-s} L${s},${s} M${s},${-s} L${-s},${s}`}
                      stroke={NO}
                      strokeWidth={4 * unit}
                      strokeLinecap="round"
                    />
                  </G>
                </G>
              );
            })}
            {/* Keyed by site, so moving to the next site wraps the tape on again */}
            <Tape key={site.key} band={site.tape} width={10 * unit} />
            <SvgText
              x={here.x}
              y={here.y + fontSize * 0.35}
              textAnchor={outer === 1 ? "start" : "end"}
              fill={TAPE}
              fontSize={fontSize}
              fontFamily="Rubik-SemiBold"
            >
              here
            </SvgText>
          </>
        }
      />
    </View>
  );
};
