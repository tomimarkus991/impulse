import React, { useState } from "react";
import { Pressable, Switch, View } from "react-native";
import type { ExerciseInput } from "../../db/exercises";
import { parseAreas } from "../../db/exercises";
import type { Area, ExerciseKind, LoadStyle, Pattern, SelectExercise } from "../../db/types";
import { AREA_LABEL, KIND_LABEL, LOAD_STYLE_LABEL, PATTERN_LABEL } from "../../workout/labels";
import { P } from "../P";
import { ChoiceChips, MultiChips, optionsOf } from "../ui/Chips";
import { Field } from "../ui/Field";

const Label = ({ children }: { children: string }) => (
  <P className="text-[13px] uppercase tracking-wider text-[#a1a1a6]">{children}</P>
);

export const ExerciseForm = ({
  initial,
  initialName = "",
  onSave,
  onCancel,
  onRemove,
}: {
  initial?: SelectExercise;
  initialName?: string;
  onSave: (input: ExerciseInput) => void;
  onCancel: () => void;
  onRemove?: () => void;
}) => {
  const [name, setName] = useState(initial?.name ?? initialName);
  const [kind, setKind] = useState<ExerciseKind>((initial?.kind as ExerciseKind) ?? "reps");
  const [perSide, setPerSide] = useState(initial?.perSide ?? false);
  const [loadStyle, setLoadStyle] = useState<LoadStyle>(
    (initial?.loadStyle as LoadStyle) ?? "bodyweight"
  );
  const [pattern, setPattern] = useState<Pattern | null>((initial?.pattern as Pattern) ?? null);
  const [areas, setAreas] = useState<Area[]>(initial ? parseAreas(initial) : []);
  const trimmed = name.trim();
  const valid = !!trimmed && !!pattern;

  return (
    <View className="gap-4">
      <P className="text-xl" fontFamily="Rubik-SemiBold">
        {initial ? "Edit exercise" : "New exercise"}
      </P>
      <Field
        label="Name"
        value={name}
        onChangeText={setName}
        placeholder="e.g. Ring dip"
        autoFocus={!initial}
      />
      <Label>Type</Label>
      <ChoiceChips options={optionsOf(KIND_LABEL)} value={kind} onChange={setKind} />
      <Label>Load</Label>
      <ChoiceChips
        options={optionsOf(LOAD_STYLE_LABEL)}
        value={loadStyle}
        onChange={setLoadStyle}
      />
      <View className="flex-row items-center justify-between">
        <P className="text-[17px]">Per side (left / right)</P>
        <Switch
          value={perSide}
          onValueChange={setPerSide}
          trackColor={{ true: "#0A84FF", false: "#48484a" }}
          thumbColor="#fff"
        />
      </View>
      <Label>Movement pattern</Label>
      <ChoiceChips options={optionsOf(PATTERN_LABEL)} value={pattern} onChange={setPattern} />
      <Label>Stressed areas</Label>
      <MultiChips options={optionsOf(AREA_LABEL)} values={areas} onChange={setAreas} />
      <View className="flex-row gap-2.5">
        {onRemove && (
          <Pressable
            onPress={onRemove}
            className="items-center justify-center px-4 h-[52px] rounded-[14px] bg-[#3a2321]"
          >
            <P className="text-base text-[#ff6961]" fontFamily="Rubik-Medium">
              Remove
            </P>
          </Pressable>
        )}
        <Pressable
          onPress={onCancel}
          className="items-center justify-center flex-1 h-[52px] rounded-[14px] bg-[#2c2c2b]"
        >
          <P className="text-base" fontFamily="Rubik-Medium">
            Cancel
          </P>
        </Pressable>
        <Pressable
          disabled={!valid}
          onPress={() =>
            pattern && onSave({ name: trimmed, kind, perSide, loadStyle, pattern, areas })
          }
          className="items-center justify-center flex-1 h-[52px] rounded-[14px]"
          style={{ backgroundColor: valid ? "#0A84FF" : "#3a3a39" }}
        >
          <P className="text-base text-white" fontFamily="Rubik-SemiBold">
            Save
          </P>
        </Pressable>
      </View>
    </View>
  );
};
