import Ionicons from "@expo/vector-icons/Ionicons";
import React, { useRef, useState } from "react";
import { Keyboard, Pressable, View } from "react-native";
import type {
  ExerciseKind,
  LoadStyle,
  SelectEquipment,
  SelectExercise,
  SelectTemplateItem,
  Section,
} from "../../db/types";
import { formatTarget, MAX_TARGET } from "../../workout/formatTarget";
import { SECTION_LABEL } from "../../workout/labels";
import { KG_STEP } from "../../workout/plates";
import { loadsFor, parseSetLoads, setLoadsChanges } from "../../workout/setLoads";
import { bandsFor, parseSetBands, setBandsText } from "../../workout/setBands";
import type { Load } from "../../workout/setBlocks";
import { BandChips } from "../workout/LoadPanel";
import { KgPicker, KgStepChips } from "./KgPicker";
import { P } from "../P";
import { RealButton, cardLift } from "../ui/RealButton";
import { optionsOf } from "../ui/Chips";
import { SelectRing } from "../ui/SelectRing";
import { SlidingTabs } from "../ui/SlidingTabs";
import { Field, toNumber } from "../ui/Field";
import { RestPicker } from "../ui/RestPicker";

type Changes = Partial<
  Pick<
    SelectTemplateItem,
    | "section"
    | "sets"
    | "targetMin"
    | "targetMax"
    | "restSec"
    | "note"
    | "loadKg"
    | "setLoadsKg"
    | "bands"
  >
>;

type LoadMode = "all" | "each";

const LABEL = "text-[13px] uppercase tracking-wider text-[#a1a1a6]";

const LOAD_MODES = optionsOf<LoadMode>({ all: "All sets", each: "Each set" });

const asLoad = (ids: string[]): Load => ({
  loadKg: null,
  bands: ids.map(equipmentId => ({ equipmentId, wraps: 1 as const })),
});

/**
 * The routine's load: one kg and bands for every set, or ("Each set") a kg and bands per set, like a
 * ladder. These are the sets' starting load; the workout can still change any set.
 */
const LoadFields = ({
  item,
  loadStyle,
  bands,
  onAddBands,
  onChange,
}: {
  item: SelectTemplateItem;
  loadStyle: LoadStyle;
  bands: SelectEquipment[];
  onAddBands: () => void;
  onChange: (changes: Changes) => void;
}) => {
  const loads = loadsFor(item.loadKg, item.setLoadsKg, item.sets);
  const bandLists = bandsFor(item.bands, item.sets) ?? loads.map(() => []);
  const differs =
    parseSetLoads(item.setLoadsKg) != null || (parseSetBands(item.bands)?.length ?? 0) > 1;
  const [mode, setMode] = useState<LoadMode>(differs ? "each" : "all");
  // One step for every set's − / +
  const [step, setStep] = useState<number>(KG_STEP);
  const label = loadStyle === "bodyweight" ? "Added kg" : "Kg";
  const each = mode === "each" && item.sets > 1;

  const saveBands = (i: number, load: Load) => {
    const next = [...bandLists];
    next[i] = load.bands.map(b => b.equipmentId);
    onChange({ bands: setBandsText(each ? next : [next[0]]) });
  };

  return (
    <View className="gap-2">
      {item.sets > 1 && (
        <SlidingTabs
          options={LOAD_MODES}
          value={each ? "each" : "all"}
          fontSize={14}
          onChange={next => {
            // Back to one load: every set takes set 1's
            if (next === "all")
              onChange({
                loadKg: loads[0],
                setLoadsKg: null,
                bands: setBandsText([bandLists[0] ?? []]),
              });
            setMode(next);
          }}
        />
      )}
      {each ? (
        <>
          <P className="text-[13px] text-[#a1a1a6]">
            {label} and bands per set<P className="text-[13px] text-[#6b6b70]"> · optional</P>
          </P>
          <KgStepChips value={step} onChange={setStep} />
          {loads.map((kg, i) => (
            <View
              key={`${i}-${item.sets}`}
              className="gap-2 pt-3"
              style={i > 0 ? { borderTopWidth: 1, borderTopColor: "#3a3a39" } : undefined}
            >
              <P className={LABEL}>Set {i + 1}</P>
              <KgPicker
                compact
                step={step}
                value={kg}
                style={loadStyle}
                onChange={next => {
                  const all = [...loads];
                  all[i] = next;
                  onChange(setLoadsChanges(all));
                }}
              />
              <BandChips
                bands={bands}
                value={asLoad(bandLists[i] ?? [])}
                onChange={load => saveBands(i, load)}
                onAddBands={onAddBands}
              />
            </View>
          ))}
        </>
      ) : (
        <>
          <P className={LABEL}>{label}</P>
          <KgPicker
            value={item.loadKg}
            style={loadStyle}
            onChange={loadKg => onChange({ loadKg })}
          />
          <BandChips
            bands={bands}
            value={asLoad(bandLists[0] ?? [])}
            onChange={load => saveBands(0, load)}
            onAddBands={onAddBands}
          />
        </>
      )}
    </View>
  );
};

