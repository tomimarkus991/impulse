import React, { useState } from "react";
import { Pressable, View } from "react-native";
import {
  bumpAmount,
  bumpKg,
  WARMUP_WAY_LABELS,
  warmupDefaults,
  withBand,
  type AddWarmupContext,
  type WarmupWay,
} from "../../workout/addWarmup";
import { formatSet } from "../../workout/formatSet";
import type { ExerciseKind, LoadStyle } from "../../db/types";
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

const WARMUP_COLOR = "#FF9F0A";

export type WarmupStepOption = StepChoice & { perSide: boolean };

const Label = ({ children }: { children: string }) => (
  <P className="mt-3 mb-1.5 text-[13px] uppercase tracking-wider text-[#8e8e93]">{children}</P>
);

/**
 * "Add warm-up" from an exercise's ⋯ menu: pick how to make it easier (fewer reps, less weight, a
 * band, an easier step), adjust the sets, and add them as the exercise's warm-up sets.
 */
export const AddWarmupSheet = ({
  name,
  ways,
  context,
  steps,
  currentStepId,
  loadStyle,
  bands,
  bandNames,
  onAdd,
  onClose,
}: {
  name: string;
  ways: WarmupWay[];
  context: AddWarmupContext;
  /** Easier steps of the exercise's ladders, easiest first */
  steps: WarmupStepOption[];
  /** The step its warm-ups are done on now, picked first */
  currentStepId: string | null;
  loadStyle: LoadStyle;
  bands: { id: string; name: string }[];
  bandNames: Map<string, string>;
  /** The sets, and the step they are done as (null: the exercise itself) */
  onAdd: (sets: SetDraft[], stepId: string | null) => void;
  onClose: () => void;
}) => {
  const [way, setWay] = useState<WarmupWay>(ways[0]);
  // The step closest to the exercise: the last one, unless one was picked before
  const [stepId, setStepId] = useState(
    steps.find(s => s.id === currentStepId)?.id ?? steps.at(-1)?.id ?? null
  );
  const step = steps.find(s => s.id === stepId);
  const defaults = (w: WarmupWay, s = step) => warmupDefaults(w, context, s);
  const [sets, setSets] = useState<SetDraft[]>(() => defaults(ways[0]));

  const pickWay = (w: WarmupWay) => {
    setWay(w);
    setSets(defaults(w));
  };
  const pickStep = (s: WarmupStepOption) => {
    setStepId(s.id);
    setSets(defaults("step", s));
  };
  const change = (i: number, next: SetDraft) =>
    setSets(list => list.map((s, j) => (j === i ? next : s)));
  const band = way === "band" ? (sets[0]?.segments[0]?.bands[0]?.equipmentId ?? null) : null;
  const shownLoad: LoadStyle =
    way === "step" ? ((step?.loadStyle as LoadStyle) ?? loadStyle) : loadStyle;
  const text = (s: SetDraft) =>
    formatSet(s.segments, context.kind as ExerciseKind, shownLoad, bandNames);
  const unit = context.kind === "time" ? "seconds" : "reps";

  return (
    <Sheet visible onClose={onClose} tall>
      <SheetScrollView>
        <P className="text-xl" fontFamily="Rubik-SemiBold">
          Warm up for {name}
        </P>
        <Label>Make it easier with</Label>
        <ChoiceChips
          options={ways.map(w => ({ value: w, label: WARMUP_WAY_LABELS[w] }))}
          value={way}
          onChange={pickWay}
        />
        {way === "step" && (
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
        {way === "band" && (
          <>
            <Label>Band</Label>
            <ChoiceChips
              options={bands.map(b => ({ value: b.id, label: b.name }))}
              value={band}
              onChange={id => setSets(list => list.map(s => withBand(s, id)))}
            />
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
                    onPress={() => setSets(list => list.filter((_, j) => j !== i))}
                    className="items-center justify-center w-7 h-8"
                  >
                    <Icon name="close" size={18} color="#8e8e93" />
                  </Pressable>
                )}
              </View>
              {way === "weight" && (
                <View className="flex-row items-center justify-end gap-2">
                  <P className="flex-1 text-[13px] text-[#8e8e93]">kg</P>
                  <StepButton
                    icon="remove"
                    size={34}
                    label={`Less kg, set ${i + 1}`}
                    onStep={() => change(i, bumpKg(s, -1))}
                  />
                  <StepButton
                    icon="add"
                    size={34}
                    label={`More kg, set ${i + 1}`}
                    onStep={() => change(i, bumpKg(s, 1))}
                  />
                  {sets.length > 1 && <View className="w-7" />}
                </View>
              )}
            </View>
          ))}
          <Pressable
            accessibilityRole="button"
            onPress={() => setSets(list => (list.length ? [...list, list.at(-1)!] : defaults(way)))}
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
            onPress={() => onAdd(sets, way === "step" ? (stepId ?? null) : null)}
          />
        </View>
      </SheetScrollView>
    </Sheet>
  );
};
