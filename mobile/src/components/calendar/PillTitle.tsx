import React, { useState } from "react";
import { Text, View, type TextStyle } from "react-native";
import { P } from "../P";

const SIZE = 14;
const LINE = 20;
/** A too-wide word shrinks the title down to this scale (7 px) before it breaks */
const MIN_SCALE = 0.5;

/** How a title whose widest word is `widest` px sits in `room` px: its scale and hyphens. */
export const fitTitle = (widest: number, room: number) => {
  if (widest <= room) return { scale: 1, hyphens: false };
  const scale = room / widest;
  if (scale >= MIN_SCALE) return { scale, hyphens: false };
  return { scale: MIN_SCALE, hyphens: true };
};

/**
 * A month pill's title. It wraps between words; a word too wide for the pill shrinks the title
 * until it fits ("handstand" whole, never "ha-nd-stand"), and only one too long even at the
 * smallest size breaks with a hyphen (Android only).
 */
export const PillTitle = ({ text, style }: { text: string; style: TextStyle }) => {
  const [room, setRoom] = useState(0);
  const [widest, setWidest] = useState(0);
  // A little slack: small text renders slightly wider than measured and would drop a letter
  const { scale, hyphens } = fitTitle(widest, room ? room - 3 : Infinity);

  return (
    <View className="flex-1" onLayout={e => setRoom(e.nativeEvent.layout.width)}>
      {/* Every word on its own unwrapped line, to read the widest word's width */}
      <Text
        accessible={false}
        importantForAccessibility="no-hide-descendants"
        pointerEvents="none"
        onTextLayout={e => setWidest(Math.max(0, ...e.nativeEvent.lines.map(l => l.width)))}
        style={{
          position: "absolute",
          opacity: 0,
          width: 2000,
          fontFamily: "Rubik-Medium",
          fontSize: SIZE,
        }}
      >
        {text.split(/\s+/).join("\n")}
      </Text>
      <P
        fontFamily="Rubik-Medium"
        android_hyphenationFrequency={hyphens ? "normal" : "none"}
        style={[style, { fontSize: SIZE * scale, lineHeight: LINE * scale, textAlign: "center" }]}
      >
        {text}
      </P>
    </View>
  );
};
