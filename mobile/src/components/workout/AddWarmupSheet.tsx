import React, { useState } from "react";
import { Pressable, View } from "react-native";
import {
  bumpAmount,
  WARMUP_MODE_LABELS,
  warmupDefaults,
  withLoad,
  type AddWarmupContext,
  type WarmupMode,
} from "../../workout/addWarmup";
import { formatSet } from "../../workout/formatSet";
import type { ExerciseKind, LoadStyle, SelectEquipment } from "../../db/types";
import type { SetDraft } from "../../workout/types";
import type { StepChoice } from "../../workout/warmup";
import { LevelTag } from "../exercises/LevelBars";
import { P } from "../P";
import { ChoiceChips } from "../ui/Chips";
import { Icon } from "../ui/Icon";
import { RealButton } from "../ui/RealButton";
import { Sheet, SheetScrollView } from "../ui/Sheet";
import { StepButton } from "../ui/StepButton";
import { Group, Row } from "./ExerciseMenuSheet";
import { BandChip, LoadPanel } from "./LoadPanel";

const WARMUP_COLOR = "#FF9F0A";

export type WarmupStepOption = StepChoice & { perSide: boolean };

const Label = ({ children }: { children: string }) => (
  <P className="mt-3 mb-1.5 text-[13px] uppercase tracking-wider text-[#8e8e93]">{children}</P>
);

/** A set's kg and bands, read-only, with "Change" opening the load panel */
const LoadLine = ({
  set,
  bands,
  loadStyle,
  onChange,
}: {
  set: SetDraft;
  bands: SelectEquipment[];
  loadStyle: LoadStyle;
  onChange: () => void;
}) => {
  const { loadKg, bands: used } = set.segments[0];
  const plus = loadStyle === "bodyweight" ? "+" : "";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Change the load"
      onPress={onChange}
      className="flex-row items-center gap-2 p-1.5 pl-2 rounded-[12px] bg-[#1c1c1e]"
    >
      <View className="flex-row flex-wrap flex-1 gap-1.5">
        {used.map(u => {
          const band = bands.find(b => b.id === u.equipmentId);
          return band ? <BandChip key={u.equipmentId} band={band} on /> : null;
        })}
        {loadKg ? (
          <P className="self-center text-[15px]" fontFamily="Rubik-SemiBold">
            {plus}
            {loadKg} kg
          </P>
        ) : null}
        {!used.length && !loadKg && (
          <P className="self-center text-[14px] text-[#a1a1a6]">
            {loadStyle === "bodyweight" ? "Bodyweight, no band" : "No weight"}
          </P>
        )}
      </View>
      {/* Colour in style: a colour class loses to P's own text colour */}
      <P className="pr-1.5 text-[14px]" fontFamily="Rubik-Medium" style={{ color: "#0A84FF" }}>
        Change
      </P>
    </Pressable>
  );
};

/**
 * "Add warm-up" from an exercise's ⋯ menu: opens with the warm-up rules' sets. Each set's reps,
 * kg and bands can be changed in any mix, or the warm-up done as an easier step instead.
 */
