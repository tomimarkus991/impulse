import React from "react";
import { Pressable, View } from "react-native";
import { RPE_VALUES, rpeInfo } from "../../workout/rpe";
import { P } from "../P";

/**
 * "How hard was it?": ten tappable numbers 1–10 tinted green to red, with the picked one ringed.
 * Once one is picked, a card in its colour gives the number, a word and a plain sentence.
 */
export const RpePicker = ({
  value,
  onChange,
}: {
  value: number | null;
  onChange: (n: number) => void;
}) => {
  const picked = value != null ? rpeInfo(value) : null;
  return (
    <View className="gap-3">
      <View className="flex-row gap-1">
        {RPE_VALUES.map(n => {
          const info = rpeInfo(n);
          const selected = n === value;
          return (
            <Pressable
              key={n}
              onPress={() => onChange(n)}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={`${n}, ${info.word}`}
              className="flex-1 h-11 items-center justify-center rounded-[10px]"
              style={{
                backgroundColor: info.color + (selected ? "" : "33"),
                ...(selected ? { borderWidth: 2, borderColor: "#fff" } : null),
              }}
            >
              <P
                className="text-[16px]"
                fontFamily="Rubik-Bold"
                style={{ color: selected ? "#111" : "#c7c7cc" }}
              >
                {n}
              </P>
            </Pressable>
          );
        })}
      </View>
      <View className="flex-row justify-between">
        <P className="text-[12px] text-[#8e8e93]">Easy</P>
        <P className="text-[12px] text-[#8e8e93]">Moderate</P>
        <P className="text-[12px] text-[#8e8e93]">Max effort</P>
      </View>
      {picked && (
        <View
          className="flex-row items-center gap-4 rounded-[16px] px-4 py-3"
          style={{
            backgroundColor: picked.color + "22",
            borderWidth: 1,
            borderColor: picked.color + "66",
          }}
        >
          <P
            className="text-[44px] leading-[48px]"
            fontFamily="Rubik-ExtraBold"
            style={{ color: picked.color }}
          >
            {value}
          </P>
          <View className="flex-1">
            <P className="text-[22px] text-white" fontFamily="Rubik-Bold">
              {picked.word}
            </P>
            <P className="text-[15px] text-[#c7c7cc]">{picked.sentence}</P>
          </View>
        </View>
      )}
    </View>
  );
};
