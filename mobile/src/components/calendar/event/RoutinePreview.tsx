import { Icon } from "../../ui/Icon";
import React, { useState } from "react";
import { Pressable, View } from "react-native";
import type {
  LoadStyle,
  Section,
  SelectExercise,
  SelectTemplateItem,
} from "../../../db/types";
import { formatTarget } from "../../../workout/formatTarget";
import { SECTION_LABEL } from "../../../workout/labels";
import { rowKind } from "../../../workout/timedRows";
import { P } from "../../P";
import { SECTION_COLOR } from "../../workout/SectionTimesCard";

/**
 * The day's routine, read-only. Before a start it is laid out open, to skim before Start;
 * otherwise it folds into one row that unfolds on a tap.
 */
export const RoutinePreview = ({
  items,
  exercises,
  folded = true,
}: {
  /** Already in layout order (sortLayout) */
  items: SelectTemplateItem[];
  exercises: SelectExercise[];
  /** false: always open, without the fold row */
  folded?: boolean;
}) => {
  const [unfolded, setUnfolded] = useState(false);
  const open = !folded || unfolded;
  const byId = new Map(exercises.map(e => [e.id, e]));
  const sections = (Object.keys(SECTION_LABEL) as Section[])
    .map(section => ({ section, rows: items.filter(i => i.section === section) }))
    .filter(s => s.rows.length > 0);
  const count = `${items.length} ${items.length === 1 ? "exercise" : "exercises"}`;

  return (
    <View className="rounded-[16px] bg-[#2c2c2b]">
      {folded && (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          accessibilityLabel={open ? `Hide the ${count}` : `Show the ${count}`}
          onPress={() => setUnfolded(o => !o)}
          className="flex-row items-center px-4 py-3.5"
        >
          <P className="flex-1 text-[15px]">{count}</P>
          <Icon name={open ? "chevron-up" : "chevron-down"} size={18} color="#a1a1a6" />
        </Pressable>
      )}
      {open && (
        <View className={`gap-3 px-4 pb-4 ${folded ? "pt-3 border-t border-[#3a3a39]" : "pt-3.5"}`}>
          {sections.map(({ section, rows }) => {
            // Name the letters once per section, so "A" reads as a superset
            const groups = [...new Set(rows.map(r => r.supersetGroup).filter(Boolean))];
            return (
              <View key={section} className="gap-2">
                {/* Section colour: a dot, the label and a hairline to the edge */}
                <View className="flex-row items-center gap-2">
                  <View
                    className="w-[6px] h-[6px] rounded-full"
                    style={{ backgroundColor: SECTION_COLOR[section] }}
                  />
                  <P
                    className="text-[12px] uppercase tracking-wider"
                    fontFamily="Rubik-SemiBold"
                    style={{ color: SECTION_COLOR[section] }}
                  >
                    {SECTION_LABEL[section]}
                  </P>
                  {groups.length > 0 && (
                    <P className="text-[12px] text-[#6b6b70]">
                      ({groups.join(", ")} = superset)
                    </P>
                  )}
                  <View
                    className="flex-1 h-px opacity-30"
                    style={{ backgroundColor: SECTION_COLOR[section] }}
                  />
                </View>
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
                          rowKind(exercise?.kind ?? "reps", item.timed),
                          item.sets,
                          item.targetMin,
                          item.targetMax,
                          null,
                          {
                            kg: item.loadKg,
                            perSet: item.setLoadsKg,
                            style: (exercise?.loadStyle ?? "bodyweight") as LoadStyle,
                          },
                          item.timed && !!exercise?.perSide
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