export const AddWarmupSheet = ({
  name,
  context,
  steps,
  currentStepId,
  loadStyle,
  bands,
  bandNames,
  onAddBands,
  onAdd,
  onClose,
}: {
  name: string;
  context: AddWarmupContext;
  /** Easier steps of the exercise's ladders, easiest first */
  steps: WarmupStepOption[];
  /** The step its warm-ups are done on now, picked first */
  currentStepId: string | null;
  loadStyle: LoadStyle;
  bands: SelectEquipment[];
  bandNames: Map<string, string>;
  onAddBands: () => void;
  /** The sets, and the step they are done as (null: the exercise itself) */
  onAdd: (sets: SetDraft[], stepId: string | null) => void;
  onClose: () => void;
}) => {
  const modes: WarmupMode[] = steps.length ? ["same", "step"] : ["same"];
  const [mode, setMode] = useState<WarmupMode>("same");
  // The set whose load panel is open
  const [editing, setEditing] = useState<number | null>(null);
  // The step closest to the exercise: the last one, unless one was picked before
  const [stepId, setStepId] = useState(
    steps.find(s => s.id === currentStepId)?.id ?? steps.at(-1)?.id ?? null
  );
  const step = steps.find(s => s.id === stepId);
  const defaults = (m: WarmupMode, s = step) => warmupDefaults(m, context, s);
  const [sets, setSets] = useState<SetDraft[]>(() => defaults("same"));

  const pickMode = (m: WarmupMode) => {
    setMode(m);
    setEditing(null);
    setSets(defaults(m));
  };
  const pickStep = (s: WarmupStepOption) => {
    setStepId(s.id);
    setSets(defaults("step", s));
  };
  const change = (i: number, next: SetDraft) =>
    setSets(list => list.map((s, j) => (j === i ? next : s)));
  const shownLoad: LoadStyle =
    mode === "step" ? ((step?.loadStyle as LoadStyle) ?? loadStyle) : loadStyle;
  const text = (s: SetDraft) =>
    formatSet(s.segments, context.kind as ExerciseKind, shownLoad, bandNames);
  const unit = context.kind === "time" ? "seconds" : "reps";

  return (
    <Sheet visible onClose={onClose} tall>
      <SheetScrollView>
        <P className="text-xl" fontFamily="Rubik-SemiBold">
          Warm up for {name}
        </P>
        {modes.length > 1 && (
          <>
            <Label>Do it as</Label>
            <ChoiceChips
              options={modes.map(m => ({ value: m, label: WARMUP_MODE_LABELS[m] }))}
              value={mode}
              onChange={pickMode}
            />
          </>
        )}
        {mode === "step" && (
          <>
            <Label>Pick a step</Label>
            <Group>
              {steps.map(s => (
                <Row
                  key={s.id}
                  icon={s.id === stepId ? "check" : "step"}
                  label={s.name}
                  right={<LevelTag level={s.level} />}
                  onPress={() => pickStep(s)}
                />
              ))}
            </Group>
          </>
        )}
        <Label>Sets</Label>
        <View className="gap-2">
          {sets.map((s, i) => (
            <View key={i} className="gap-2 px-3 py-2.5 rounded-[14px] bg-[#2c2c2b]">
              <View className="flex-row items-center gap-2">
                <P className="w-5 text-[#8e8e93]">{i + 1}</P>
                <P className="flex-1 text-base" fontFamily="Rubik-Medium" numberOfLines={2}>
                  {text(s)}
                </P>
                <StepButton
                  icon="remove"
                  size={34}
                  label={`Fewer ${unit}, set ${i + 1}`}
                  onStep={() => change(i, bumpAmount(s, -1))}
                />
                <StepButton
                  icon="add"
                  size={34}
                  label={`More ${unit}, set ${i + 1}`}
                  onStep={() => change(i, bumpAmount(s, 1))}
                />
                {sets.length > 1 && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Remove set ${i + 1}`}
                    hitSlop={8}
                    onPress={() => {
                      setEditing(null);
                      setSets(list => list.filter((_, j) => j !== i));
                    }}
                    className="items-center justify-center w-7 h-8"
                  >
                    <Icon name="close" size={18} color="#8e8e93" />
                  </Pressable>
                )}
              </View>
              {mode === "same" &&
                (editing === i ? (
                  <LoadPanel
                    title={`Set ${i + 1} load`}
                    value={s.segments[0]}
                    loadStyle={loadStyle}
                    bands={bands}
                    onChange={load => change(i, withLoad(s, load))}
                    onDone={() => setEditing(null)}
                    onAddBands={onAddBands}
                  />
                ) : (
                  <LoadLine
                    set={s}
                    bands={bands}
                    loadStyle={loadStyle}
                    onChange={() => setEditing(i)}
                  />
                ))}
            </View>
          ))}
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              setSets(list => (list.length ? [...list, list.at(-1)!] : defaults(mode)))
            }
            className="flex-row items-center gap-2 px-3 py-2.5"
          >
            <Icon name="add" size={18} color="#8e8e93" />
            <P className="text-[#8e8e93]">Add a set</P>
          </Pressable>
        </View>
        <View className="mt-2">
          <RealButton
            title={`Add ${sets.length} warm-up ${sets.length === 1 ? "set" : "sets"}`}
            color={WARMUP_COLOR}
            disabled={!sets.length}
            onPress={() => onAdd(sets, mode === "step" ? (stepId ?? null) : null)}
          />
        </View>
      </SheetScrollView>
    </Sheet>
  );
};
