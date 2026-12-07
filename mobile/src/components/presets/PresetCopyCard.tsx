import React, { useState } from "react";
import { Pressable, View } from "react-native";
import type { SelectPreset } from "../../db/types";
import { textColorOn } from "../../utils/presets";
import { P } from "../P";
import { cardLift } from "../ui/RealButton";
import { Lip } from "../ui/Lip";
import { HeroBackdrop } from "./PresetHero";

/** A preset as the week view draws it (its colour, shading, bubbles and lip), to pick as a target. */
export const PresetCopyCard = ({
  preset,
  total,
  onPress,
}: {
  preset: SelectPreset;
  /** Exercises in it now */
  total: number;
  onPress: () => void;
}) => {
  const [pressed, setPressed] = useState(false);
  const text = textColorOn(preset.color);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Copy to ${preset.title}`}
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
    >
      <Lip
        pressed={pressed}
        lip={4}
        sink={2}
        color={preset.color}
        lipColor="rgba(0,0,0,0.35)"
        radius={16}
        style={cardLift}
        faceClassName="overflow-hidden"
      >
        <HeroBackdrop seed={preset.id} bubbles={5} />
        <View className="px-4 py-3">
          <P
            className="text-[17px]"
            fontFamily="Rubik-SemiBold"
            numberOfLines={1}
            style={{ color: text }}
          >
            {preset.title}
          </P>
          <P
            className="text-sm mt-0.5"
            fontFamily="Rubik-Medium"
            style={{ color: text, opacity: 0.8 }}
          >
            {total ? `${total} ${total === 1 ? "exercise" : "exercises"}` : "No exercises yet"}
          </P>
        </View>
      </Lip>
    </Pressable>
  );
};
