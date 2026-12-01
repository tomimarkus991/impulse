import Ionicons from "@expo/vector-icons/Ionicons";
import clsx from "clsx";
import React, { useState } from "react";
import { Pressable, View } from "react-native";
import type { ExerciseKind, SelectExercise, SelectTemplateItem, Section } from "../../db/types";
import { formatTarget } from "../../workout/formatTarget";
import { SECTION_LABEL } from "../../workout/labels";
import { P } from "../P";
import { ChoiceChips, optionsOf } from "../ui/Chips";
import { Field, toNumber } from "../ui/Field";

type Changes = Partial<
  Pick<SelectTemplateItem, "section" | "sets" | "targetMin" | "targetMax" | "restSec" | "note">
>;

export const TemplateItemCard = ({
  item,
  exercise,
  selected,
  onToggleSelect,
  onChange,
  onMove,
  onRemove,
  canMoveUp,
  canMoveDown,
}: {
  item: SelectTemplateItem;
  exercise: SelectExercise | undefined;
  selected: boolean;
  onToggleSelect: () => void;
  onChange: (changes: Changes) => void;
  onMove: (direction: -1 | 1) => void;
  onRemove: () => void;
  canMoveUp: boolean;
  canMoveDown: boolean;
}) => {
  const [open, setOpen] = useState(false);
  const kind = (exercise?.kind ?? "reps") as ExerciseKind;
  const unit = kind === "reps" ? "reps" : kind === "time" ? "seconds" : "minutes";

  return (
    <View
      className={clsx(
        "rounded-[18px] bg-[#2c2c2b] overflow-hidden",
        selected && "border-2 border-primary"
      )}
    >
      <View className="flex-row items-center gap-2 px-3 min-h-[60px]">
        <Pressable accessibilityLabel="Select for superset" onPress={onToggleSelect} hitSlop={6}>
          <Ionicons
            name={selected ? "checkbox" : "square-outline"}
            size={22}
            color={selected ? "#0A84FF" : "#8e8e93"}
          />
        </Pressable>
        {item.supersetGroup && (
          <View className="items-center justify-center rounded-md size-6 bg-[#3a3a39]">
            <P className="text-[13px]" fontFamily="Rubik-SemiBold">
              {item.supersetGroup}
            </P>
          </View>
        )}
        <Pressable onPress={() => setOpen(o => !o)} className="flex-1 py-2">
          <P className="text-[17px]" numberOfLines={1}>
            {exercise?.name ?? "Unknown exercise"}
          </P>
          <P className="text-sm text-[#a1a1a6]">
            {formatTarget(kind, item.sets, item.targetMin, item.targetMax, item.restSec)}
          </P>
        </Pressable>
        <Pressable
          accessibilityLabel="Move up"
          disabled={!canMoveUp}
          onPress={() => onMove(-1)}
          style={{ opacity: canMoveUp ? 1 : 0.3 }}
        >
          <Ionicons name="chevron-up" size={20} color="#E5E5E7" />
        </Pressable>
        <Pressable
          accessibilityLabel="Move down"
          disabled={!canMoveDown}
          onPress={() => onMove(1)}
          style={{ opacity: canMoveDown ? 1 : 0.3 }}
        >
          <Ionicons name="chevron-down" size={20} color="#E5E5E7" />
        </Pressable>
      </View>
      {open && (
        <View className="gap-3 px-4 pb-4">
          <ChoiceChips
            options={optionsOf(SECTION_LABEL)}
            value={item.section as Section}
            onChange={section => onChange({ section })}
          />
          <View className="flex-row gap-2">
            <View className="flex-1">
              <Field
                label="Sets"
                keyboardType="number-pad"
                defaultValue={String(item.sets)}
                onEndEditing={e => onChange({ sets: toNumber(e.nativeEvent.text) ?? item.sets })}
              />
            </View>
            <View className="flex-1">
              <Field
                label={`Min ${unit}`}
                keyboardType="number-pad"
                defaultValue={item.targetMin?.toString() ?? ""}
                onEndEditing={e => onChange({ targetMin: toNumber(e.nativeEvent.text) })}
              />
            </View>
            <View className="flex-1">
              <Field
                label={`Max ${unit}`}
                keyboardType="number-pad"
                defaultValue={item.targetMax?.toString() ?? ""}
                onEndEditing={e => onChange({ targetMax: toNumber(e.nativeEvent.text) })}
              />
            </View>
          </View>
          <Field
            label={
              item.supersetGroup ? "Rest (s, after the group's last exercise)" : "Rest (seconds)"
            }
            keyboardType="number-pad"
            defaultValue={item.restSec?.toString() ?? ""}
            onEndEditing={e => onChange({ restSec: toNumber(e.nativeEvent.text) })}
          />
          <Field
            label="Note"
            placeholder="e.g. rings 7, 55 cm from wall"
            defaultValue={item.note ?? ""}
            onEndEditing={e => onChange({ note: e.nativeEvent.text.trim() || null })}
          />
          <Pressable
            onPress={onRemove}
            className="flex-row items-center self-start gap-1.5 px-3.5 h-10 rounded-full bg-[#3a2321]"
          >
            <Ionicons name="trash-outline" size={16} color="#ff6961" />
            <P className="text-[15px] text-[#ff6961]">Remove from template</P>
          </Pressable>
        </View>
      )}
    </View>
  );
};
