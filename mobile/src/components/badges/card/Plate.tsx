import React from "react";
import { View } from "react-native";
import { LEVEL_NAME, levelRank, type Level } from "../../../achievements/levels";
import type { Material } from "../../../achievements/material";
import { P } from "../../P";
import { Icon } from "../../ui/Icon";

/** The level plate: the level word (when `word`), 5 pips with the level's filled, a ★ when Shiny. */
export const Plate = ({
  level,
  material,
  word,
  shiny,
}: {
  level: Level;
  material: Material;
  word?: boolean;
  shiny?: boolean;
}) => {
  const pips = levelRank(level) + 1;
  const { ink } = material;
  return (
    <View
      className="flex-row items-center rounded-xl px-3 py-1.5"
      style={{ backgroundColor: material.plate, borderWidth: 1, borderColor: `${ink}40` }}
    >
      {word && (
        <P
          className="text-[12px] uppercase mr-2"
          fontFamily="Rubik-Bold"
          style={{ color: ink, letterSpacing: 1.4 }}
        >
          {LEVEL_NAME[level].toUpperCase()}
        </P>
      )}
      <View className="flex-row" style={{ gap: 3 }}>
        {[1, 2, 3, 4, 5].map(i => (
          <View
            key={i}
            className="w-[7px] h-[7px] rounded-[2px]"
            style={{
              backgroundColor: i <= pips ? ink : "transparent",
              borderWidth: 1,
              borderColor: ink,
              opacity: i <= pips ? 1 : 0.5,
            }}
          />
        ))}
      </View>
      {shiny && (
        <View className="ml-2">
          <Icon name="star" size={12} />
        </View>
      )}
    </View>
  );
};
