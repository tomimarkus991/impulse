import React, { ReactNode, useState } from "react";
import { View } from "react-native";
import type { ExerciseInput } from "../../db/exercises";
import { parseAreas } from "../../db/exercises";
import type { Area, ExerciseKind, LoadStyle, Pattern, SelectExercise } from "../../db/types";
import { AREA_LABEL, KIND_SHORT, PATTERN_LABEL } from "../../workout/labels";
import { P } from "../P";
import { ChoiceChips, MultiChips, optionsOf } from "../ui/Chips";
import { Field } from "../ui/Field";
import { cardLift, RealButton } from "../ui/RealButton";
import { SlidingTabs } from "../ui/SlidingTabs";
import { PatternTag } from "./PatternTag";

const KIND_HELP: Record<ExerciseKind, string> = {
  reps: "You count repetitions each set, like pull-ups.",
  time: "You hold a position for seconds, like a plank or an L-sit.",
  duration: "You keep going for minutes, like a run or a stretch flow.",
};

const LOAD_HELP: Record<LoadStyle, string> = {
  bodyweight: "Your body is the weight. You log kg added on top, or bands that help you.",
  external: "You log the weight you hold, like a dumbbell or a barbell.",
};

const SIDE_HELP = {
  both: "Both sides work together, so each set is one entry.",
  per: "You log left and right separately, like single-arm rows.",
};

/** One raised group of the form: a title, a plain-words explanation, then its controls. */
const Section = ({
  title,
  help,
  aside,
  children,
}: {
  title: string;
  help: string;
  aside?: ReactNode;
  children: ReactNode;
}) => (
  <View className="gap-3 p-4 rounded-2xl bg-[#2a2a29]" style={cardLift}>
    <View className="gap-1">
      <View className="flex-row items-center justify-between gap-2">
        <P accessibilityRole="header" className="text-[16px]" fontFamily="Rubik-SemiBold">
          {title}
        </P>
        {aside}
      </View>
      <P className="text-[14px] leading-5 text-[#a1a1a6]">{help}</P>
    </View>
    {children}
  </View>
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
    (initial?.loadStyle as LoadStyle) ?? "bodyweight",
  );
  const [pattern, setPattern] = useState<Pattern | null>((initial?.pattern as Pattern) ?? null);
  const [areas, setAreas] = useState<Area[]>(initial ? parseAreas(initial) : []);
  const trimmed = name.trim();
  const valid = !!trimmed && !!pattern;

  return (
    <View className="gap-4 pb-2">
      <View className="gap-1">
        <P className="text-2xl" fontFamily="Rubik-SemiBold">
          {initial ? "Edit exercise" : "New exercise"}
        </P>
        <P className="text-[14px] text-[#a1a1a6]">
          {valid ? "Ready to save." : "Give it a name and a movement pattern to save."}
        </P>
      </View>

      <Field
        label="Name"
        value={name}
        onChangeText={setName}
        placeholder="e.g. Ring dip"
        autoFocus={!initial}
      />

      <Section title="How you log it" help={KIND_HELP[kind]}>
        <SlidingTabs
          tone="primary"
          options={optionsOf(KIND_SHORT)}
          value={kind}
          onChange={setKind}
        />
      </Section>

      <Section title="Sides" help={perSide ? SIDE_HELP.per : SIDE_HELP.both}>
        <SlidingTabs
          tone="primary"
          options={[
            { value: "both", label: "Both together" },
            { value: "per", label: "Per side" },
          ]}
          value={perSide ? "per" : "both"}
          onChange={v => setPerSide(v === "per")}
        />
      </Section>

      <Section title="Load style" help={LOAD_HELP[loadStyle]}>
        <SlidingTabs
          tone="primary"
          options={[
            { value: "bodyweight", label: "Bodyweight" },
            { value: "external", label: "Weight held" },
          ]}
          value={loadStyle}
          onChange={setLoadStyle}
        />
      </Section>

      <Section
        title="Movement pattern"
        help="Groups it in your library and the exercise picker. Pick the closest one."
        aside={pattern && <PatternTag pattern={pattern} />}
      >
        <ChoiceChips options={optionsOf(PATTERN_LABEL)} value={pattern} onChange={setPattern} />
      </Section>

      <Section
        title="Stressed areas"
        help="Joints this exercise loads hard. Pick any that apply, or none."
      >
        <MultiChips options={optionsOf(AREA_LABEL)} values={areas} onChange={setAreas} />
      </Section>

      <View className="flex-row gap-2.5 pt-1">
        {onRemove && (
          <RealButton variant="danger" icon="trash-outline" title="Remove" onPress={onRemove} />
        )}
        <RealButton variant="neutral" title="Cancel" onPress={onCancel} className="flex-1" />
        <RealButton
          title="Save"
          className="flex-1"
          disabled={!valid}
          onPress={() =>
            pattern && onSave({ name: trimmed, kind, perSide, loadStyle, pattern, areas })
          }
        />
      </View>
    </View>
  );
};
