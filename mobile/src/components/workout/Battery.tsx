import React from "react";
import { View } from "react-native";

import { ReadinessLevel, readinessLevel } from "../../workout/readiness";
import { P } from "../P";

/** A small sideways battery: an outlined body, a nub on the right and a fill in the level's colour. */
export const Battery = ({ level, width = 28 }: { level: ReadinessLevel; width?: number }) => {
  const height = Math.round(width * 0.5);
  const border = width >= 24 ? 2 : 1.5;
  const gap = border; // Room between the outline and the fill
  const nubWidth = Math.max(2, Math.round(width * 0.08));
  const bodyWidth = width - nubWidth - 1;
  const innerWidth = bodyWidth - 2 * (border + gap);
  return (
    <View className="flex-row items-center" style={{ width, height }}>
      <View
        style={{
          width: bodyWidth,
          height,
          borderWidth: border,
          borderColor: level.color,
          borderRadius: height * 0.28,
          padding: gap,
        }}
      >
        <View
          style={{
            width: Math.max(2, innerWidth * level.fill),
            flex: 1,
            backgroundColor: level.color,
            borderRadius: Math.max(1, height * 0.12),
          }}
        />
      </View>
      <View
        style={{
          marginLeft: 1,
          width: nubWidth,
          height: height * 0.4,
          backgroundColor: level.color,
          borderTopRightRadius: nubWidth,
          borderBottomRightRadius: nubWidth,
        }}
      />
    </View>
  );
};

/** The picked readiness as a small battery with its word, e.g. in a subtitle; nothing if unset. */
export const ReadinessBadge = ({
  value,
  textClassName,
  fontFamily,
}: {
  value: number | null;
  textClassName?: string;
  fontFamily?: React.ComponentProps<typeof P>["fontFamily"];
}) => {
  const level = readinessLevel(value);
  if (!level) return null;
  return (
    <View
      className="flex-row items-center gap-1.5"
      accessible
      accessibilityLabel={`Readiness: ${level.label}`}
    >
      <Battery level={level} width={20} />
      <P className={textClassName} fontFamily={fontFamily}>
        {level.label}
      </P>
    </View>
  );
};
