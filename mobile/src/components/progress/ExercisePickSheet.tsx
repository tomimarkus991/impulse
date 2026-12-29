import { format } from "date-fns";
import React from "react";
import { Pressable, View } from "react-native";
import type { ProgressExercise } from "../../workout/progress/types";
import type { ExerciseOption } from "../../workout/progress/weekSuggestions";
import { P } from "../P";
import { Icon } from "../ui/Icon";
import { Sheet } from "../ui/Sheet";
import { ExerciseThumb } from "./ExerciseThumb";

/** What the row says under the name: why it sits low, else when it was done, else its level */
const detail = (o: ExerciseOption, routine: string | undefined) =>
  [
    o.sets > 0 && routine ? `${o.sets} ${o.sets === 1 ? "set" : "sets"} in ${routine}` : null,
    o.hips ? "mostly hip flexors" : null,
    o.lastDone ? `did it ${format(new Date(o.lastDone), "d MMM")}` : o.level,
  ]
    .filter(Boolean)
    .join(" · ");

/** A week suggestion's exercises to choose from, in the order the card picks them. */
export const ExercisePickSheet = ({
  visible,
  title,
  options,
  current,
  routine,
  exercises,
  onPick,
  onClose,
}: {
  visible: boolean;
  title: string;
  options: ExerciseOption[];
  /** The card's exercise, ticked */
  current: string | undefined;
  /** The card's routine title, for "3 sets in Legs" */
  routine: string | undefined;
  exercises: Map<string, ProgressExercise>;
  onPick: (exerciseId: string) => void;
  onClose: () => void;
}) => (
  <Sheet visible={visible} onClose={onClose}>
    <P className="text-xl" fontFamily="Rubik-SemiBold">
      {title}
    </P>
    <View className="rounded-[18px] bg-[#2c2c2b] overflow-hidden">
      {options.map((o, i) => {
        const e = exercises.get(o.id);
        const sub = detail(o, routine);
        return (
          <Pressable
            key={o.id}
            accessibilityRole="button"
            accessibilityLabel={o.name}
            accessibilityState={{ selected: o.id === current }}
            onPress={() => onPick(o.id)}
            className="flex-row items-center gap-3 px-4 min-h-[56px] py-2 active:opacity-70"
            style={i > 0 ? { borderTopWidth: 1, borderTopColor: "#3a3a39" } : undefined}
          >
            {e && (
              <ExerciseThumb
                exercise={{ id: e.id, name: e.name, pattern: e.pattern, image: e.image ?? null }}
              />
            )}
            <View className="flex-1">
              <P className="text-[16px]" numberOfLines={1}>
                {o.name}
              </P>
              {!!sub && (
                <P className="text-[12px] text-[#8e8e93]" numberOfLines={1}>
                  {sub}
                </P>
              )}
            </View>
            {o.id === current && <Icon name="check" size={16} color="#30D158" />}
          </Pressable>
        );
      })}
    </View>
  </Sheet>
);
