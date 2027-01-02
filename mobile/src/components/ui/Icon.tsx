import React from "react";
import Svg, { Circle, Ellipse, G, Path, Rect } from "react-native-svg";

/**
 * The app's own icon set, drawn on a 32×32 grid.
 *
 * Two kinds:
 * - Controls (✓, ＋, ✕, arrows, chevrons, ⋯): one colour, `color` or light grey.
 * - Objects (kg, rest, note, trash, calendar…): two-tone in their own colours. Pass `color` to
 *   draw one in a single colour instead, e.g. on a coloured button or a tab that isn't picked.
 */

type Tones = { a: string; b: string; c: string; ink: string };

const DEFAULT = "#E5E5E7";
const S = { strokeLinecap: "round", strokeLinejoin: "round", fill: "none" } as const;

/** One-colour line icons */
const CONTROLS = {
  check: (c: string) => <Path d="M8 16.5l5.5 5.5L24 11" stroke={c} strokeWidth={3.4} {...S} />,
  add: (c: string) => <Path d="M16 8v16M8 16h16" stroke={c} strokeWidth={3.4} {...S} />,
  remove: (c: string) => <Path d="M8 16h16" stroke={c} strokeWidth={3.4} {...S} />,
  close: (c: string) => <Path d="M9 9l14 14M23 9L9 23" stroke={c} strokeWidth={3.4} {...S} />,
  more: (c: string) => (
    <G fill={c}>
      <Circle cx={8} cy={16} r={2.6} />
      <Circle cx={16} cy={16} r={2.6} />
      <Circle cx={24} cy={16} r={2.6} />
    </G>
  ),
  "chevron-left": (c: string) => <Path d="M19 8l-8 8 8 8" stroke={c} strokeWidth={3.4} {...S} />,
  "chevron-right": (c: string) => <Path d="M13 8l8 8-8 8" stroke={c} strokeWidth={3.4} {...S} />,
  "chevron-up": (c: string) => <Path d="M8 19l8-8 8 8" stroke={c} strokeWidth={3.4} {...S} />,
  "chevron-down": (c: string) => <Path d="M8 13l8 8 8-8" stroke={c} strokeWidth={3.4} {...S} />,
  "caret-up": (c: string) => (
    <Path d="M10 20h12l-6-8z" fill={c} stroke={c} strokeWidth={3} strokeLinejoin="round" />
  ),
  "caret-down": (c: string) => (
    <Path d="M10 12h12l-6 8z" fill={c} stroke={c} strokeWidth={3} strokeLinejoin="round" />
  ),
  "arrow-up": (c: string) => <Path d="M16 26V7M8 14l8-8 8 8" stroke={c} strokeWidth={3.4} {...S} />,
  "arrow-down": (c: string) => (
    <Path d="M16 6v19M8 18l8 8 8-8" stroke={c} strokeWidth={3.4} {...S} />
  ),
  "arrow-right": (c: string) => (
    <Path d="M6 16h19M18 8l8 8-8 8" stroke={c} strokeWidth={3.4} {...S} />
  ),
  "arrow-left": (c: string) => (
    <Path d="M26 16H7M14 8l-8 8 8 8" stroke={c} strokeWidth={3.4} {...S} />
  ),
  // A hook back to the left: take the last one away
  undo: (c: string) => (
    <Path d="M12 7l-6 6 6 6M6 13h13a6.5 6.5 0 0 1 0 13h-6" stroke={c} strokeWidth={3.4} {...S} />
  ),
  "trend-down": (c: string) => (
    <Path d="M4 9l8 9 6-6 9 11M21 23h6v-6" stroke={c} strokeWidth={3.2} {...S} />
  ),
  search: (c: string) => (
    <G>
      <Circle cx={14} cy={14} r={8} stroke={c} strokeWidth={3.2} fill="none" />
      <Path d="M20 20l6 6" stroke={c} strokeWidth={3.4} {...S} />
    </G>
  ),
  play: (c: string) => (
    <Path d="M12 9.5v13l10-6.5z" fill={c} stroke={c} strokeWidth={5} strokeLinejoin="round" />
  ),
  pause: (c: string) => (
    <G fill={c}>
      <Rect x={8.5} y={7} width={5.5} height={18} rx={2.2} />
      <Rect x={18} y={7} width={5.5} height={18} rx={2.2} />
    </G>
  ),
  stop: (c: string) => <Rect x={8.5} y={8.5} width={15} height={15} rx={3} fill={c} />,
  /** A filled circle with an ✕, for clearing a field */
  clear: (c: string) => (
    <G>
      <Circle cx={16} cy={16} r={12} fill={c} />
      <Path d="M12 12l8 8M20 12l-8 8" stroke="rgba(0,0,0,0.6)" strokeWidth={3} {...S} />
    </G>
  ),
  "check-circle": (c: string) => (
    <G>
      <Circle cx={16} cy={16} r={12.5} fill={c} />
      <Path d="M10.5 16.5l4 4 7.5-8" stroke="rgba(0,0,0,0.55)" strokeWidth={3.2} {...S} />
    </G>
  ),
  /** An outlined circle with a ✓: start selecting */
  select: (c: string) => (
    <G>
      <Circle cx={16} cy={16} r={11.5} stroke={c} strokeWidth={2.8} fill="none" />
      <Path d="M11 16.5l3.5 3.5 6.5-7" stroke={c} strokeWidth={3} {...S} />
    </G>
  ),
  "add-circle": (c: string) => (
    <G>
      <Circle cx={16} cy={16} r={11.5} stroke={c} strokeWidth={2.8} fill="none" />
      <Path d="M16 11v10M11 16h10" stroke={c} strokeWidth={3} {...S} />
    </G>
  ),
  circle: (c: string) => <Circle cx={16} cy={16} r={10} stroke={c} strokeWidth={2.8} fill="none" />,
  checkbox: (c: string) => (
    <G>
      <Rect x={5} y={5} width={22} height={22} rx={6} fill={c} />
      <Path d="M10.5 16.5l4 4 7-8" stroke="rgba(0,0,0,0.6)" strokeWidth={3.2} {...S} />
    </G>
  ),
  "checkbox-empty": (c: string) => (
    <Rect x={6} y={6} width={20} height={20} rx={5.5} stroke={c} strokeWidth={2.8} fill="none" />
  ),
  filters: (c: string) => (
    <G>
      <Path d="M5 10h22M5 22h22" stroke={c} strokeWidth={2.8} {...S} />
      <Circle cx={12} cy={10} r={3.8} fill={c} />
      <Circle cx={21} cy={22} r={3.8} fill={c} />
    </G>
  ),
  /** Three bars rising to the right: an exercise's progress. A control, so it fits a grey button */
  chart: (c: string) => <Path d="M9 25v-7M16 25V8M23 25V13" stroke={c} strokeWidth={3.4} {...S} />,
};

type Obj = {
  tones: [a: string, b: string, c?: string, ink?: string];
  draw: (t: Tones) => React.ReactElement;
};

