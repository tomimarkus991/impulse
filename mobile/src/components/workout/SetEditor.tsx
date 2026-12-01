import Ionicons from "@expo/vector-icons/Ionicons";
import React, { useState } from "react";
import { Pressable, Switch, TextInput, View } from "react-native";
import type { BandUse, ExerciseKind, SegmentKind, SelectEquipment, Side } from "../../db/types";
import { defaultSegments, emptySegment } from "../../workout/planWorkout";
import type { SegmentDraft, SetDraft } from "../../workout/types";
import { inputTextStyle } from "../calendar/addSheet/ColorSwatches";
import { BandPicture } from "../equipment/BandPicture";
import { P } from "../P";
import { ChoiceChips } from "../ui/Chips";
import { toNumber } from "../ui/Field";
import { Sheet } from "../ui/Sheet";

const Stepper = ({
  value,
  onChange,
  step,
  unit,
}: {
  value: number;
  onChange: (v: number) => void;
  step: number;
  unit: string;
}) => (
  <View className="flex-row items-center gap-3">
    <Pressable
      accessibilityLabel="Less"
      onPress={() => onChange(Math.max(0, value - step))}
      className="items-center justify-center rounded-full size-12 bg-[#3a3a39]"
    >
      <Ionicons name="remove" size={24} color="#fff" />
    </Pressable>
    <P className="text-3xl min-w-[72px] text-center" fontFamily="Rubik-SemiBold">
      {value}
      {unit}
    </P>
    <Pressable
      accessibilityLabel="More"
      onPress={() => onChange(value + step)}
      className="items-center justify-center rounded-full size-12 bg-[#3a3a39]"
    >
      <Ionicons name="add" size={24} color="#fff" />
    </Pressable>
  </View>
);

// Tapping a band chip cycles off → ×1 → ×2 → off
const cycleBand = (bands: BandUse[], id: string): BandUse[] => {
  const current = bands.find(b => b.equipmentId === id);
  if (!current) return [...bands, { equipmentId: id, wraps: 1 }];
  if (current.wraps === 1) return bands.map(b => (b.equipmentId === id ? { ...b, wraps: 2 } : b));
  return bands.filter(b => b.equipmentId !== id);
};

