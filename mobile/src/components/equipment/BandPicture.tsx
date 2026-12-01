import React from "react";
import { View } from "react-native";
import type { BandImage } from "../../workout/labels";

const THICKNESS: Record<BandImage, number> = {
  "band-thin": 3,
  "band-medium": 6,
  "band-thick": 9,
  "band-extra-thick": 13,
};

/** A band drawn as a loop in its colour; thicker loop = stronger band. */
export const BandPicture = ({
  image,
  color,
  size = 40,
}: {
  image: string;
  color: string;
  size?: number;
}) => (
  <View
    accessibilityElementsHidden
    style={{
      width: size,
      height: size * 0.62,
      borderRadius: size,
      borderWidth: (THICKNESS[image as BandImage] ?? 6) * (size / 40),
      borderColor: color,
    }}
  />
);