const ORANGE = ["#FF9F0A", "#ffc266"] as const;
const BLUE = ["#0A84FF", "#64D2FF"] as const;
const RED = ["#FF453A", "#ff8a84"] as const;
const GREEN = ["#30D158", "#a6f0b9"] as const;
const PURPLE = ["#BF5AF2", "#dca6f7"] as const;
const INDIGO = ["#5E5CE6", "#a9a8f5"] as const;
const YELLOW = ["#FFD60A", "#fff0a0"] as const;
const GREY = ["#8E8E93", "#E5E5E7"] as const;
const TEAL = ["#30B0C7", "#8fd8e6"] as const;
const BROWN = ["#AC8E68", "#d9c6ad"] as const;
const PINK = ["#FF6482", "#ffb0bf"] as const;

/** Two-tone object icons */
/** The level icons' three rising bars; the unlit ones stay faint in the same hue. */
const LevelBars = ({ lit, a }: { lit: number; a: string }) => (
  <G>
    {[
      [5, 19],
      [13, 12],
      [21, 5],
    ].map(([x, y], i) => (
      <Rect
        key={x}
        x={x}
        y={y}
        width={6}
        height={28 - y}
        rx={2}
        fill={a}
        opacity={i < lit ? 1 : 0.3}
      />
    ))}
  </G>
);