const SegmentEditor = ({
  segment,
  kind,
  bands,
  onChange,
  onRemove,
  onAddBands,
}: {
  segment: SegmentDraft;
  kind: ExerciseKind;
  bands: SelectEquipment[];
  onChange: (s: SegmentDraft) => void;
  onRemove?: () => void;
  onAddBands: () => void;
}) => {
  const isReps = kind === "reps";
  const minutes = kind === "duration";
  const shown = isReps
    ? (segment.reps ?? 0)
    : minutes
      ? Math.round((segment.seconds ?? 0) / 60)
      : (segment.seconds ?? 0);
  const [load, setLoad] = useState(segment.loadKg?.toString() ?? "");

  return (
    <View className="gap-3 p-4 rounded-[18px] bg-[#2c2c2b]">
      <View className="flex-row items-center justify-between">
        <ChoiceChips<SegmentKind>
          options={[
            { value: "full", label: "Full" },
            { value: "partial", label: "Partial" },
            { value: "negative", label: "Negative" },
          ]}
          value={segment.kind}
          onChange={k => onChange({ ...segment, kind: k })}
        />
        {onRemove && (
          <Pressable accessibilityLabel="Remove segment" onPress={onRemove} hitSlop={8}>
            <Ionicons name="close" size={22} color="#8e8e93" />
          </Pressable>
        )}
      </View>
      <Stepper
        value={shown}
        step={isReps ? 1 : minutes ? 1 : 5}
        unit={isReps ? "" : minutes ? " min" : " s"}
        onChange={v =>
          onChange(isReps ? { ...segment, reps: v } : { ...segment, seconds: minutes ? v * 60 : v })
        }
      />
      <ChoiceChips<Side>
        options={[
          { value: "both", label: "Both" },
          { value: "left", label: "Left" },
          { value: "right", label: "Right" },
        ]}
        value={segment.side}
        onChange={side => onChange({ ...segment, side })}
      />
      <TextInput
        accessibilityLabel="Load kg"
        placeholder="Load kg (empty = none)"
        placeholderTextColor="#8e8e93"
        keyboardType="decimal-pad"
        value={load}
        onChangeText={text => {
          setLoad(text);
          onChange({ ...segment, loadKg: toNumber(text) });
        }}
        className="h-12 px-4 rounded-[14px] text-base text-white bg-[#222221]"
        style={[inputTextStyle, { fontFamily: "Rubik-Regular" }]}
      />
      {bands.length === 0 ? (
        <Pressable onPress={onAddBands} className="flex-row items-center gap-2 h-10">
          <Ionicons name="add-circle-outline" size={20} color="#0A84FF" />
          <P className="text-[15px] text-primary">Add your bands</P>
        </Pressable>
      ) : (
        <View className="flex-row flex-wrap gap-2">
          {bands.map(b => {
            const use = segment.bands.find(u => u.equipmentId === b.id);
            return (
              <Pressable
                key={b.id}
                accessibilityLabel={`${b.name}${use ? ` ×${use.wraps}` : ""}`}
                onPress={() => onChange({ ...segment, bands: cycleBand(segment.bands, b.id) })}
                className="flex-row items-center gap-2 px-3 h-10 rounded-full"
                style={{ backgroundColor: use ? "#0A84FF" : "#3a3a39" }}
              >
                <BandPicture image={b.image} color={b.color} size={22} />
                <P className="text-[15px] text-white">
                  {b.name}
                  {use ? ` ×${use.wraps}` : ""}
                </P>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
};

export const SetEditor = ({
  visible,
  title,
  kind,
  perSide,
  initial,
  bands,
  onSave,
  onDelete,
  onClose,
  onAddBands,
}: {
  visible: boolean;
  title: string;
  kind: ExerciseKind;
  perSide: boolean;
  /** Ghost or the confirmed set being edited; null starts empty. */
  initial: SetDraft | null;
  bands: SelectEquipment[];
  onSave: (draft: SetDraft) => void;
  onDelete?: () => void;
  onClose: () => void;
  onAddBands: () => void;
}) => {
  // The screen mounts a fresh editor per edit, so the initial state is read once here.
  // (An effect would run after SegmentEditor already captured an empty load text.)
  const [draft, setDraft] = useState<SetDraft>(
    () => initial ?? { warmup: false, segments: defaultSegments(perSide) }
  );
  // Stable keys, so removing a middle segment doesn't move another segment's load text
  const [keys, setKeys] = useState(() => draft.segments.map((_, i) => i));
  const [nextKey, setNextKey] = useState(draft.segments.length);

  const setSegment = (i: number, s: SegmentDraft) =>
    setDraft(d => ({ ...d, segments: d.segments.map((x, j) => (j === i ? s : x)) }));

  return (
    <Sheet visible={visible} onClose={onClose} tall>
      <P className="text-xl" fontFamily="Rubik-SemiBold">
        {title}
      </P>
      {draft.segments.map((s, i) => (
        <SegmentEditor
          key={keys[i]}
          segment={s}
          kind={kind}
          bands={bands}
          onChange={next => setSegment(i, next)}
          onRemove={
            draft.segments.length > 1
              ? () => {
                  setDraft(d => ({ ...d, segments: d.segments.filter((_, j) => j !== i) }));
                  setKeys(k => k.filter((_, j) => j !== i));
                }
              : undefined
          }
          onAddBands={onAddBands}
        />
      ))}
      <Pressable
        onPress={() => {
          setDraft(d => ({
            ...d,
            segments: [
              ...d.segments,
              { ...emptySegment(), loadKg: d.segments.at(-1)?.loadKg ?? null },
            ],
          }));
          setKeys(k => [...k, nextKey]);
          setNextKey(n => n + 1);
        }}
        className="flex-row items-center justify-center gap-2 h-12 rounded-[14px] border-2 border-dashed border-[#48484a]"
      >
        <Ionicons name="add" size={18} color="#E5E5E7" />
        <P className="text-base">Segment (partial / negative / extra)</P>
      </Pressable>
      <View className="flex-row items-center justify-between">
        <P className="text-[17px]">Warm-up set</P>
        <Switch
          value={draft.warmup}
          onValueChange={warmup => setDraft(d => ({ ...d, warmup }))}
          trackColor={{ true: "#0A84FF", false: "#48484a" }}
          thumbColor="#fff"
        />
      </View>
      <View className="flex-row gap-2.5">
        {onDelete && (
          <Pressable
            onPress={onDelete}
            className="items-center justify-center px-4 h-[52px] rounded-[14px] bg-[#3a2321]"
          >
            <P className="text-base text-[#ff6961]">Delete</P>
          </Pressable>
        )}
        <Pressable
          onPress={() => onSave(draft)}
          className="items-center justify-center flex-1 h-[52px] rounded-[14px] bg-primary"
        >
          <P className="text-base text-white" fontFamily="Rubik-SemiBold">
            Save set
          </P>
        </Pressable>
      </View>
    </Sheet>
  );
};
