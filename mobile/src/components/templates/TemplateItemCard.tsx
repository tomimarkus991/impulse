import Ionicons from "@expo/vector-icons/Ionicons";
import React, { useState } from "react";
import { Keyboard, Pressable, View } from "react-native";
import type {
  ExerciseKind,
  LoadStyle,
  SelectExercise,
  SelectTemplateItem,
  Section,
} from "../../db/types";
import { formatTarget } from "../../workout/formatTarget";
import { SECTION_LABEL } from "../../workout/labels";
import { joinRest, splitRest, tidyRest } from "../../workout/restInput";
import { parseSetLoads, resizeLoads, setLoadsChanges } from "../../workout/setLoads";
import { P } from "../P";
import { RealButton, cardLift } from "../ui/RealButton";
import { optionsOf } from "../ui/Chips";
import { SelectRing } from "../ui/SelectRing";
import { SlidingTabs } from "../ui/SlidingTabs";
import { Field, toNumber } from "../ui/Field";

type Changes = Partial<
  Pick<
    SelectTemplateItem,
    "section" | "sets" | "targetMin" | "targetMax" | "restSec" | "note" | "loadKg" | "setLoadsKg"
  >
>;

const LinkButton = ({ label, onPress }: { label: string; onPress: () => void }) => (
  <Pressable accessibilityRole="button" onPress={onPress} hitSlop={8} className="self-start">
    <P className="text-[13px] text-primary" fontFamily="Rubik-Medium">
      {label}
    </P>
  </Pressable>
);

/** One kg for every set, or (after "Different kg per set") one field per set. */
const KgFields = ({
  item,
  bodyweight,
  onChange,
}: {
  item: SelectTemplateItem;
  bodyweight: boolean;
  onChange: (changes: Changes) => void;
}) => {
  const saved = parseSetLoads(item.setLoadsKg);
  const [split, setSplit] = useState(saved != null);
  const label = bodyweight ? "Added kg" : "Kg";

  if (!split) {
    return (
      <View className="gap-1.5">
        <Field
          label={label}
          keyboardType="decimal-pad"
          placeholder="optional"
          defaultValue={item.loadKg?.toString() ?? ""}
          onEndEditing={e => onChange({ loadKg: toNumber(e.nativeEvent.text) })}
        />
        {item.sets > 1 && (
          <LinkButton label="Different kg per set" onPress={() => setSplit(true)} />
        )}
      </View>
    );
  }

  const loads = resizeLoads(saved ?? [item.loadKg], item.sets);
  return (
    <View className="gap-1.5">
      <P className="text-[13px] text-[#a1a1a6]">
        {label} per set<P className="text-[13px] text-[#6b6b70]"> · optional</P>
      </P>
      <View className="flex-row flex-wrap gap-2">
        {loads.map((kg, i) => (
          <View key={`${i}-${item.sets}`} style={{ width: "31%" }}>
            <Field
              label={`Set ${i + 1}`}
              keyboardType="decimal-pad"
              defaultValue={kg?.toString() ?? ""}
              onEndEditing={e => {
                const next = [...loads];
                next[i] = toNumber(e.nativeEvent.text) || null;
                onChange(setLoadsChanges(next));
              }}
            />
          </View>
        ))}
      </View>
      <LinkButton
        label={`Same kg for all sets${loads[0] ? ` (${loads[0]})` : ""}`}
        onPress={() => {
          onChange({ loadKg: loads[0], setLoadsKg: null });
          setSplit(false);
        }}
      />
    </View>
  );
};

