import { router } from "expo-router";
import React from "react";
import { Pressable, View } from "react-native";
import type { TravelSuggestion } from "../../../workout/travelSuggestions";
import { textColorOn } from "../../../utils/presets";
import { P } from "../../P";
import { Lip } from "../../ui/Lip";

/**
 * Under a trip day with nothing planned: a nudge toward something short that needs no gear. Presets
 * open their page; library exercises are named only.
 */
export const TravelDayHint = ({ suggestions }: { suggestions: TravelSuggestion[] }) => {
  if (!suggestions.length) return null;
  return (
    <View className="gap-2 px-3 py-2.5 rounded-[14px] bg-[#2c2c2b]">
      <P className="text-[14px] text-[#E5E5E7]" fontFamily="Rubik-Medium">
        Travel day? Try a short bodyweight routine
      </P>
      <View className="flex-row flex-wrap gap-2">
        {suggestions.map(s =>
          s.kind === "preset" ? (
            <Pressable
              key={`p${s.id}`}
              accessibilityRole="button"
              accessibilityLabel={`Open ${s.title}`}
              onPress={() => router.push(`/presets/${s.id}`)}
            >
              {({ pressed }) => (
                <Lip
                  pressed={pressed}
                  lip={3}
                  sink={2}
                  color={s.color}
                  lipColor="rgba(0,0,0,0.35)"
                  radius={10}
                  faceClassName="px-3 py-1.5"
                >
                  <P
                    className="text-[14px]"
                    fontFamily="Rubik-Medium"
                    style={{ color: textColorOn(s.color) }}
                  >
                    {s.title}
                  </P>
                </Lip>
              )}
            </Pressable>
          ) : (
            <View key={`e${s.id}`} className="px-3 py-1.5 rounded-[10px] bg-[#3a3a39]">
              <P className="text-[14px] text-[#E5E5E7]">{s.title}</P>
            </View>
          )
        )}
      </View>
    </View>
  );
};