const OBJECTS = {
  barbell: {
    tones: [...ORANGE],
    draw: ({ a, b, c }) => (
      <G>
        <Rect x={3} y={10} width={5} height={12} rx={1.5} fill={a} />
        <Rect x={24} y={10} width={5} height={12} rx={1.5} fill={a} />
        <Rect x={8} y={12.5} width={3} height={7} rx={1} fill={b} />
        <Rect x={21} y={12.5} width={3} height={7} rx={1} fill={b} />
        <Rect x={11} y={15} width={10} height={2} rx={1} fill={c} />
      </G>
    ),
  },
  /** Stopwatch: rest and timed things */
  timer: {
    tones: [BLUE[0], BLUE[1], "#cfe7ff"],
    draw: ({ a, b, c }) => (
      <G>
        <Rect x={13} y={3} width={6} height={3} rx={1.5} fill={b} />
        <Circle cx={16} cy={18} r={10} fill={a} />
        <Circle cx={16} cy={18} r={7.5} fill={c} />
        <Path d="M16 18v-5.5M16 18l3.5 2.5" stroke={a} strokeWidth={2.4} {...S} />
      </G>
    ),
  },
  clock: {
    tones: [BLUE[0], "#cfe7ff"],
    draw: ({ a, b }) => (
      <G>
        <Circle cx={16} cy={16} r={12} fill={a} />
        <Circle cx={16} cy={16} r={9.5} fill={b} />
        <Path d="M16 16V10M16 16l4 3" stroke={a} strokeWidth={2.6} {...S} />
      </G>
    ),
  },
  note: {
    tones: [YELLOW[0], ORANGE[0], "", "#8a6d00"],
    draw: ({ a, b, ink }) => (
      <G>
        <Rect x={6} y={4} width={17} height={23} rx={3} fill={a} />
        <Path d="M10 11h9M10 15h9M10 19h5" stroke={ink} strokeWidth={2} {...S} />
        <Path d="M24 13l3 3-8 8-4 1 1-4z" fill={b} />
      </G>
    ),
  },
  edit: {
    tones: [ORANGE[0], "#ffd9a0", "#ff6961"],
    draw: ({ a, b, c }) => (
      <G>
        <Path d="M9 19L21 7l4 4-12 12z" fill={a} />
        <Path d="M9 19l4 4-6 2z" fill={b} />
        <Path d="M21 7l1.6-1.6a2 2 0 0 1 2.8 0l1.2 1.2a2 2 0 0 1 0 2.8L25 11z" fill={c} />
      </G>
    ),
  },
  tag: {
    // A plain tan label, like the 🏷 it replaced
    tones: ["#E8B96A", "#F5D59A", "", "#2c2c2b"],
    draw: ({ a, b, ink }) => (
      <G transform="rotate(-40 16 16)">
        <Path d="M10 8.5h11a3.5 3.5 0 0 1 3.5 3.5v8a3.5 3.5 0 0 1-3.5 3.5H10l-6.5-7.5z" fill={a} />
        <Path d="M10 8.5h11a3.5 3.5 0 0 1 3.5 3.5v2.5H4.8z" fill={b} />
        <Circle cx={9.4} cy={16} r={2} fill={ink} />
      </G>
    ),
  },
  flame: {
    tones: [ORANGE[0], YELLOW[0]],
    draw: ({ a, b }) => (
      <G>
        <Path
          d="M16 3c1 6 9 8 9 16a9 9 0 0 1-18 0c0-5 3-7 4-10 1 3 2 4 3 4 0-4 1-7 2-10z"
          fill={a}
        />
        <Path d="M16 17c2 2 4 3 4 6a4 4 0 0 1-8 0c0-2 2-4 4-6z" fill={b} />
      </G>
    ),
  },
  calendar: {
    tones: [RED[0], "#ffd9d6"],
    draw: ({ a, b, c }) => (
      <G>
        <Rect x={4} y={6} width={24} height={22} rx={4} fill={a} />
        <Path d="M4 12h24v12a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z" fill={b} />
        <Rect x={9} y={3} width={3} height={6} rx={1.5} fill={c} />
        <Rect x={20} y={3} width={3} height={6} rx={1.5} fill={c} />
        <Rect x={9} y={16} width={4} height={4} rx={1} fill={a} />
      </G>
    ),
  },
  trend: {
    tones: [...GREEN],
    draw: ({ a, b }) => (
      <G>
        <Path d="M4 26l8-10 6 6 10-14" stroke={a} strokeWidth={3.2} {...S} />
        <Circle cx={28} cy={8} r={3} fill={b} />
      </G>
    ),
  },
  /** Axes with a rising line: opens a chart */
  graph: {
    tones: [GREY[0], BLUE[0]],
    draw: ({ a, b }) => (
      <G>
        <Path d="M7 6v19.5h19.5" stroke={a} strokeWidth={3.2} {...S} />
        <Path d="M11.5 19.5l4.5-5 4 3 6-7.5" stroke={b} strokeWidth={3.2} {...S} />
      </G>
    ),
  },
  /** Stairs: a progression step */
  step: {
    tones: [...GREEN],
    draw: ({ a, b }) => (
      <G>
        <Path d="M4 27h7v-6h7v-6h7V8h3v19z" fill={a} />
        <Path d="M4 27h7v-6h7v-6h7" stroke={b} strokeWidth={2} {...S} />
      </G>
    ),
  },
  /** A clipboard being written on: making a new workout */
  "make-workout": {
    tones: [...PURPLE, "#f3e3fc", "#2c2c2b"],
    draw: ({ a, b, c, ink }) => {
      // In one colour the lines would vanish into the board, so they take the ink instead
      const line = c === a ? ink : c;
      return (
        <G>
          <Rect x={4} y={6} width={19} height={23} rx={3.5} fill={a} />
          <Rect x={8.5} y={3.5} width={10} height={5} rx={2} fill={b} />
          <Rect x={8} y={13} width={11} height={2.6} rx={1.3} fill={line} />
          <Rect x={8} y={18} width={7} height={2.6} rx={1.3} fill={line} />
          <Path
            d="M27.5 12.5l2.5 2.5-10 10-4 1.2 1.2-4z"
            fill={b}
            stroke={ink}
            strokeWidth={1.4}
            strokeLinejoin="round"
          />
        </G>
      );
    },
  },
  sparkles: {
    tones: [...PURPLE],
    draw: ({ a, b }) => (
      <G>
        <Path d="M14 4c1 6 3 8 9 9-6 1-8 3-9 9-1-6-3-8-9-9 6-1 8-3 9-9z" fill={a} />
        <Path
          d="M24 19c.5 3 1.5 4 4.5 4.5-3 .5-4 1.5-4.5 4.5-.5-3-1.5-4-4.5-4.5 3-.5 4-1.5 4.5-4.5z"
          fill={b}
        />
      </G>
    ),
  },
  skip: {
    tones: [...YELLOW],
    draw: ({ a, b }) => (
      <G>
        <Path d="M6 9v14l9-7z" fill={a} stroke={a} strokeWidth={2.5} strokeLinejoin="round" />
        <Path d="M15 9v14l9-7z" fill={b} stroke={b} strokeWidth={2.5} strokeLinejoin="round" />
        <Rect x={24.5} y={7} width={3} height={18} rx={1.5} fill={a} />
      </G>
    ),
  },
  trash: {
    tones: ["#ff6961", "#ff8a84", "", "#b3261e"],
    draw: ({ a, b, ink }) => (
      <G>
        <Rect x={6} y={7} width={20} height={3} rx={1.5} fill={a} />
        <Rect x={13} y={4} width={6} height={3} rx={1.5} fill={a} />
        <Path d="M8 11h16l-1.5 15a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2z" fill={b} />
        <Path d="M13 15v9M19 15v9" stroke={ink} strokeWidth={2} {...S} />
      </G>
    ),
  },
  flag: {
    tones: [RED[0], RED[1]],
    draw: ({ a, c }) => (
      <G>
        <Path d="M8 4v24" stroke={c} strokeWidth={2.6} {...S} />
        <Path
          d="M9 5h16l-4 5 4 5H9z"
          fill={a}
          stroke={a}
          strokeWidth={1.5}
          strokeLinejoin="round"
        />
      </G>
    ),
  },
  settings: {
    tones: [GREY[0], GREY[1], "", "#2c2c2e"],
    draw: ({ a, ink }) => (
      <G>
        {/* Eight square teeth round a wheel */}
        {[0, 45, 90, 135, 180, 225, 270, 315].map(deg => (
          <Rect
            key={deg}
            x={13}
            y={2.5}
            width={6}
            height={7}
            rx={1.8}
            fill={a}
            transform={`rotate(${deg} 16 16)`}
          />
        ))}
        <Circle cx={16} cy={16} r={9.5} fill={a} />
        <Circle cx={16} cy={16} r={4} fill={ink} />
      </G>
    ),
  },
  /** The floating workout bubble: a round clock with its progress ring */
  bubble: {
    tones: ["#0A84FF", "#3a3a3c", "#E5E5E7", "#636366"],
    draw: ({ a, b, c, ink }) => (
      <G>
        <Circle cx={16} cy={16} r={12} fill={b} stroke={ink} strokeWidth={3} />
        <Path d="M16 4a12 12 0 0 1 11.4 8.3" stroke={a} strokeWidth={3} {...S} />
        <Path d="M11 14.5h10M12.5 19h7" stroke={c} strokeWidth={2.4} {...S} />
      </G>
    ),
  },
  save: {
    tones: [BLUE[0], "#cfe7ff"],
    draw: ({ a, b }) => (
      <G>
        <Path d="M5 8a3 3 0 0 1 3-3h13l6 6v13a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3z" fill={a} />
        <Rect x={10} y={5} width={10} height={7} rx={1} fill={b} />
        <Rect x={9} y={17} width={14} height={10} rx={1.5} fill={b} />
      </G>
    ),
  },
  download: {
    tones: [BLUE[0], "#cfe7ff"],
    draw: ({ a, b }) => (
      <G>
        <Path d="M6 18v6a3 3 0 0 0 3 3h14a3 3 0 0 0 3-3v-6z" fill={a} />
        <Path d="M16 4v15M11 14l5 5 5-5" stroke={b} strokeWidth={3} {...S} />
      </G>
    ),
  },
  cloud: {
    tones: [...BLUE],
    draw: ({ a, b }) => (
      <G>
        <Path d="M9 26a6 6 0 0 1-.6-12A8 8 0 0 1 24 12.5a6.8 6.8 0 0 1 0 13.5z" fill={a} />
        <Circle cx={16} cy={14} r={5} fill={b} opacity={0.35} />
      </G>
    ),
  },
  "cloud-down": {
    tones: [BLUE[0], "#cfe7ff"],
    draw: ({ a, b }) => (
      <G>
        <Path d="M9 26a6 6 0 0 1-.6-12A8 8 0 0 1 24 12.5a6.8 6.8 0 0 1 0 13.5z" fill={a} />
        <Path d="M16 13v9M12.5 18.5L16 22l3.5-3.5" stroke={b} strokeWidth={2.6} {...S} />
      </G>
    ),
  },
  "cloud-up": {
    tones: [BLUE[0], "#cfe7ff"],
    draw: ({ a, b }) => (
      <G>
        <Path d="M9 26a6 6 0 0 1-.6-12A8 8 0 0 1 24 12.5a6.8 6.8 0 0 1 0 13.5z" fill={a} />
        <Path d="M16 23v-9M12.5 17.5L16 14l3.5 3.5" stroke={b} strokeWidth={2.6} {...S} />
      </G>
    ),
  },
  "cloud-done": {
    tones: [BLUE[0], "#cfe7ff"],
    draw: ({ a, b }) => (
      <G>
        <Path d="M9 26a6 6 0 0 1-.6-12A8 8 0 0 1 24 12.5a6.8 6.8 0 0 1 0 13.5z" fill={a} />
        <Path d="M12 19l3 3 5.5-6" stroke={b} strokeWidth={2.6} {...S} />
      </G>
    ),
  },
  swap: {
    tones: [...INDIGO],
    draw: ({ a, b }) => (
      <G>
        <Path d="M5 11h17M18 6l5 5-5 5" stroke={a} strokeWidth={3} {...S} />
        <Path d="M27 21H10M14 16l-5 5 5 5" stroke={b} strokeWidth={3} {...S} />
      </G>
    ),
  },
  /** Up and down arrows: change the order */
  reorder: {
    tones: [...BLUE],
    draw: ({ a, b }) => (
      <G>
        <Path d="M11 26V6M6 11l5-5 5 5" stroke={a} strokeWidth={3} {...S} />
        <Path d="M21 6v20M16 21l5 5 5-5" stroke={b} strokeWidth={3} {...S} />
      </G>
    ),
  },
  /** Two linked rings */
  superset: {
    tones: [...BLUE],
    draw: ({ a, b }) => (
      <G>
        <Rect x={4} y={10} width={14} height={12} rx={6} stroke={a} strokeWidth={3.2} fill="none" />
        <Rect
          x={14}
          y={10}
          width={14}
          height={12}
          rx={6}
          stroke={b}
          strokeWidth={3.2}
          fill="none"
        />
      </G>
    ),
  },
  /** A clipboard with a plan on it: the presets (routines) */
  presets: {
    tones: [...RED],
    draw: ({ a, b, c }) => (
      <G>
        <Rect x={6} y={6} width={20} height={23} rx={3.5} fill={a} />
        <Rect x={11} y={3.5} width={10} height={5} rx={2} fill={b} />
        <Rect x={10} y={13} width={12} height={2.6} rx={1.3} fill={c} />
        <Rect x={10} y={18} width={12} height={2.6} rx={1.3} fill={c} />
        <Rect x={10} y={23} width={8} height={2.6} rx={1.3} fill={c} />
      </G>
    ),
  },
  /** A figure mid-lunge: the exercise library */
  exercise: {
    tones: [...GREEN],
    draw: ({ a }) => (
      <G>
        <Circle cx={17} cy={6.5} r={3.2} fill={a} />
        <Path
          d="M16 11l-2 7M14 18l-6 3v6M14 18l7 4 4 5M16 12l6 3M16 12l-6 2"
          stroke={a}
          strokeWidth={3.4}
          {...S}
        />
      </G>
    ),
  },
  /** A 2×2 grid of rounded squares: an exercise group (spec 20) */
  group: {
    tones: [...PURPLE],
    draw: ({ a, b }) => (
      <G>
        <Rect x={5} y={5} width={9.5} height={9.5} rx={3} fill={a} />
        <Rect x={17.5} y={5} width={9.5} height={9.5} rx={3} fill={b} />
        <Rect x={5} y={17.5} width={9.5} height={9.5} rx={3} fill={b} />
        <Rect x={17.5} y={17.5} width={9.5} height={9.5} rx={3} fill={a} />
      </G>
    ),
  },
  unlink: {
    tones: [...BLUE],
    draw: ({ a, b }) => (
      <G>
        <Path d="M14 10H9a6 6 0 0 0 0 12h5" stroke={a} strokeWidth={3.2} {...S} />
        <Path d="M18 10h5a6 6 0 0 1 0 12h-5" stroke={b} strokeWidth={3.2} {...S} />
      </G>
    ),
  },
  /** Scissors: split a superset */
  split: {
    tones: [...BLUE],
    draw: ({ a, b }) => (
      <G>
        <Path d="M12 20L25 5M20 20L7 5" stroke={b} strokeWidth={3} {...S} />
        <Circle cx={9} cy={23} r={4.2} stroke={a} strokeWidth={3} fill="none" />
        <Circle cx={23} cy={23} r={4.2} stroke={a} strokeWidth={3} fill="none" />
      </G>
    ),
  },
  /** Out of a box: leave the superset */
  leave: {
    tones: [...BLUE],
    draw: ({ a, b }) => (
      <G>
        <Path d="M18 7H9a3 3 0 0 0-3 3v12a3 3 0 0 0 3 3h9" stroke={b} strokeWidth={3} {...S} />
        <Path d="M13 16h14M22 11l5 5-5 5" stroke={a} strokeWidth={3} {...S} />
      </G>
    ),
  },
  copy: {
    tones: [BLUE[1], "#2a6f8a"],
    draw: ({ a, b }) => (
      <G>
        <Rect x={4} y={4} width={17} height={17} rx={4} fill={b} />
        <Rect x={11} y={11} width={17} height={17} rx={4} fill={a} />
      </G>
    ),
  },
  palette: {
    tones: [PURPLE[0], "#FFD60A", "#30D158", "#0A84FF"],
    draw: ({ a, b, c, ink }) => (
      <G>
        <Path
          d="M16 4C9 4 4 9 4 15.5S9 28 15 28c2 0 3-1 3-2.5S16.5 23 16.5 21.5 18 19 20 19h3c3 0 5-2 5-5 0-6-5.5-10-12-10z"
          fill={a}
        />
        <Circle cx={10} cy={14} r={2.3} fill={b} />
        <Circle cx={14} cy={9} r={2.3} fill={c} />
        <Circle cx={20.5} cy={10} r={2.3} fill={ink} />
      </G>
    ),
  },
  archive: {
    tones: ["#AC8E68", "#d9c3a3", "", "#5c4a33"],
    draw: ({ a, b, ink }) => (
      <G>
        <Rect x={4} y={5} width={24} height={7} rx={2} fill={a} />
        <Path d="M6 13h20v11a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3z" fill={b} />
        <Path d="M13 18h6" stroke={ink} strokeWidth={2.6} {...S} />
      </G>
    ),
  },
  pin: {
    tones: [RED[0], RED[1]],
    draw: ({ a, b, c }) => (
      <G>
        <Path d="M16 20v9" stroke={c} strokeWidth={2.6} {...S} />
        <Path d="M11 4h10l-1 7 4 5v3H8v-3l4-5z" fill={a} />
        <Rect x={12.5} y={6} width={3} height={8} rx={1.5} fill={b} opacity={0.6} />
      </G>
    ),
  },
  /** Map marker: distance, places */
  marker: {
    tones: [...ORANGE, "#2c2c2b"],
    draw: ({ a, b, c }) => (
      <G>
        <Path d="M16 29s-9.5-8.6-9.5-15.5a9.5 9.5 0 0 1 19 0C25.5 20.4 16 29 16 29z" fill={a} />
        <Circle cx={16} cy={13.5} r={4} fill={b} />
        <Circle cx={16} cy={13.5} r={1.8} fill={c} />
      </G>
    ),
  },
  lock: {
    tones: [YELLOW[0], "#8a6d00"],
    draw: ({ a, b, c }) => (
      <G>
        <Path d="M10 14V10a6 6 0 0 1 12 0v4" stroke={c} strokeWidth={3} {...S} />
        <Rect x={6} y={13} width={20} height={15} rx={4} fill={a} />
        <Rect x={14.5} y={18} width={3} height={5} rx={1.5} fill={b} />
      </G>
    ),
  },
  unlock: {
    tones: [YELLOW[0], "#8a6d00"],
    draw: ({ a, b, c }) => (
      <G>
        <Path d="M10 14V10a6 6 0 0 1 11.6-2" stroke={c} strokeWidth={3} {...S} />
        <Rect x={6} y={13} width={20} height={15} rx={4} fill={a} />
        <Rect x={14.5} y={18} width={3} height={5} rx={1.5} fill={b} />
      </G>
    ),
  },
  bell: {
    tones: [...YELLOW],
    draw: ({ a, b }) => (
      <G>
        <Circle cx={16} cy={26} r={3} fill={b} />
        <Path d="M16 4a8 8 0 0 0-8 8v6l-3 4h22l-3-4v-6a8 8 0 0 0-8-8z" fill={a} />
      </G>
    ),
  },
  send: {
    tones: [...BLUE],
    draw: ({ a, b }) => (
      <G>
        <Path
          d="M4 15L28 4 21 28l-5-9z"
          fill={a}
          stroke={a}
          strokeWidth={1.5}
          strokeLinejoin="round"
        />
        <Path d="M16 19L28 4 13 17z" fill={b} />
      </G>
    ),
  },
  commit: {
    tones: [...GREY],
    draw: ({ a, c }) => (
      <G>
        <Path d="M3 16h26" stroke={a} strokeWidth={3} {...S} />
        <Circle cx={16} cy={16} r={6} fill={c} stroke={a} strokeWidth={3} />
      </G>
    ),
  },
  folder: {
    tones: [...BLUE],
    draw: ({ a, b }) => (
      <G>
        <Path d="M4 9a3 3 0 0 1 3-3h6l3 3h9a3 3 0 0 1 3 3v2H4z" fill={b} />
        <Rect x={4} y={12} width={24} height={15} rx={3} fill={a} />
      </G>
    ),
  },
  share: {
    tones: [...BLUE],
    draw: ({ a, b }) => (
      <G>
        <Path
          d="M11 13H9a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V15a2 2 0 0 0-2-2h-2"
          stroke={b}
          strokeWidth={3}
          {...S}
        />
        <Path d="M16 19V4M11 9l5-5 5 5" stroke={a} strokeWidth={3} {...S} />
      </G>
    ),
  },
  refresh: {
    tones: [...GREEN],
    draw: ({ a, b }) => (
      <G>
        <Path d="M25 16a9 9 0 1 1-3-6.7" stroke={a} strokeWidth={3.2} {...S} />
        <Path d="M23 3v7h-7" stroke={b} strokeWidth={3.2} {...S} />
      </G>
    ),
  },
  warning: {
    tones: [YELLOW[0], "", "", "#5c4800"],
    draw: ({ a, ink }) => (
      <G>
        <Path d="M16 5L4 26h24z" fill={a} stroke={a} strokeWidth={3} strokeLinejoin="round" />
        <Path d="M16 12v7" stroke={ink} strokeWidth={3} {...S} />
        <Circle cx={16} cy={23} r={1.8} fill={ink} />
      </G>
    ),
  },
  phone: {
    tones: [...GREY],
    draw: ({ a, b }) => (
      <G>
        <Rect x={8} y={3} width={16} height={26} rx={4} fill={a} />
        <Rect x={10.5} y={6} width={11} height={17} rx={1.5} fill={b} />
      </G>
    ),
  },
  logout: {
    tones: ["#ff6961", "#ffd9d6"],
    draw: ({ a, b }) => (
      <G>
        <Path d="M15 6H8a3 3 0 0 0-3 3v14a3 3 0 0 0 3 3h7" stroke={b} strokeWidth={3} {...S} />
        <Path d="M13 16h14M22 11l5 5-5 5" stroke={a} strokeWidth={3} {...S} />
      </G>
    ),
  },
  wrench: {
    tones: [...GREY],
    draw: ({ a, b }) => (
      <G>
        <Path d="M17 15L6 26" stroke={a} strokeWidth={5} {...S} />
        <Path d="M21 4a7 7 0 1 0 7 7l-4.5 2-4.5-4.5L21 4z" fill={b} />
      </G>
    ),
  },
  medkit: {
    tones: [RED[0], "#ffd9d6"],
    draw: ({ a, b, c }) => (
      <G>
        <Path d="M12 9V6a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v3" stroke={b} strokeWidth={2.6} {...S} />
        <Rect x={4} y={9} width={24} height={19} rx={4} fill={a} />
        <Path d="M16 13v11M10.5 18.5h11" stroke={c} strokeWidth={3.4} {...S} />
      </G>
    ),
  },
  bandage: {
    // A sticking plaster's own tan, not the red of pain warnings
    tones: ["#D9A373", "#F2D6B8"],
    draw: ({ a, b, ink }) => (
      <G transform="rotate(-45 16 16)">
        <Rect x={3} y={10.5} width={26} height={11} rx={5.5} fill={a} />
        <Rect x={11.5} y={10.5} width={9} height={11} fill={b} />
        <G fill={ink}>
          <Circle cx={14} cy={14} r={1} />
          <Circle cx={18} cy={14} r={1} />
          <Circle cx={14} cy={18} r={1} />
          <Circle cx={18} cy={18} r={1} />
        </G>
      </G>
    ),
  },
  massage: {
    // A therapist pressing on the back of someone lying on a table, in the recovery purple
    tones: [PURPLE[0], "#f5c9a8", "#8E8E93", "#E5E5E7"],
    draw: ({ a, b, c, ink }) => (
      <G>
        <Rect x={1.5} y={25} width={29} height={4} rx={2} fill={ink} />
        <Rect x={2} y={20} width={21} height={5.5} rx={2.75} fill={b} />
        <Path d="M10 20.5h7" stroke="#c99a7a" strokeWidth={1.4} strokeLinecap="round" />
        <Circle cx={26.3} cy={21.2} r={3.4} fill={c} />
        <Circle cx={16.3} cy={2.8} r={1.8} fill={c} />
        <Circle cx={13} cy={6.3} r={3.8} fill={b} />
        <Path d="M9.2 6.3a3.8 3.8 0 0 1 7.6 0c-1.5-1.6-4.8-2-7.6 0z" fill={c} />
        <Path d="M6.5 19.5L7.8 13.5Q13 10.8 18.2 13.5L19.5 19.5z" fill={a} />
        <Path d="M8.8 13.8L11.8 20.5M17.2 13.8L14.2 20.5" stroke={b} strokeWidth={2.6} {...S} />
      </G>
    ),
  },
  unwell: {
    // Blanket and tea: someone wrapped up with a mug, for feeling unwell rather than a hurt spot
    tones: ["#64D2FF", "#f5c9a8", "#8E8E93", "#E5E5E7"],
    draw: ({ a, b, c, ink }) => (
      <G>
        <Path d="M4 30L6 17Q13 11 20 17L22 30z" fill={a} />
        <Path d="M7.5 15.5Q13 6 18.5 15.5" fill="none" stroke={a} strokeWidth={3} />
        <Circle cx={13} cy={12} r={4.4} fill={b} />
        <Path d="M8.6 12a4.4 4.4 0 0 1 8.8 0c-1.7-1.9-5.6-2.3-8.8 0z" fill={c} />
        <Path
          d="M9 21l4 3 4-3"
          stroke="#b3e9ff"
          strokeWidth={1.4}
          fill="none"
          strokeLinecap="round"
        />
        <Rect x={20} y={20} width={7.5} height={8} rx={1.8} fill={ink} />
        <Path d="M27.5 22.2h1a1.8 1.8 0 0 1 0 3.6h-1" stroke={ink} strokeWidth={1.6} fill="none" />
        <Path
          d="M22 18q-1-1.5 0-3M25.3 18q-1-1.5 0-3"
          stroke={c}
          strokeWidth={1.4}
          fill="none"
          strokeLinecap="round"
        />
      </G>
    ),
  },
  pain: {
    // A sharp burst in red, apart from the tan plaster of an injury
    tones: [...RED],
    draw: ({ a, b }) => (
      <G>
        <Path
          d="M16.0 2.0L18.9 9.1L25.9 6.1L22.9 13.1L30.0 16.0L22.9 18.9L25.9 25.9L18.9 22.9L16.0 30.0L13.1 22.9L6.1 25.9L9.1 18.9L2.0 16.0L9.1 13.1L6.1 6.1L13.1 9.1z"
          fill={a}
          stroke={a}
          strokeWidth={1.5}
          strokeLinejoin="round"
        />
        <Path
          d="M16.0 8.0L17.7 11.8L21.7 10.3L20.2 14.3L24.0 16.0L20.2 17.7L21.7 21.7L17.7 20.2L16.0 24.0L14.3 20.2L10.3 21.7L11.8 17.7L8.0 16.0L11.8 14.3L10.3 10.3L14.3 11.8z"
          fill={b}
          stroke={b}
          strokeWidth={1}
          strokeLinejoin="round"
        />
      </G>
    ),
  },
  off: {
    // Feels off: a gauge whose needle has drifted low, not a hurt
    tones: [...INDIGO, "", "#ffffff"],
    draw: ({ a, b, ink }) => (
      <G>
        <Path d="M4 22a12 12 0 0 1 24 0" stroke={b} strokeWidth={4} {...S} />
        <Path d="M4 22a12 12 0 0 1 4.2-9.1" stroke={a} strokeWidth={4} {...S} />
        <Path d="M16 22L9.5 14" stroke={ink} strokeWidth={2.6} {...S} />
        <Circle cx={16} cy={22} r={3.2} fill={a} />
      </G>
    ),
  },
  shield: {
    tones: [...BLUE],
    draw: ({ a, b, ink }) => (
      <G>
        <Path d="M16 3l11 4v8c0 7-5 12-11 14C10 27 5 22 5 15V7z" fill={a} />
        <Path d="M16 3v26C10 27 5 22 5 15V7z" fill={b} opacity={0.55} />
        <Path d="M11 16l3.5 3.5L21 13" stroke={ink} strokeWidth={3} {...S} />
      </G>
    ),
  },
  thermometer: {
    tones: [RED[0], "#ffd9d6"],
    draw: ({ a, b }) => (
      <G>
        <Rect x={12.5} y={3} width={7} height={18} rx={3.5} fill={b} />
        <Circle cx={16} cy={23} r={6} fill={a} />
        <Rect x={14.6} y={10} width={2.8} height={12} rx={1.4} fill={a} />
        <Path d="M22.5 7h3M22.5 11h3M22.5 15h3" stroke={b} strokeWidth={2} strokeLinecap="round" />
      </G>
    ),
  },
  moon: {
    tones: [...INDIGO],
    draw: ({ a, b }) => (
      <G>
        <Path d="M18 6.5A11 11 0 1 0 27 22 9 9 0 0 1 18 6.5z" fill={a} />
        <Path d="M22 3.5h5l-5 5.5h5" stroke={b} strokeWidth={2.4} {...S} />
      </G>
    ),
  },
  trophy: {
    tones: [...YELLOW],
    draw: ({ a, b }) => (
      <G>
        <Path
          d="M9.5 7H5.5v2.5a4.5 4.5 0 0 0 4.5 4.5M22.5 7h4v2.5a4.5 4.5 0 0 1-4.5 4.5"
          stroke={b}
          strokeWidth={2.6}
          {...S}
        />
        <Path d="M9 4h14v8a7 7 0 0 1-14 0z" fill={a} />
        <Rect x={14.5} y={18} width={3} height={5} fill={b} />
        <Rect x={9.5} y={22} width={13} height={6} rx={2} fill={a} />
      </G>
    ),
  },
  star: {
    tones: [...YELLOW],
    draw: ({ a, b }) => (
      <G>
        <Path
          d="M16.0 3.5L19.5 12.1L28.8 12.8L21.7 18.9L23.9 27.9L16.0 23.0L8.1 27.9L10.3 18.9L3.2 12.8L12.5 12.1z"
          fill={a}
          stroke={a}
          strokeWidth={2}
          strokeLinejoin="round"
        />
        <Path
          d="M16.0 10.0L17.8 14.5L22.7 14.8L18.9 18.0L20.1 22.7L16.0 20.1L11.9 22.7L13.1 18.0L9.3 14.8L14.2 14.5z"
          fill={b}
        />
      </G>
    ),
  },
  image: {
    tones: [BLUE[0], GREEN[1], YELLOW[0]],
    draw: ({ a, b, c }) => (
      <G>
        <Rect x={4} y={6} width={24} height={20} rx={4} fill={a} />
        <Path d="M4 23l7-8 6 6 4-3 7 6v-2 0a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z" fill={b} />
        <Circle cx={21} cy={12} r={2.5} fill={c} />
      </G>
    ),
  },
  video: {
    tones: [...YELLOW],
    draw: ({ a, b }) => (
      <G>
        <Rect x={3} y={9} width={19} height={15} rx={4} fill={a} />
        <Path
          d="M22 14l7-4v12l-7-4z"
          fill={b}
          stroke={b}
          strokeWidth={1.5}
          strokeLinejoin="round"
        />
      </G>
    ),
  },
  stats: {
    tones: [...GREEN],
    draw: ({ a, b }) => (
      <G>
        <Rect x={5} y={16} width={6} height={12} rx={2} fill={b} />
        <Rect x={13} y={5} width={6} height={23} rx={2} fill={a} />
        <Rect x={21} y={11} width={6} height={17} rx={2} fill={b} />
      </G>
    ),
  },
  /** A house: training at home */
  home: {
    tones: [...GREEN],
    draw: ({ a, b }) => (
      <G>
        <Rect x={7} y={13} width={18} height={15} rx={3} fill={b} />
        <Path d="M4.5 15.5L16 5.5l11.5 10" stroke={a} strokeWidth={4} {...S} />
        <Rect x={13.5} y={19} width={5} height={9} rx={1.5} fill={a} />
      </G>
    ),
  },
  /** Rising bars, the first one lit: new to training */
  levelLow: {
    tones: [...GREEN],
    draw: ({ a }) => <LevelBars lit={1} a={a} />,
  },
  /** Rising bars, two lit: some experience */
  levelMid: {
    tones: [...BLUE],
    draw: ({ a }) => <LevelBars lit={2} a={a} />,
  },
  /** Rising bars, all lit: advanced */
  levelHigh: {
    tones: [...PURPLE],
    draw: ({ a }) => <LevelBars lit={3} a={a} />,
  },
  /** Bathroom scale: bodyweight */
  scale: {
    tones: [GREY[0], GREY[1], "", "#ff6961"],
    draw: ({ a, b, ink }) => (
      <G>
        <Rect x={4} y={4} width={24} height={24} rx={6} fill={a} />
        <Path d="M9 13a7 7 0 0 1 14 0z" fill={b} />
        <Path d="M16 13l2.5-4" stroke={ink} strokeWidth={2} {...S} />
      </G>
    ),
  },
  /** Flexed arm with a clock: time since the last workout (measure step 2) */
  sinceWorkout: {
    tones: [YELLOW[0], YELLOW[1]],
    draw: ({ a, b, ink }) => (
      <G>
        <G transform="translate(-0.5 -1.5) scale(0.84)">
          <Path
            d="M3 21C5 11 16 10 18.5 18l.8-5.4C17 12 16.4 8.6 17.8 6.6 19.5 4 24 3.6 26 6c1.5 2 1.2 4 .6 6l.4 10c0 4.5-2 6-6 6H3z"
            fill={a}
          />
          <Path d="M7.5 17.5C9.5 14 13.5 14 15.5 16.5" stroke={b} strokeWidth={2.4} {...S} />
          <Path d="M20.5 9.6h4" stroke={b} strokeWidth={2} {...S} />
        </G>
        <Circle cx={24.5} cy={24.5} r={5.6} fill={b} />
        <Path d="M24.5 21.5v3l2 1.4" stroke={ink} strokeWidth={1.8} {...S} />
      </G>
    ),
  },
  /** Flexed arm, the 💪 emoji in its yellow: the muscle goal */
  bicep: {
    tones: ["#FFC83D", "#FFE9A3", "#E29B14"],
    draw: ({ a, b, c }) => (
      // Drawn fist-right, then mirrored so the fist is on the left like the emoji
      <G transform="translate(32 0) scale(-1 1)">
        <Path d="M5.5 25H24L22.3 11" stroke={a} strokeWidth={7} {...S} />
        <Ellipse cx={11} cy={20.3} rx={6} ry={5} fill={a} />
        <Path d="M4 26.5c3 1.6 13 1.8 20 0" stroke={c} strokeWidth={2} {...S} />
        <Circle cx={20} cy={7.5} r={4.8} fill={a} />
        <Path d="M16.8 10.3c1.8 1 4.6 1 6.3-.3" stroke={c} strokeWidth={1.8} {...S} />
        <Path d="M7.3 20c1.2-2.5 4.5-3 6.8-1.2" stroke={b} strokeWidth={2.2} {...S} />
        <Path d="M17.6 6.2h3" stroke={b} strokeWidth={1.8} {...S} />
      </G>
    ),
  },
  /** Fully charged battery: the endurance goal */
  "battery-full": {
    tones: [...GREEN],
    draw: ({ a, b, c }) => (
      <G>
        <Rect
          x={3}
          y={9}
          width={23}
          height={14}
          rx={3.5}
          stroke={c}
          strokeWidth={2.6}
          fill="none"
        />
        <Rect x={27} y={13} width={2.5} height={6} rx={1} fill={c} />
        <Rect x={6.5} y={12.5} width={5} height={7} rx={1.5} fill={a} />
        <Rect x={12.5} y={12.5} width={5} height={7} rx={1.5} fill={a} />
        <Rect x={18.5} y={12.5} width={4} height={7} rx={1.5} fill={b} />
      </G>
    ),
  },
  /** Lightning bolt: the short hold goal */
  bolt: {
    tones: [...ORANGE],
    draw: ({ a, b }) => (
      <G>
        <Path
          d="M18 3L7 18h8l-2 11 12-16h-8z"
          fill={a}
          stroke={a}
          strokeWidth={1.5}
          strokeLinejoin="round"
        />
        <Path d="M17 8l-6 8h4" stroke={b} strokeWidth={1.8} {...S} />
      </G>
    ),
  },
  /** A peach, two round halves and a leaf: the glutes goal */
  glute: {
    tones: ["#FF375F", "#ff9bb0"],
    draw: ({ a, b, ink }) => (
      <G>
        <Circle cx={11.5} cy={19} r={8.5} fill={a} />
        <Circle cx={20.5} cy={19} r={8.5} fill={a} />
        <Path d="M16 12.5c-1.3 3.6-1.3 7.6 0 11" stroke={ink} strokeWidth={1.8} {...S} />
        <Path d="M6.8 17.5a5 5 0 0 1 3.7-3.8" stroke={b} strokeWidth={2} {...S} />
        <Path d="M16 11c.3-3.6 2.8-6.3 6.8-7-.5 3.8-3 6.4-6.8 7z" fill={b} />
      </G>
    ),
  },
  /** Hourglass: the long hold goal */
  hourglass: {
    tones: [GREEN[0], GREEN[1]],
    draw: ({ a, b }) => (
      <G>
        <Rect x={7} y={3} width={18} height={3.5} rx={1.5} fill={a} />
        <Rect x={7} y={25.5} width={18} height={3.5} rx={1.5} fill={a} />
        <Path
          d="M9.5 6.5h13c0 5-6.5 7-6.5 9.5s6.5 4.5 6.5 9.5h-13c0-5 6.5-7 6.5-9.5S9.5 11.5 9.5 6.5z"
          fill={b}
        />
        <Path d="M12 25.5c0-2.5 4-4 4-5.5 0 1.5 4 3 4 5.5z" fill={a} />
        <Path d="M13 9.5h6l-3 3z" fill={a} />
      </G>
    ),
  },
  battery: {
    tones: [GREEN[0], GREY[1]],
    draw: ({ a, c }) => (
      <G>
        <Rect
          x={3}
          y={9}
          width={23}
          height={14}
          rx={3.5}
          stroke={c}
          strokeWidth={2.6}
          fill="none"
        />
        <Rect x={27} y={13} width={2.5} height={6} rx={1} fill={c} />
        <Rect x={6.5} y={12.5} width={9} height={7} rx={1.5} fill={a} />
      </G>
    ),
  },
  /** An open hand: held on to something for help */
  hand: {
    tones: [TEAL[0], TEAL[1]],
    draw: ({ a, b }) => (
      <G>
        <Path d="M11 15V8.5M15 14V5.5M19 14V6M23 15V9" stroke={a} strokeWidth={3.6} {...S} />
        <Path d="M9.5 20l-3.5-4.5" stroke={a} strokeWidth={3.6} {...S} />
        <Rect x={9} y={13} width={16} height={15} rx={6} fill={a} />
        <Path d="M13 21.5c1.6 1.2 4.4 1.2 6 0" stroke={b} strokeWidth={1.8} {...S} />
      </G>
    ),
  },
  /** Half an arc lit from one end: a rep that only went part of the way */
  "half-range": {
    tones: [BROWN[0], BROWN[1]],
    draw: ({ a, b }) => (
      <G>
        <Path d="M6 23a10 10 0 0 1 20 0" stroke={b} strokeWidth={3} {...S} />
        <Path d="M6 23a10 10 0 0 1 10-10" stroke={a} strokeWidth={3.4} {...S} />
        <Circle cx={16} cy={13} r={3} fill={a} />
        <Circle cx={6} cy={23} r={2.4} fill={a} />
      </G>
    ),
  },
  /** A weight swinging from a pivot: a rep helped by a swing */
  swing: {
    tones: [PINK[0], PINK[1]],
    draw: ({ a, b }) => (
      <G>
        <Path d="M6.4 17.5A15 15 0 0 0 25.6 17.5" stroke={b} strokeWidth={2.6} {...S} />
        <Path d="M16 6l7.5 13" stroke={a} strokeWidth={3} {...S} />
        <Circle cx={16} cy={6} r={2.8} fill={a} />
        <Circle cx={23.5} cy={19} r={3.8} fill={a} />
      </G>
    ),
  },
  /** Crossed-out circle: turn off */
  ban: {
    tones: ["#ff6961", "#ff8a84"],
    draw: ({ a, b }) => (
      <G>
        <Circle cx={16} cy={16} r={11} stroke={a} strokeWidth={3.2} fill="none" />
        <Path d="M8.5 23.5l15-15" stroke={b} strokeWidth={3.2} {...S} />
      </G>
    ),
  },
  /** A steaming bowl: food logging */
  food: {
    tones: [...ORANGE],
    draw: ({ a, b }) => (
      <G>
        <Path d="M4 15h24a12 12 0 0 1-24 0z" fill={a} />
        <Path
          d="M11 11c0-2 2-2.5 2-4.5M16 11c0-2 2-2.5 2-4.5M21 11c0-2 2-2.5 2-4.5"
          stroke={b}
          strokeWidth={2.4}
          {...S}
        />
      </G>
    ),
  },
  /** A drumstick: protein */
  protein: {
    tones: ["#FF375F", "#ffb0bf"],
    draw: ({ a, b }) => (
      <G>
        <Path d="M13 19l-6 6" stroke={b} strokeWidth={3.4} {...S} />
        <Circle cx={5.5} cy={24.5} r={2.4} fill={b} />
        <Circle cx={7.5} cy={26.5} r={2.4} fill={b} />
        <Circle cx={19} cy={13} r={9} fill={a} />
      </G>
    ),
  },
  /** An ear of wheat: carbs */
  carbs: {
    tones: ["#64D2FF", "#b5e9ff"],
    draw: ({ a, b }) => (
      <G>
        <Path d="M16 29V9" stroke={b} strokeWidth={2.4} {...S} />
        {[8, 14, 20].map(y => (
          <G key={y}>
            <Path d={`M16 ${y + 4}c-4.5 0-7-3-7-6.5 4.5 0 7 3 7 6.5z`} fill={a} />
            <Path d={`M16 ${y + 4}c4.5 0 7-3 7-6.5-4.5 0-7 3-7 6.5z`} fill={a} />
          </G>
        ))}
        <Path d="M16 9c-2-2-2-4 0-6 2 2 2 4 0 6z" fill={a} />
      </G>
    ),
  },
  /** A drop of oil: fat */
  fat: {
    tones: ["#FFD60A", "#fff0a0"],
    draw: ({ a, b }) => (
      <G>
        <Path d="M16 3c5 7 9 11.5 9 16.5a9 9 0 0 1-18 0C7 14.5 11 10 16 3z" fill={a} />
        <Path d="M11.5 20a4.5 4.5 0 0 0 4.5 4.5" stroke={b} strokeWidth={2.4} {...S} />
      </G>
    ),
  },
  /** The sun over the horizon: breakfast */
  sunrise: {
    tones: [ORANGE[0], YELLOW[0]],
    draw: ({ a, b }) => (
      <G>
        <Path d="M8 22a8 8 0 0 1 16 0z" fill={b} />
        <Path d="M3 25h26" stroke={a} strokeWidth={3} {...S} />
        <Path
          d="M16 5v4M6 11l2.8 2.8M26 11l-2.8 2.8M2.5 19h3M26.5 19h3"
          stroke={a}
          strokeWidth={2.6}
          {...S}
        />
      </G>
    ),
  },
  /** The sun: lunch */
  sun: {
    tones: [YELLOW[0], ORANGE[0]],
    draw: ({ a, b }) => (
      <G>
        <Circle cx={16} cy={16} r={6.5} fill={a} />
        <Path
          d="M16 3v4M16 25v4M3 16h4M25 16h4M6.8 6.8l2.8 2.8M22.4 22.4l2.8 2.8M25.2 6.8l-2.8 2.8M9.6 22.4l-2.8 2.8"
          stroke={b}
          strokeWidth={2.6}
          {...S}
        />
      </G>
    ),
  },
  /** A drop of water with a lighter wave inside, so it doesn't read as fat's yellow drop */
  water: {
    tones: [...BLUE],
    draw: ({ a, b }) => (
      <G>
        <Path d="M16 3c5 7 9 11.5 9 16.5a9 9 0 0 1-18 0C7 14.5 11 10 16 3z" fill={a} />
        <Path d="M9.2 19.5c2.3-1.6 4.5-1.6 6.8 0s4.5 1.6 6.8 0a6.8 6.8 0 0 1-13.6 0z" fill={b} />
      </G>
    ),
  },
  /** An apple: a snack */
  apple: {
    tones: [RED[0], GREEN[0]],
    draw: ({ a, b }) => (
      <G>
        <Path
          d="M16 10c-3-2-10-2-10 7 0 6 4 12 7 12 1.5 0 2-1 3-1s1.5 1 3 1c3 0 7-6 7-12 0-9-7-9-10-7z"
          fill={a}
        />
        <Path d="M16 10c0-3 1-5 3-6" stroke={b} strokeWidth={2.4} {...S} />
        <Path d="M17 7c2-3 5-3 7-2-1 3-4 4-7 2z" fill={b} />
      </G>
    ),
  },
  google: {
    tones: ["#4285F4", "#34A853", "#FBBC05", "#EA4335"],
    draw: ({ a, b, c, ink }) => (
      <G transform="translate(4 4) scale(0.5)">
        <Path
          fill={ink}
          d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
        />
        <Path
          fill={a}
          d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
        />
        <Path
          fill={c}
          d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
        />
        <Path
          fill={b}
          d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
        />
      </G>
    ),
  },
} satisfies Record<string, Obj>;

