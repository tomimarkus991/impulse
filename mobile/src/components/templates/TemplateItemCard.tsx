import Ionicons from "@expo/vector-icons/Ionicons";
import React, { useState } from "react";
import { Pressable, View } from "react-native";
import type {
  ExerciseKind,
  SelectExercise,
  SelectTemplateItem,
  Section,
} from "../../db/types";
import { formatTarget } from "../../workout/formatTarget";
import { SECTION_LABEL } from "../../workout/labels";
import { joinRest, splitRest } from "../../workout/restInput";
import { P } from "../P";
import { RealButton, cardLift } from "../ui/RealButton";
import { optionsOf } from "../ui/Chips";
import { SelectRipple } from "../ui/SelectRipple";
import { SlidingTabs } from "../ui/SlidingTabs";
import { Field, toNumber } from "../ui/Field";

type Changes = Partial<
  Pick<
    SelectTemplateItem,
    "section" | "sets" | "targetMin" | "targetMax" | "restSec" | "note"
  >
>;

export const TemplateItemCard = ({
  item,
  exercise,
  selected,
  open,
  onToggleOpen,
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
  /** Owned by the page, so the card stays open when a section change remounts it */
  open: boolean;
  onToggleOpen: () => void;
  onToggleSelect: () => void;
  onChange: (changes: Changes) => void;
  onMove: (direction: -1 | 1) => void;
  onRemove: () => void;
  canMoveUp: boolean;
  canMoveDown: boolean;
}) => {
  const [rest, setRest] = useState(() => splitRest(item.restSec));
  const kind = (exercise?.kind ?? "reps") as ExerciseKind;
  const unit =
    kind === "reps" ? "reps" : kind === "time" ? "seconds" : "minutes";

  const commitRest = () => {
    const restSec = joinRest(rest.min, rest.sec);
    setRest(splitRest(restSec));
    if (restSec !== item.restSec) onChange({ restSec });
  };

  return (
    // Lift on an outer view: the card's overflow-hidden would clip the shadow on iOS
    <View className="rounded-[18px] bg-[#2c2c2b]" style={cardLift}>
      {/* Selecting the card for a superset sends a ripple out from it */}
      <SelectRipple selected={selected} color="#0A84FF" radius={18} />
      {/* Selected look via style, not a toggled className, with a constant border width */}
      <View
        className="rounded-[18px] overflow-hidden"
        style={{
          borderWidth: 2,
          borderColor: selected ? "#0A84FF" : "transparent",
          backgroundColor: selected ? "#1c2a3d" : "#2c2c2b",
        }}
      >
        <View className="flex-row items-center gap-2 pl-3 pr-2 min-h-[60px]">
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: selected }}
            accessibilityLabel="Select for superset"
            onPress={onToggleSelect}
            hitSlop={8}
          >
            <Ionicons
              name={selected ? "checkmark-circle" : "ellipse-outline"}
              size={24}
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
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: open }}
            accessibilityLabel={open ? "Done editing" : "Edit exercise"}
            onPress={onToggleOpen}
            className="flex-row items-center flex-1 gap-2 py-2"
          >
            <View className="flex-1">
              <P className="text-[17px]" numberOfLines={1}>
                {exercise?.name ?? "Unknown exercise"}
              </P>
              <P className="text-sm text-[#a1a1a6]">
                {formatTarget(
                  kind,
                  item.sets,
                  item.targetMin,
                  item.targetMax,
                  item.restSec,
                )}
              </P>
            </View>
            <View
              className="flex-row items-center gap-1 px-2.5 h-8 rounded-full"
              style={{ backgroundColor: open ? "#0A84FF" : "#3a3a39" }}
            >
              <Ionicons
                name={open ? "checkmark" : "create-outline"}
                size={15}
                color="#fff"
              />
              <P className="text-[14px] text-white" fontFamily="Rubik-Medium">
                {open ? "Done" : "Edit"}
              </P>
            </View>
          </Pressable>
          <View className="w-px h-8 bg-[#3a3a39]" />
          <View className="items-center rounded-[10px] bg-[#222221] py-0.5">
            <Pressable
              accessibilityLabel="Move up"
              disabled={!canMoveUp}
              onPress={() => onMove(-1)}
              hitSlop={{ left: 6, right: 6 }}
              className="px-1.5"
              style={{ opacity: canMoveUp ? 1 : 0.25 }}
            >
              <Ionicons name="arrow-up" size={16} color="#a1a1a6" />
            </Pressable>
            <Pressable
              accessibilityLabel="Move down"
              disabled={!canMoveDown}
              onPress={() => onMove(1)}
              hitSlop={{ left: 6, right: 6 }}
              className="px-1.5"
              style={{ opacity: canMoveDown ? 1 : 0.25 }}
            >
              <Ionicons name="arrow-down" size={16} color="#a1a1a6" />
            </Pressable>
          </View>
        </View>
        {open && (
          <View className="gap-3 px-4 pb-4">
            <SlidingTabs
              tone="primary"
              options={optionsOf(SECTION_LABEL)}
              value={item.section as Section}
              onChange={(section) => onChange({ section })}
            />
            <View className="flex-row gap-2">
              <View className="flex-1">
                <Field
                  label="Sets"
                  keyboardType="number-pad"
                  defaultValue={String(item.sets)}
                  onEndEditing={(e) =>
                    onChange({ sets: toNumber(e.nativeEvent.text) ?? item.sets })
                  }
                />
              </View>
              <View className="flex-1">
                <Field
                  label={`Min ${unit}`}
                  keyboardType="number-pad"
                  defaultValue={item.targetMin?.toString() ?? ""}
                  onEndEditing={(e) =>
                    onChange({ targetMin: toNumber(e.nativeEvent.text) })
                  }
                />
              </View>
              <View className="flex-1">
                <Field
                  label={`Max ${unit}`}
                  keyboardType="number-pad"
                  defaultValue={item.targetMax?.toString() ?? ""}
                  onEndEditing={(e) =>
                    onChange({ targetMax: toNumber(e.nativeEvent.text) })
                  }
                />
              </View>
            </View>
            <View className="gap-1.5">
              <P className="text-[13px] text-[#a1a1a6]">
                {item.supersetGroup
                  ? "Rest after the group's last exercise"
                  : "Rest between sets"}
              </P>
              <View className="flex-row gap-2">
                <View className="flex-1">
                  <Field
                    label="Min"
                    keyboardType="number-pad"
                    value={rest.min}
                    onChangeText={(min) => setRest((r) => ({ ...r, min }))}
                    onEndEditing={commitRest}
                  />
                </View>
                <View className="flex-1">
                  <Field
                    label="Sec"
                    keyboardType="number-pad"
                    maxLength={2}
                    placeholder="0–59"
                    value={rest.sec}
                    onChangeText={(sec) => setRest((r) => ({ ...r, sec }))}
                    onEndEditing={commitRest}
                  />
                </View>
              </View>
            </View>
            <Field
              label="Note"
              placeholder="e.g. rings 7, 55 cm from wall"
              defaultValue={item.note ?? ""}
              onEndEditing={(e) =>
                onChange({ note: e.nativeEvent.text.trim() || null })
              }
            />
            <RealButton
              variant="danger"
              size="pillSm"
              icon="trash-outline"
              title="Remove from template"
              className="self-start"
              onPress={onRemove}
            />
          </View>
        )}
      </View>
    </View>
  );
};
