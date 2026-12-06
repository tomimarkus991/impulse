import Ionicons from "@expo/vector-icons/Ionicons";
import React, { useState } from "react";
import { Pressable, TextInput, View } from "react-native";
import { matchesQuery } from "../../workout/exerciseSearch";
import { bestText, headlineBest, when } from "../../workout/progress/format";
import type { Best } from "../../workout/progress/records";
import type { ProgressExercise } from "../../workout/progress/types";
import { P } from "../P";
import { Chevron, Label } from "./parts";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** Every exercise with a working set, last trained first, with a search field. */
export const ExerciseList = ({
  best,
  exercises,
  bandNames,
  now,
  onOpen,
}: {
  best: Map<string, Best>;
  exercises: Map<string, ProgressExercise>;
  bandNames: Map<string, string>;
  now: Date;
  onOpen: (exerciseId: string) => void;
}) => {
  const [query, setQuery] = useState("");
  const rows = [...best.entries()]
    .flatMap(([id, b]) => {
      const exercise = exercises.get(id);
      return exercise && matchesQuery(exercise.name, query) ? [{ exercise, b }] : [];
    })
    .sort((x, y) => y.b.lastTrained.localeCompare(x.b.lastTrained));

  return (
    <View>
      <Label left="Exercises" right="last trained" />
      <View className="justify-center mb-1">
        <TextInput
          accessibilityLabel="Search exercises"
          placeholder="Search exercises"
          placeholderTextColor="#8e8e93"
          cursorColor="#fff"
          value={query}
          onChangeText={setQuery}
          className="h-11 rounded-[10px] pl-10 pr-3 text-[15px] text-white bg-[#2c2c2b]"
          style={{ fontFamily: "Rubik-Regular" }}
        />
        <View className="absolute left-3" pointerEvents="none">
          <Ionicons name="search" size={17} color="#8e8e93" />
        </View>
      </View>
      {rows.map(({ exercise, b }) => {
        const kind = headlineBest(b);
        const last = when(b.lastTrained, now);
        const recentPr = b.lastPrAt != null && now.getTime() - Date.parse(b.lastPrAt) < WEEK_MS;
        return (
          <Pressable
            key={exercise.id}
            accessibilityRole="button"
            onPress={() => onOpen(exercise.id)}
            className="flex-row items-center gap-2 py-3 border-b border-[#3a3a39]"
          >
            <View className="flex-1">
              <P className="text-[16px]" fontFamily="Rubik-Medium" numberOfLines={1}>
                {exercise.name}
              </P>
              <P className="text-[13px] text-[#8e8e93] mt-0.5" numberOfLines={1}>
                {kind ? `Best ${bestText(kind, b, bandNames)} · ${last}` : last}
              </P>
            </View>
            {recentPr && (
              <P className="text-[12px] text-[#FFD60A]" fontFamily="Rubik-SemiBold">
                PR
              </P>
            )}
            <Chevron />
          </Pressable>
        );
      })}
    </View>
  );
};