export type IconName = keyof typeof CONTROLS | keyof typeof OBJECTS;

/** Every icon's name */
export const ICON_NAMES = [...Object.keys(CONTROLS), ...Object.keys(OBJECTS)] as IconName[];

export const isControlIcon = (name: IconName): name is keyof typeof CONTROLS => name in CONTROLS;

/** An object icon's main colour ("bolt" is yellow); none for a one-colour control */
export const iconHue = (name: IconName): string | undefined =>
  isControlIcon(name) ? undefined : OBJECTS[name].tones[0];

/** `color` at about half strength, for the second tone of a one-colour object */
const faded = (color: string) => {
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color)?.[1];
  if (hex) {
    const full = hex.length === 3 ? [...hex].map(h => h + h).join("") : hex;
    return `#${full}8c`;
  }
  const rgb = /^rgb\(([^)]+)\)$/i.exec(color)?.[1];
  if (rgb) return `rgba(${rgb}, 0.55)`;
  if (color === "white") return "rgba(255,255,255,0.55)";
  return color;
};

export const Icon = ({
  name,
  size = 20,
  color,
  accessibilityLabel,
}: {
  name: IconName;
  size?: number;
  /** Controls draw in it; objects drop their own colours for it */
  color?: string;
  accessibilityLabel?: string;
}) => {
  const body = isControlIcon(name)
    ? CONTROLS[name](color ?? DEFAULT)
    : (() => {
        const { tones, draw } = OBJECTS[name] as Obj;
        const mono = color != null && name !== "google";
        const t: Tones = mono
          ? { a: color, b: faded(color), c: color, ink: "rgba(0,0,0,0.45)" }
          : {
              a: tones[0],
              b: tones[1],
              c: tones[2] || DEFAULT,
              ink: tones[3] || "rgba(0,0,0,0.45)",
            };
        return draw(t);
      })();
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      accessible={!!accessibilityLabel}
      accessibilityLabel={accessibilityLabel}
    >
      {body}
    </Svg>
  );
};
