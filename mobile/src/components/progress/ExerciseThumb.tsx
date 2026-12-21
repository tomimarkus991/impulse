import React, { useMemo } from "react";
import { Image, StyleSheet, View } from "react-native";
import { exerciseImageUri } from "../../db/exerciseImages";
import { useLibraryPhotos } from "../../db/libraryPhotos";
import type { Pattern, SelectExercise } from "../../db/types";
import { PATTERN_COLOR } from "../../workout/labels";
import { P } from "../P";

/**
 * A small square of the exercise: the user's photo, else the library's first photo, else its
 * pattern colour with its first letter. Unlike Picture it has no credit: too small to read, and the
 * exercise's own page shows it.
 */
export const ExerciseThumb = ({
  exercise,
  size = 28,
}: {
  exercise: Pick<SelectExercise, "id" | "name" | "pattern" | "image">;
  size?: number;
}) => {
  const own = useMemo(() => exerciseImageUri(exercise), [exercise.image]);
  const photos = useLibraryPhotos(exercise.id);
  const uri = own ?? photos?.uris[0] ?? null;
  const color = PATTERN_COLOR[exercise.pattern as Pattern] ?? "#3a3a39";
  const letter = Math.round(size * 0.5);
  return (
    <View
      className="items-center justify-center overflow-hidden rounded-md"
      style={{ width: size, height: size, backgroundColor: `${color}99` }}
    >
      {uri ? (
        <Image
          source={{ uri }}
          resizeMode="cover"
          style={StyleSheet.absoluteFill}
          accessibilityIgnoresInvertColors
        />
      ) : (
        // No font padding, so the letter stays centred in a tile this small
        <P
          fontFamily="Rubik-Bold"
          importantForAccessibility="no"
          style={{
            color: "#fff",
            opacity: 0.6,
            fontSize: letter,
            lineHeight: letter,
            includeFontPadding: false,
            textAlign: "center",
          }}
        >
          {exercise.name.charAt(0).toUpperCase() || "?"}
        </P>
      )}
    </View>
  );
};
