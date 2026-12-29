import React, { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import { decryptFrame } from "../../onboarding/decrypt";
import { P } from "../P";

const TICK_MS = 45;

/**
 * Text that decrypts into place (design-library signature 2): letters land left to right out
 * of random glyphs over `duration`, after `delay`. Every letter is its own slot sized by the
 * real letter, so the line never rewraps while a wide glyph shows. Reduced motion: plain text.
 */
export const Decrypt = ({
  text,
  size,
  lineHeight,
  color = "#FFFFFF",
  fontFamily = "Rubik-Bold",
  delay = 0,
  duration = 1000,
}: {
  text: string;
  size: number;
  lineHeight: number;
  color?: string;
  fontFamily?: React.ComponentProps<typeof P>["fontFamily"];
  delay?: number;
  duration?: number;
}) => {
  const reduceMotion = useReducedMotion();
  const [progress, setProgress] = useState(0);
  // Bumped every tick, so glyphs keep shuffling while progress waits out the delay
  const [, setTick] = useState(0);
  useEffect(() => {
    if (reduceMotion) return;
    const start = Date.now() + delay;
    const id = setInterval(() => {
      const p = (Date.now() - start) / duration;
      setTick(t => t + 1);
      setProgress(Math.max(0, Math.min(1, p)));
      if (p >= 1) clearInterval(id);
    }, TICK_MS);
    return () => clearInterval(id);
  }, [reduceMotion, delay, duration]);

  const slots = decryptFrame(text, reduceMotion ? 1 : progress);
  // Words wrap as wholes; each keeps its trailing space so the gaps match the plain text
  const words: (typeof slots)[] = [[]];
  slots.forEach(s => {
    words[words.length - 1].push(s);
    if (s.char === " ") words.push([]);
  });
  const glyphSize = size * 0.62;
  return (
    <View
      className="flex-row flex-wrap"
      accessible
      accessibilityRole="header"
      accessibilityLabel={text}
    >
      {words.map((word, w) => (
        <View key={w} className="flex-row">
          {word.map((s, i) => (
            <View key={i}>
              <P
                fontFamily={fontFamily}
                style={{ fontSize: size, lineHeight, color: s.glyph ? "transparent" : color }}
              >
                {s.char}
              </P>
              {s.glyph && (
                <View style={StyleSheet.absoluteFill} className="items-center justify-center">
                  <P
                    numberOfLines={1}
                    style={{
                      fontSize: glyphSize,
                      lineHeight: glyphSize * 1.25,
                      color: "#8e8e93",
                      width: glyphSize * 1.3,
                      textAlign: "center",
                    }}
                  >
                    {s.glyph}
                  </P>
                </View>
              )}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
};