/**
 * The top of the target range for reps and holds: the MAX chip (or typing 999) makes it "as many
 * as you can". It stays a number field; tapping it while it reads MAX clears it for a number.
 */
const MaxTargetField = ({
  label,
  value,
  onSave,
}: {
  label: string;
  value: number | null;
  onSave: (n: number | null) => void;
}) => {
  const isMax = value === MAX_TARGET;
  const [text, setText] = useState(value == null || isMax ? "" : String(value));
  const [focused, setFocused] = useState(false);
  const showMax = isMax && !focused;
  // The chip tapped mid-typing: the field's end-of-editing that follows must not undo it
  const chipTapped = useRef(false);
  return (
    <Field
      label={label}
      keyboardType="number-pad"
      value={showMax ? "MAX" : text}
      onChangeText={setText}
      onFocus={() => {
        setFocused(true);
        if (isMax) setText("");
      }}
      onBlur={() => setFocused(false)}
      onEndEditing={e => {
        if (chipTapped.current) {
          chipTapped.current = false;
          return;
        }
        const typed = e.nativeEvent.text;
        // Leaving MAX untouched keeps it
        if (isMax && typed.trim() === "") return;
        onSave(toNumber(typed));
      }}
      style={showMax ? { color: "#0A84FF", fontFamily: "Rubik-Bold" } : undefined}
      right={
        <Pressable
          accessibilityRole="switch"
          accessibilityState={{ checked: isMax }}
          accessibilityLabel="As many as you can"
          hitSlop={6}
          onPress={() => {
            if (focused) chipTapped.current = true;
            Keyboard.dismiss();
            if (isMax) {
              setText("");
              onSave(null);
            } else onSave(MAX_TARGET);
          }}
          className={`rounded-full px-1.5 py-1 ${isMax ? "bg-[#0A84FF]" : "bg-[#3a3a39]"}`}
        >
          <P
            className={`text-[10px] ${isMax ? "text-white" : "text-[#a1a1a6]"}`}
            fontFamily="Rubik-Bold"
          >
            MAX
          </P>
        </Pressable>
      }
    />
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
  bands,
  bandNames,
  onAddBands,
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
  /** The user's bands to pick from (archived ones left out) */
  bands: SelectEquipment[];
  /** Every band's name, archived too, for the summary */
  bandNames: Map<string, string>;
  onAddBands: () => void;
}) => {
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
              <P className="text-sm text-[#a1a1a6]" numberOfLines={2}>
                {open
                  ? "Editing · saved as you type"
                  : formatTarget(kind, item.sets, item.targetMin, item.targetMax, item.restSec, {
                      kg: item.loadKg,
                      style: loadStyle,
                      perSet: item.setLoadsKg,
                      bands: item.bands,
                      bandNames,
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
                {kind === "reps" || kind === "time" ? (
                  <MaxTargetField
                    label={`Max ${unit}`}
                    value={item.targetMax}
                    onSave={targetMax => onChange({ targetMax })}
                  />
                ) : (
                  <Field
                    label={`Max ${unit}`}
                    keyboardType={distance ? "decimal-pad" : "number-pad"}
                    placeholder="optional"
                    defaultValue={shownTarget(item.targetMax)}
                    onEndEditing={e => onChange({ targetMax: savedTarget(e.nativeEvent.text) })}
                  />
                )}
              </View>
            </View>
            {!distance && (
              <LoadFields
                item={item}
                loadStyle={loadStyle}
                bands={bands}
                onAddBands={onAddBands}
                onChange={onChange}
              />
            )}
            {/* Warm-ups have no rest timer */}
            {!warmup && (
              <View className="items-center gap-1 pt-4">
                <P className="text-[17px] text-center" fontFamily="Rubik-SemiBold">
                  {item.supersetGroup
                    ? "Rest after the group's last exercise"
                    : "Rest between sets"}
                </P>
                <P className="text-[13px] text-[#6b6b70] text-center">0:00 for none</P>
                <RestPicker
                  value={item.restSec}
                  onChange={restSec => restSec !== item.restSec && onChange({ restSec })}
                />
              </View>
            )}
            <Field
              label="Note"
              placeholder="e.g. elbows tucked, 55 cm from wall"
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
