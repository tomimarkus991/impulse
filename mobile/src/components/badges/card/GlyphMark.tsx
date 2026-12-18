import React from "react";
import Svg, { Circle, G, Path, Rect } from "react-native-svg";
import type { Glyph } from "../../../achievements/types";
import { GLYPHS } from "./glyphs";

/**
 * A badge's symbol, engraved: an optional halo behind it, the light edge 1.5 down, then the ink.
 * `bold` (thumbs) draws a thicker line so the symbol still reads at 32 px.
 */
export const GlyphMark = ({
  glyph,
  size,
  ink,
  light,
  halo,
  bold,
}: {
  glyph: Glyph;
  size: number;
  ink: string;
  light: string;
  halo?: string;
  bold?: boolean;
}) => {
  const s = GLYPHS[glyph];
  const line = bold ? 4.5 : 3.5;
  const shape = (color: string, dy: number, width: number) => (
    <G
      stroke={color}
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
      y={dy}
    >
      {s.paths.map((d, i) => (
        <Path key={`p${i}`} d={d} />
      ))}
      {s.circles?.map(([cx, cy, r], i) => (
        <Circle key={`c${i}`} cx={cx} cy={cy} r={r} />
      ))}
      {s.rects?.map(([x, y, width, height, rx], i) => (
        <Rect key={`r${i}`} x={x} y={y} width={width} height={height} rx={rx} />
      ))}
    </G>
  );
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      {halo ? shape(halo, 0, 9) : null}
      {shape(light, 1.5, line)}
      {shape(ink, 0, line)}
    </Svg>
  );
};
