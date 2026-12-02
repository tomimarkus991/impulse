import Ionicons from "@expo/vector-icons/Ionicons";
import React, { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { PATTERNS, type ExerciseKind, type Pattern, type SelectExercise } from "../../db/types";
import { groupByPattern, searchExercises } from "../../workout/exerciseSearch";
import { KIND_SHORT, PATTERN_COLOR, PATTERN_LABEL } from "../../workout/labels";
import { P } from "../P";
import { ChoiceChips } from "../ui/Chips";
import { Field } from "../ui/Field";
import { cardLift, RealButton } from "../ui/RealButton";
import { SheetScrollView } from "../ui/Sheet";
import { MetaBadge, PatternTag } from "./PatternTag";

const ExerciseRow = ({ exercise, onPress }: { exercise: SelectExercise; onPress: () => void }) => {
  const pattern = exercise.pattern as Pattern;
  const meta = [
    KIND_SHORT[exercise.kind as ExerciseKind] ?? exercise.kind,
    exercise.loadStyle === "external" ? "Weighted" : "Bodyweight",
    ...(exercise.perSide ? ["Per side"] : []),
    ...(exercise.archived ? ["Archived"] : []),
  ];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${exercise.name}, ${PATTERN_LABEL[pattern]}, ${meta.join(", ")}`}
      onPress={onPress}
      className="flex-row overflow-hidden rounded-2xl bg-[#262625]"
      style={({ pressed }) => ({
        ...cardLift,
        transform: [{ translateY: pressed ? 2 : 0 }],
        opacity: exercise.archived ? 0.5 : 1,
      })}
    >
      {/* Pattern colour runs down the left edge, so the list reads by colour at a glance */}
      <View className="w-1.5" style={{ backgroundColor: PATTERN_COLOR[pattern] }} />
      <View className="flex-1 gap-2 py-3 pl-3.5 pr-3">
        <View className="flex-row items-center gap-2">
          <P className="flex-1 text-[17px]" fontFamily="Rubik-Medium" numberOfLines={1}>
            {exercise.name}
          </P>
          <Ionicons name="chevron-forward" size={18} color="#636366" />
        </View>
        <View className="flex-row flex-wrap gap-1.5">
          <PatternTag pattern={pattern} />
          {meta.map(m => (
            <MetaBadge key={m} label={m} />
          ))}
        </View>
      </View>
    </Pressable>
  );
};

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
  const matches = searchExercises(exercises, query, pattern, {
    includeArchived,
  });
  const trimmed = query.trim();
  // Only names the user can see count, so an archived exercise's name doesn't hide Create
  const exact = matches.some(e => e.name.toLowerCase() === trimmed.toLowerCase());
  const groups = groupByPattern(matches);

  return (
    <View className="flex-1 gap-3">
      <Field
        accessibilityLabel="Search exercises"
        placeholder="Search exercises"
        value={query}
        onChangeText={setQuery}
        returnKeyType="search"
      />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        className="grow-0 -mx-1"
        // Room for the chips' lip and glow, which a ScrollView would clip
        contentContainerStyle={{
          paddingHorizontal: 4,
          paddingTop: 2,
          paddingBottom: 8,
        }}
      >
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
      <SheetScrollView
        style={{ flex: 1 }}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingHorizontal: 2,
          paddingBottom: 24,
          gap: 10,
        }}
      >
        {trimmed && !exact && (
          <RealButton
            variant="outline"
            icon="add"
            title={`Create "${trimmed}"`}
            onPress={() => onCreate(trimmed)}
          />
        )}
        {groups.length === 0 && !trimmed && (
          <P className="py-8 text-center text-[#8e8e93]">No exercises here yet</P>
        )}
        {groups.map(g => (
          <View key={g.pattern} className="gap-2.5">
            <View accessibilityRole="header" className="flex-row items-center gap-2 pt-3 pb-0.5">
              <View
                className="rounded-full size-2.5"
                style={{ backgroundColor: PATTERN_COLOR[g.pattern] }}
              />
              <P
                className="text-[13px] uppercase tracking-wider"
                fontFamily="Rubik-SemiBold"
                style={{ color: PATTERN_COLOR[g.pattern] }}
              >
                {PATTERN_LABEL[g.pattern]}
              </P>
              <P className="text-[13px] text-[#636366]">{g.items.length}</P>
            </View>
            {g.items.map(e => (
              <ExerciseRow key={e.id} exercise={e} onPress={() => onPick(e)} />
            ))}
          </View>
        ))}
      </SheetScrollView>
    </View>
  );
};