export const TemplateItemCard = ({
  item,
  exercise,
  selected,
  supersetMode,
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
  /** Picking exercises for a superset: the card shows a select circle and a tap selects it */
  supersetMode: boolean;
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
    kind === "reps" ? "reps" : kind === "time" ? "seconds" : kind === "distance" ? "km" : "minutes";
  // A distance target is typed in km and kept in metres
  const distance = kind === "distance";
  const shownTarget = (n: number | null) =>
    n == null ? "" : distance ? `${Math.round(n / 10) / 100}` : `${n}`;
  const savedTarget = (text: string) => {
    const n = toNumber(text);
    return n == null ? null : distance ? Math.round(n * 1000) : n;
  };
  const loadStyle = (exercise?.loadStyle ?? "bodyweight") as LoadStyle;
  const warmup = item.section === "warmup";

  const commitRest = () => {
    const restSec = joinRest(rest.min, rest.sec);
    // Tidy without filling the other field, so typing minutes then tapping seconds finds it empty
    setRest(r => tidyRest(r.min, r.sec));
    if (restSec !== item.restSec) onChange({ restSec });
  };

  return (
    // Lift on an outer view: the card's overflow-hidden would clip the shadow on iOS
    <View className="rounded-[18px] bg-[#2c2c2b]" style={cardLift}>
      {/* Selecting the card for a superset sends a select ring out from it */}
      <SelectRing selected={selected} color="#0A84FF" radius={18} />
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
          {/* Only while picking a superset, so it can't be mistaken for a "done" checkbox */}
          {supersetMode && (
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
          )}
          {item.supersetGroup && (
            <View className="items-center justify-center rounded-md size-6 bg-[#3a3a39]">
              <P className="text-[13px]" fontFamily="Rubik-SemiBold">
                {item.supersetGroup}
              </P>
            </View>
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityState={supersetMode ? { checked: selected } : { expanded: open }}
            accessibilityLabel={
              supersetMode ? "Select for superset" : open ? "Done editing" : "Edit exercise"
            }
            onPress={supersetMode ? onToggleSelect : onToggleOpen}
            className="flex-row items-center flex-1 gap-2 py-2"
          >
            <View className="flex-1">
              <P className="text-[17px]" numberOfLines={1}>
                {exercise?.name ?? "Unknown exercise"}
              </P>
              <P className="text-sm text-[#a1a1a6]" numberOfLines={1}>
                {open
                  ? "Editing · saved as you type"
                  : formatTarget(kind, item.sets, item.targetMin, item.targetMax, item.restSec, {
                      kg: item.loadKg,
                      style: loadStyle,
                      perSet: item.setLoadsKg,
                    })}
              </P>
            </View>
            {!supersetMode &&
              (open ? (
                <Ionicons name="chevron-up" size={20} color="#a1a1a6" />
              ) : (
                <View className="flex-row items-center gap-1 px-2.5 h-8 rounded-[10px] bg-[#3a3a39]">
                  <Ionicons name="create-outline" size={15} color="#fff" />
                  <P className="text-[14px] text-white" fontFamily="Rubik-Medium">
                    Edit
                  </P>
                </View>
              ))}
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
              // Warm-ups have no rest, so a move to Warm-up drops it
              onChange={section =>
                onChange(section === "warmup" ? { section, restSec: null } : { section })
              }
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
                  keyboardType={distance ? "decimal-pad" : "number-pad"}
                  placeholder="optional"
                  defaultValue={shownTarget(item.targetMin)}
                  onEndEditing={e => onChange({ targetMin: savedTarget(e.nativeEvent.text) })}
                />
              </View>
              <View className="flex-1">
                <Field
                  label={`Max ${unit}`}
                  keyboardType={distance ? "decimal-pad" : "number-pad"}
                  placeholder="optional"
                  defaultValue={shownTarget(item.targetMax)}
                  onEndEditing={e => onChange({ targetMax: savedTarget(e.nativeEvent.text) })}
                />
              </View>
            </View>
            {!distance && (
              <KgFields item={item} bodyweight={loadStyle === "bodyweight"} onChange={onChange} />
            )}
            {/* Warm-ups have no rest timer */}
            {!warmup && (
              <View className="gap-1.5">
                <P className="text-[13px] text-[#a1a1a6]">
                  {item.supersetGroup
                    ? "Rest after the group's last exercise"
                    : "Rest between sets"}
                  <P className="text-[13px] text-[#6b6b70]"> · optional</P>
                </P>
                <View className="flex-row gap-2">
                  <View className="flex-1">
                    <Field
                      label="Min"
                      keyboardType="number-pad"
                      value={rest.min}
                      onChangeText={min => setRest(r => ({ ...r, min }))}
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
                      onChangeText={sec => setRest(r => ({ ...r, sec }))}
                      onEndEditing={commitRest}
                    />
                  </View>
                </View>
              </View>
            )}
            <Field
              label="Note"
              placeholder="e.g. rings 7, 55 cm from wall"
              defaultValue={item.note ?? ""}
              onEndEditing={e => onChange({ note: e.nativeEvent.text.trim() || null })}
            />
            {/* Done sits under the fields just filled; edits are saved as you leave each field */}
            <View className="flex-row items-center justify-between">
              <RealButton
                variant="danger"
                size="pillSm"
                icon="trash-outline"
                title="Remove"
                onPress={onRemove}
              />
              <RealButton
                size="pillSm"
                icon="checkmark"
                title="Done"
                onPress={() => {
                  // Leaving the focused field saves it before the card closes
                  Keyboard.dismiss();
                  requestAnimationFrame(onToggleOpen);
                }}
              />
            </View>
          </View>
        )}
      </View>
    </View>
  );
};
