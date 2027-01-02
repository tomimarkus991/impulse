import { Icon } from "../ui/Icon";
import React, { useEffect, useState } from "react";
import { Pressable, TextInput, useWindowDimensions, View } from "react-native";
import { scoredMatches } from "../../workout/exerciseSearch";
import { bestLine } from "../../workout/progress/format";
import type { Best } from "../../workout/progress/records";
import type { ProgressExercise } from "../../workout/progress/types";
import { inputTextStyle } from "../calendar/addSheet/ColorSwatches";
import { P } from "../P";
import { Chevron, Label } from "./parts";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
/** Rows drawn on the first frame: more than a screenful below the cards above */
export const FIRST_ROWS = 15;
/** Rows added each frame after, so the tab answers taps between batches */
export const ROWS_PER_FRAME = 20;

/** How many of `total` rows to draw: FIRST_ROWS at first, ROWS_PER_FRAME more each frame */
const useGrowingCount = (total: number) => {
  const [count, setCount] = useState(FIRST_ROWS);
  useEffect(() => {
    if (count >= total) return;
    const id = requestAnimationFrame(() => setCount(c => c + ROWS_PER_FRAME));
    return () => cancelAnimationFrame(id);
  }, [count, total]);
  return count;
};

/** Every exercise with a working set, last trained first, with a search field. */
export const ExerciseList = ({
  best,
  exercises,
  bandNames,
  now,
  onOpen,
  onSearchFocus,
}: {
  best: Map<string, Best>;
  exercises: Map<string, ProgressExercise>;
  bandNames: Map<string, string>;
  now: Date;
  onOpen: (exerciseId: string) => void;
  /** The screen scrolls the list's top up, so the keyboard doesn't cover the field */
  onSearchFocus?: () => void;
}) => {
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const { height } = useWindowDimensions();
  const trained = [...best.entries()].flatMap(([id, b]) => {
    const exercise = exercises.get(id);
    return exercise ? [{ name: exercise.name, exercise, b }] : [];
  });
  // While searching, the closest names first (as in the picker), then last trained
  const rows = scoredMatches(trained, query)
    .sort(
      (x, y) =>
        (query.trim() ? x.score - y.score : 0) ||
        y.item.b.lastTrained.localeCompare(x.item.b.lastTrained)
    )
    .map(s => s.item);
  // A search gets every match at once; the full list grows in over a few frames
  const shown = useGrowingCount(rows.length);
  const visible = query.trim() ? rows : rows.slice(0, shown);

  return (
    // While searching, the list keeps a screen of height, so few results don't pull the field down
    <View style={searching ? { minHeight: height } : undefined}>
      <Label left="Exercises" right="last trained" />
      {/* Same field as the presets search: text centred on Android, a clear button, blue while typing */}
      <View className="justify-center mb-1">
        <TextInput
          accessibilityLabel="Search exercises"
          placeholder="Search exercises"
          placeholderTextColor="#8e8e93"
          cursorColor="#fff"
          value={query}
          onChangeText={setQuery}
          onFocus={() => {
            setSearching(true);
            onSearchFocus?.();
          }}
          onBlur={() => setSearching(false)}
          className="h-12 rounded-[14px] pl-[42px] pr-11 text-base text-white bg-[#2c2c2b]"
          style={[
            inputTextStyle,
            {
              fontFamily: "Rubik-Regular",
              borderWidth: 1,
              borderColor: searching ? "#0A84FF" : "#3a3a39",
            },
          ]}
        />
        <View className="absolute left-3.5" pointerEvents="none">
          <Icon name="search" size={18} color="#8e8e93" />
        </View>
        {query.length > 0 && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clear search"
            onPress={() => setQuery("")}
            hitSlop={8}
            className="absolute right-1.5 w-9 h-9 items-center justify-center"
          >
            <Icon name="clear" size={20} color="#8e8e93" />
          </Pressable>
        )}
      </View>
      {visible.map(({ exercise, b }) => {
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
              <P className="text-[13px] text-[#8e8e93] mt-0.5" numberOfLines={2}>
                {bestLine(b, bandNames, exercise.settings ?? [], now)}
              </P>
            </View>
            {recentPr && (
              // Colour in style: a colour class loses to P's own text colour
              <P className="text-[12px]" style={{ color: "#FFD60A" }} fontFamily="Rubik-SemiBold">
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
