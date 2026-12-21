import { format } from "date-fns";
import React from "react";
import { Pressable, View } from "react-native";
import type { Pattern } from "../../db/types";
import { PATTERN_LABEL } from "../../workout/labels";
import type { ProgressExercise } from "../../workout/progress/types";
import {
  actionText,
  streakText,
  whyText,
  type Suggestion,
} from "../../workout/progress/weekSuggestions";
import { P } from "../P";
import { Icon } from "../ui/Icon";
import { RealButton } from "../ui/RealButton";
import { ExerciseThumb } from "./ExerciseThumb";

const num = (n: number) => (Number.isInteger(n) ? `${n}` : n.toFixed(1));

/** One short pattern of last week: why it's short, and an Add of a named exercise to a routine. */
export const SuggestionCard = ({
  card,
  exercise,
  added,
  onAdd,
  onChange,
}: {
  card: Suggestion;
  exercise: ProgressExercise | undefined;
  added: boolean;
  onAdd: () => void;
  onChange: () => void;
}) => {
  const streak = streakText(card);
  const name = PATTERN_LABEL[card.pattern as Pattern] ?? card.pattern;
  return (
    <View className="rounded-xl bg-[#232322] p-2.5">
      <View className="flex-row justify-between">
        <P className="text-[14px] text-[#f2f2f7]" fontFamily="Rubik-Medium">
          {name} · {num(card.sets)} {card.sets === 1 ? "set" : "sets"}
        </P>
        <P className="text-[14px] text-[#FF9F0A]" fontFamily="Rubik-Medium">
          −{card.gap}
        </P>
      </View>
      <P className="text-[12px] text-[#a1a1a6] mt-0.5">{whyText(card)}</P>
      {streak && <P className="text-[12px] text-[#a1a1a6]">{streak}</P>}
      {card.exercise && card.routine && (
        <View className="flex-row items-center gap-2 mt-2 rounded-lg bg-[#2f2f2e] p-2">
          {exercise && (
            <ExerciseThumb
              exercise={{
                id: exercise.id,
                name: exercise.name,
                pattern: exercise.pattern,
                image: exercise.image ?? null,
              }}
            />
          )}
          <View className="flex-1">
            <P className="text-[13px] text-[#f2f2f7]" fontFamily="Rubik-Medium">
              {actionText(card)}
            </P>
            <View className="flex-row items-center">
              {card.exercise.lastDone && (
                <P className="text-[12px] text-[#8e8e93]">
                  you did it {format(new Date(card.exercise.lastDone), "d MMM")} ·{" "}
                </P>
              )}
              <Pressable
                onPress={onChange}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={`Change routine for ${name}`}
              >
                <P className="text-[12px] text-[#64D2FF]">change</P>
              </Pressable>
            </View>
          </View>
          {added ? (
            <View className="flex-row items-center gap-1">
              <Icon name="check" size={14} color="#30D158" />
              <P className="text-[13px] text-[#30D158]">Added</P>
            </View>
          ) : (
            <RealButton
              title="Add"
              size="pillSm"
              onPress={onAdd}
              accessibilityLabel={actionText(card)}
            />
          )}
        </View>
      )}
    </View>
  );
};
