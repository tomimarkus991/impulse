import React, { useEffect } from "react";
import { View } from "react-native";
import Animated, {
  Easing,
  runOnJS,
  SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

const COUNT = 16;
const DURATION = 900;
const PALETTE = ["#30D158", "#FFD60A", "#FF375F", "#0A84FF", "#BF5AF2", "#FF9F0A"];

type Piece = { angle: number; distance: number; size: number; spin: number; color: string };

const makePieces = (accent: string): Piece[] =>
  Array.from({ length: COUNT }, (_, i) => ({
    angle: (i / COUNT) * Math.PI * 2 + Math.random() * 0.4,
    distance: 36 + Math.random() * 44,
    size: 5 + Math.random() * 4,
    spin: (Math.random() - 0.5) * 540,
    color: i % 4 === 0 ? accent : PALETTE[i % PALETTE.length],
  }));

const Bit = ({ piece, t }: { piece: Piece; t: SharedValue<number> }) => {
  const style = useAnimatedStyle(() => {
    const p = t.value;
    // Out fast, then a little gravity pulls it down as it fades
    return {
      opacity: 1 - p * p,
      transform: [
        { translateX: Math.cos(piece.angle) * piece.distance * p },
        { translateY: Math.sin(piece.angle) * piece.distance * p + 26 * p * p },
        { rotate: `${piece.spin * p}deg` },
      ],
    };
  });
  return (
    <Animated.View
      style={[
        {
          position: "absolute",
          left: -piece.size / 2,
          top: -piece.size / 2,
          width: piece.size,
          height: piece.size * 0.6,
          borderRadius: 1.5,
          backgroundColor: piece.color,
        },
        style,
      ]}
    />
  );
};

/**
 * A short burst of confetti from its own centre. Render it inside a zero-size, non-clipping
 * view at the burst point. With reduced motion it draws nothing and ends at once.
 */
export const Confetti = ({ accent, onDone }: { accent: string; onDone: () => void }) => {
  const reduceMotion = useReducedMotion();
  const t = useSharedValue(0);
  const [pieces] = React.useState(() => makePieces(accent));

  useEffect(() => {
    if (reduceMotion) {
      onDone();
      return;
    }
    t.value = withTiming(1, { duration: DURATION, easing: Easing.out(Easing.quad) }, finished => {
      if (finished) runOnJS(onDone)();
    });
    // Runs once per burst; the parent remounts it for the next one
  }, []);

  if (reduceMotion) return null;
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0 }}>
      {pieces.map((p, i) => (
        <Bit key={i} piece={p} t={t} />
      ))}
    </View>
  );
};
