import Ionicons from "@expo/vector-icons/Ionicons";
import React, { useState } from "react";
import { Pressable, View } from "react-native";
import type {
  ExerciseKind,
  LoadStyle,
  Section,
  SelectExercise,
  SelectTemplateItem,
} from "../../../db/types";
import { formatTarget } from "../../../workout/formatTarget";
import { SECTION_LABEL } from "../../../workout/labels";
import { P } from "../../P";

/**
 * The day's routine folded into one row; tapping it unfolds the whole list, read-only, so the
 * sheet stays about the day (start or skip) and the list is there when you want it.
 */
export const RoutinePreview = ({
  items,
  exercises,
}: {
  /** Already in layout order (sortLayout) */
  items: SelectTemplateItem[];
  exercises: SelectExercise[];
}) => {
  const [open, setOpen] = useState(false);
  const byId = new Map(exercises.map(e => [e.id, e]));
  const sections = (Object.keys(SECTION_LABEL) as Section[])
    .map(section => ({ section, rows: items.filter(i => i.section === section) }))
    .filter(s => s.rows.length > 0);
  const count = `${items.length} ${items.length === 1 ? "exercise" : "exercises"}`;

  return (
    <View className="rounded-[16px] bg-[#2c2c2b]">
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={open ? `Hide the ${count}` : `Show the ${count}`}
        onPress={() => setOpen(o => !o)}
        className="flex-row items-center px-4 py-3.5"
      >
        <P className="flex-1 text-[15px]">{count}</P>
        <Ionicons name={open ? "chevron-up" : "chevron-down"} size={18} color="#a1a1a6" />
      </Pressable>
      {open && (
        <View className="gap-3 px-4 pt-3 pb-4 border-t border-[#3a3a39]">
          {sections.map(({ section, rows }) => {
            // Name the letters once per section, so "A" reads as a superset
            const groups = [...new Set(rows.map(r => r.supersetGroup).filter(Boolean))];
            return (
              <View key={section} className="gap-2">
                <P className="text-[12px] uppercase tracking-wider text-[#a1a1a6]">
                  {SECTION_LABEL[section]}
                  {groups.length > 0 && (
                    <P className="text-[12px] normal-case tracking-normal text-[#6b6b70]">
                      {"  "}({groups.join(", ")} = superset)
                    </P>
                  )}
                </P>
                {rows.map(item => {
                  const exercise = byId.get(item.exerciseId);
                  return (
                    <View key={item.id} className="flex-row items-center gap-2 py-0.5">
                      {item.supersetGroup && (
                        <View className="items-center justify-center rounded-[5px] px-1.5 bg-[#1c2a3d]">
                          <P className="text-[12px] text-[#64b0ff]" fontFamily="Rubik-SemiBold">
                            {item.supersetGroup}
                          </P>
                        </View>
                      )}
                      <P className="flex-1 text-[15px]" numberOfLines={1}>
                        {exercise?.name ?? "Unknown exercise"}
                      </P>
                      <P className="text-[13px] text-[#a1a1a6]">
                        {formatTarget(
                          (exercise?.kind ?? "reps") as ExerciseKind,
                          item.sets,
                          item.targetMin,
                          item.targetMax,
                          null,
                          {
                            kg: item.loadKg,
                            perSet: item.setLoadsKg,
                            style: (exercise?.loadStyle ?? "bodyweight") as LoadStyle,
                          }
                        )}
                      </P>
                    </View>
                  );
                })}
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
};
