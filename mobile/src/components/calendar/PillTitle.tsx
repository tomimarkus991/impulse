import React from "react";
import { View, type TextStyle } from "react-native";
import { P } from "../P";

const SIZE = 14;
const LINE = 20;
/** A too-wide word shrinks the title down to this scale (7 px) */
const MIN_SCALE = 0.5;

/**
 * A month pill's title, one word a line: "main stretch" is "main" over "stretch". A short word
 * or mark ("✈", "5") stays with the word after it. With every line set, a word too wide for the
 * pill would wrap onto an extra line, so the text shrinks instead (see PillTitle).
 */
export const pillLines = (title: string) => {
  const words = title.trim().split(/\s+/).filter(Boolean);
  const rows: string[] = [];
  for (let i = 0; i < words.length; i++) {
    const short = words[i].length <= 2 && i + 1 < words.length;
    rows.push(short ? `${words[i]} ${words[++i]}` : words[i]);
  }
  return { text: rows.join("\n"), lines: Math.max(1, rows.length) };
};

/**
 * A month pill's title. It wraps only between words and never breaks one ("Ronimine" whole,
 * never "Ronimi / ne"): each word gets its own line and the line count is fixed, so a word too
 * wide for the narrow cell shrinks the whole title until it fits. A word too long even at half
 * size ends in "…" rather than breaking.
 */
export const PillTitle = ({ text, style }: { text: string; style: TextStyle }) => {
  const { text: shown, lines } = pillLines(text);
  return (
    <View className="flex-1">
      <P
        fontFamily="Rubik-Medium"
        numberOfLines={lines}
        adjustsFontSizeToFit
        minimumFontScale={MIN_SCALE}
        android_hyphenationFrequency="none"
        style={[style, { fontSize: SIZE, lineHeight: LINE, textAlign: "center" }]}
      >
        {shown}
      </P>
    </View>
  );
};
