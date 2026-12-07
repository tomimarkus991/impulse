import React, { useMemo } from "react";
import { Image, StyleSheet, View } from "react-native";
import Animated, {
  makeMutable,
  useAnimatedStyle,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { exerciseImageUri } from "../../db/exerciseImages";
import { useLibraryPhotos } from "../../db/libraryPhotos";
import type { Pattern, SelectExercise } from "../../db/types";
import { PATTERN_COLOR } from "../../workout/labels";
import { P } from "../P";

const HOLD = 2000;
const FADE = 250;

/**
 * 0 on the start photo, 1 on the end photo. One clock for every picture, so all cards on screen
 * change together instead of flickering out of step; started by the first picture that needs it.
 */
const endShown = makeMutable(0);
let clockStarted = false;
const startClock = () => {
  if (clockStarted) return;
  clockStarted = true;
  endShown.value = withRepeat(
    withSequence(
      withDelay(HOLD, withTiming(1, { duration: FADE })),
      withDelay(HOLD, withTiming(0, { duration: FADE }))
    ),
    -1
  );
};

const fill = StyleSheet.absoluteFill;

/** The start photo with the end photo fading in over it and back, 2 s each */
const Movement = ({ start, end }: { start: string; end: string }) => {
  startClock();
  const endStyle = useAnimatedStyle(() => ({ opacity: endShown.value }));
  return (
    <>
      <Image
        source={{ uri: start }}
        resizeMode="cover"
        style={fill}
        accessibilityIgnoresInvertColors
      />
      <Animated.Image
        source={{ uri: end }}
        resizeMode="cover"
        style={[fill, endStyle]}
        accessibilityIgnoresInvertColors
      />
    </>
  );
};

/**
 * The exercise's photo: the user's own if set, else the library's start and end photos taking
 * turns, else its pattern colour with its first letter.
 */
export const Picture = ({
  exercise,
  height,
}: {
  exercise: Pick<SelectExercise, "id" | "name" | "pattern" | "image">;
  height: number;
}) => {
  // A file check on disk: only when the photo name changes, not on every draw
  const uri = useMemo(() => exerciseImageUri(exercise), [exercise.image]);
  const photos = useLibraryPhotos(exercise.id);
  // No pattern yet while a new exercise is being filled in
  const color = PATTERN_COLOR[exercise.pattern as Pattern] ?? "#3a3a39";
  return (
    <View style={{ height, backgroundColor: `${color}99` }} className="items-center justify-center">
      {uri ? (
        <Image source={{ uri }} resizeMode="cover" style={fill} accessibilityIgnoresInvertColors />
      ) : photos ? (
        <Movement start={photos[0]} end={photos[1]} />
      ) : (
        <P
          className="text-[44px] opacity-40"
          fontFamily="Rubik-Bold"
          style={{ color: "#fff" }}
          importantForAccessibility="no"
        >
          {exercise.name.charAt(0).toUpperCase() || "?"}
        </P>
      )}
    </View>
  );
};
