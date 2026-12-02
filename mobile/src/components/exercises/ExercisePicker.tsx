import Ionicons from "@expo/vector-icons/Ionicons";
import React, { useState } from "react";
import { Pressable, ScrollView, TextInput, View } from "react-native";
import { PATTERNS, type Pattern, type SelectExercise } from "../../db/types";
import { groupByPattern, searchExercises } from "../../workout/exerciseSearch";
import { PATTERN_LABEL } from "../../workout/labels";
import { inputTextStyle } from "../calendar/addSheet/ColorSwatches";
import { P } from "../P";
import { ChoiceChips } from "../ui/Chips";
import { SheetScrollView } from "../ui/Sheet";

export const ExercisePicker = ({
  exercises,
  onPick,
  onCreate,
  includeArchived = false,
}: {
  exercises: SelectExercise[];
  onPick: (exercise: SelectExercise) => void;
  /** Offered when the search has no exact match; receives the typed name. */
  onCreate: (name: string) => void;
  includeArchived?: boolean;
}) => {
  const [query, setQuery] = useState("");
  const [pattern, setPattern] = useState<Pattern | null>(null);
  const matches = searchExercises(exercises, query, pattern, { includeArchived });
  const trimmed = query.trim();
  // Only names the user can see count, so an archived exercise's name doesn't hide Create
  const exact = matches.some(e => e.name.toLowerCase() === trimmed.toLowerCase());

  return (
    <View className="flex-1 gap-3">
      <TextInput
        accessibilityLabel="Search exercises"
        placeholder="Search exercises"
        placeholderTextColor="#8e8e93"
        cursorColor="#fff"
        value={query}
        onChangeText={setQuery}
        className="h-12 rounded-[14px] px-4 text-base text-white bg-[#2c2c2b]"
        style={[inputTextStyle, { fontFamily: "Rubik-Regular" }]}
      />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} className="grow-0">
        <ChoiceChips
          options={[
            { value: "all", label: "All" },
            ...PATTERNS.map(p => ({ value: p, label: PATTERN_LABEL[p] })),
          ]}
          value={pattern ?? "all"}
          wrap={false}
          onChange={v => setPattern(v === "all" ? null : (v as Pattern))}
        />
      </ScrollView>
      <SheetScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled">
        {trimmed && !exact && (
          <Pressable
            onPress={() => onCreate(trimmed)}
            className="flex-row items-center gap-3 h-[52px]"
          >
            <Ionicons name="add-circle-outline" size={22} color="#0A84FF" />
            <P className="text-[17px] text-primary">Create "{trimmed}"</P>
          </Pressable>
        )}
        {groupByPattern(matches).map(g => (
          <View key={g.pattern}>
            <P className="pt-4 pb-1.5 text-[13px] uppercase tracking-wider text-[#a1a1a6]">
              {PATTERN_LABEL[g.pattern]}
            </P>
            {g.items.map(e => (
              <Pressable
                key={e.id}
                onPress={() => onPick(e)}
                className="flex-row items-center h-[48px] border-b border-[#2f2f2e]"
              >
                <P
                  className="flex-1 text-[17px]"
                  style={{ opacity: e.archived ? 0.45 : 1 }}
                  numberOfLines={1}
                >
                  {e.name}
                  {e.archived ? " (archived)" : ""}
                </P>
              </Pressable>
            ))}
          </View>
        ))}
      </SheetScrollView>
    </View>
  );
};
