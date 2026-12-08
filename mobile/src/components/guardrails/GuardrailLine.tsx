import React from "react";
import { Pressable, View } from "react-native";
import { P } from "../P";

/** The green of the progression bump line */
const GREEN = "#30D158";

/**
 * A fix's green line (spec 1.4): at the top of the workout for a workout-wide fix, or under an
 * exercise's header like the bump line, with Undo
 */
export const GuardrailLine = ({
  text,
  onUndo,
  className,
}: {
  text: string;
  /** Leave out to show the line without Undo */
  onUndo?: () => void;
  className?: string;
}) => (
  <View className={`flex-row flex-wrap items-center gap-x-2 ${className ?? ""}`}>
    <P className="text-sm" style={{ color: GREEN }}>
      {text}
    </P>
    {onUndo && (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Undo: ${text}`}
        onPress={onUndo}
        hitSlop={8}
      >
        <P className="text-sm text-primary" fontFamily="Rubik-Medium">
          Undo
        </P>
      </Pressable>
    )}
  </View>
);
