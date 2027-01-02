import React from "react";
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import type { FoodChat } from "../../food/prompt";

/**
 * A simple stand-in mark for each chat: a rounded square in the brand's colour with a white
 * glyph. Not the official logos.
 */
export const ChatMark = ({ source, size = 36 }: { source: FoodChat["source"]; size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 32 32">
    {source === "gemini" && (
      <Defs>
        <LinearGradient id="gemini" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#4285F4" />
          <Stop offset="1" stopColor="#9B72CB" />
        </LinearGradient>
      </Defs>
    )}
    <Rect
      width={32}
      height={32}
      rx={9}
      fill={source === "chatgpt" ? "#10a37f" : source === "gemini" ? "url(#gemini)" : "#D97757"}
    />
    {source === "chatgpt" && (
      // A hexagon knot
      <Path
        d="M16 7l7.8 4.5v9L16 25l-7.8-4.5v-9zM16 12l3.5 2v4L16 20l-3.5-2v-4z"
        stroke="#fff"
        strokeWidth={2.2}
        strokeLinejoin="round"
        fill="none"
      />
    )}
    {source === "gemini" && (
      // A four-point sparkle
      <Path
        d="M16 6c1 5.5 4.5 9 10 10-5.5 1-9 4.5-10 10-1-5.5-4.5-9-10-10 5.5-1 9-4.5 10-10z"
        fill="#fff"
      />
    )}
    {source === "claude" && (
      // A starburst
      <Path
        d="M16 6v20M6 16h20M9 9l14 14M23 9L9 23"
        stroke="#fff"
        strokeWidth={2.8}
        strokeLinecap="round"
      />
    )}
  </Svg>
);
