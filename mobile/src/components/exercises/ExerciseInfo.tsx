import { type IconName } from "../ui/Icon";
import React, { useMemo } from "react";
import { View } from "react-native";
import { parseAreas } from "../../db/exercises";
import { exerciseInfo } from "../../db/exerciseInfo";
import { type ExerciseKind, type Pattern, type SelectExercise } from "../../db/types";
import { AREA_LABEL, KIND_SHORT, MUSCLE_LABEL } from "../../workout/labels";
import { laddersFor } from "../../workout/progressions";
import { P } from "../P";
import { RealButton } from "../ui/RealButton";
import { ALSO_COLOR, BodyMap, JOINT_COLOR, MAIN_COLOR } from "./BodyMap";
import { Picture } from "./ExercisePicture";
import { MetaBadge, PatternTag, tint } from "./PatternTag";
import { ProgressionLadder } from "./ProgressionLadder";
import { LevelTag } from "./LevelBars";

/** The short facts under an exercise's name: kind, weighted or bodyweight, per side, archived */
export const metaOf = (exercise: SelectExercise) => [
  KIND_SHORT[exercise.kind as ExerciseKind] ?? exercise.kind,
  exercise.loadStyle === "external" ? "Weighted" : "Bodyweight",
  ...(exercise.perSide ? ["Per side"] : []),
  ...(exercise.archived ? ["Archived"] : []),
];

/** A small RealButton (icon only, with its lip) pinned to a corner of the picture. */
export const CornerButton = ({
  icon,
  label,
  onPress,
  variant,
  style,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  variant: "primary" | "success" | "neutral";
  style: object;
}) => (
  // The wrapper does the positioning: RealButton's className lands on its Pressable, where
  // NativeWind's style handling dropped absolute positioning before
  <View style={{ position: "absolute", ...style }}>
    <RealButton
      size="pillSm"
      variant={variant}
      icon={icon}
      accessibilityLabel={label}
      onPress={onPress}
    />
  </View>
);

const InfoHeading = ({ children, swatch }: { children: string; swatch?: string }) => (
  <View className="flex-row items-center gap-2">
    {swatch && <View className="h-2.5 w-2.5 rounded-[3px]" style={{ backgroundColor: swatch }} />}
    <P className="text-[13px] uppercase tracking-wider text-[#a1a1a6]">{children}</P>
  </View>
);

/** Filled for main muscles and stressed areas, outlined for secondary muscles. */
const InfoPill = ({ label, color, filled }: { label: string; color: string; filled?: boolean }) => (
  <View
    className="h-7 justify-center rounded-full px-3"
    style={{
      backgroundColor: filled ? tint(color) : "transparent",
      borderWidth: 1,
      borderColor: filled ? "transparent" : tint(color, "88"),
    }}
  >
    <P className="text-[13px]" fontFamily="Rubik-Medium" style={{ color }}>
      {label}
    </P>
  </View>
);

/** A heading over numbered steps or bullet points; nothing when the list is empty */
const InfoList = ({
  title,
  items,
  numbered = false,
}: {
  title: string;
  items: string[];
  numbered?: boolean;
}) =>
  items.length === 0 ? null : (
    <View className="gap-1.5">
      <InfoHeading>{title}</InfoHeading>
      {items.map((item, i) => (
        <View key={i} className="flex-row gap-2">
          <P className="w-4 text-[14px] text-[#8e8e93]" fontFamily="Rubik-Medium">
            {numbered ? `${i + 1}.` : "•"}
          </P>
          <P className="flex-1 text-[14px] leading-5">{item}</P>
        </View>
      ))}
    </View>
  );

/**
 * An exercise's details: picture, muscles, how to, mistakes, benefits and progression. The library
 * shows them when a card is tapped, the workout when an exercise's name is tapped. Lay them out
 * in a column with a gap; they're a fragment so the caller's scroll view spaces them.
 */
export const ExerciseDetails = ({
  exercise,
  all,
  onOpen,
  onClose,
}: {
  exercise: SelectExercise;
  /** Every exercise, to find the steps it belongs to */
  all: SelectExercise[];
  /** Shows another exercise's details in place (a step on its progression) */
  onOpen: (exercise: SelectExercise) => void;
  /** The close button on the picture */
  onClose: () => void;
}) => {
  const areas = parseAreas(exercise);
  const { muscles, instructions, mistakes, benefits, level } = exerciseInfo(exercise);
  const ladders = useMemo(() => laddersFor(exercise, all), [exercise, all]);
  return (
    <>
      <View className="overflow-hidden rounded-2xl">
        <Picture exercise={exercise} height={200} />
        <CornerButton
          icon="close"
          label="Close"
          onPress={onClose}
          variant="neutral"
          style={{ top: 10, right: 10 }}
        />
      </View>
      <P className="text-2xl" fontFamily="Rubik-SemiBold" accessibilityRole="header">
        {exercise.name}
      </P>
      <View className="flex-row flex-wrap items-center gap-1.5">
        <LevelTag level={level} />
        <PatternTag pattern={exercise.pattern as Pattern} />
        {metaOf(exercise).map(m => (
          <MetaBadge key={m} label={m} />
        ))}
      </View>
      {(muscles.primary.length > 0 || areas.length > 0) && (
        <BodyMap selected={muscles.primary} secondary={muscles.secondary} stressed={areas} />
      )}
      {muscles.primary.length > 0 && (
        <View className="gap-1.5">
          <InfoHeading swatch={MAIN_COLOR}>Main muscles</InfoHeading>
          <View className="flex-row flex-wrap gap-1.5">
            {muscles.primary.map(m => (
              <InfoPill key={m} label={MUSCLE_LABEL[m]} color={MAIN_COLOR} filled />
            ))}
          </View>
        </View>
      )}
      {muscles.secondary.length > 0 && (
        <View className="gap-1.5">
          <InfoHeading swatch={ALSO_COLOR}>Also works</InfoHeading>
          <View className="flex-row flex-wrap gap-1.5">
            {muscles.secondary.map(m => (
              <InfoPill key={m} label={MUSCLE_LABEL[m]} color={ALSO_COLOR} />
            ))}
          </View>
        </View>
      )}
      {areas.length > 0 && (
        <View className="gap-1.5">
          <InfoHeading swatch={JOINT_COLOR}>Stressed areas</InfoHeading>
          <View className="flex-row flex-wrap gap-1.5">
            {areas.map(a => (
              <InfoPill key={a} label={AREA_LABEL[a]} color={JOINT_COLOR} filled />
            ))}
          </View>
        </View>
      )}
      <InfoList title="How to do it" items={instructions} numbered />
      <InfoList title="Mistakes to avoid" items={mistakes} />
      <InfoList title="Benefits" items={benefits} />
      {ladders.map(ladder => (
        <View key={ladder.goal.id} className="gap-1.5">
          <InfoHeading>
            {ladder.goal.id === exercise.id ? "Progression" : `Toward ${ladder.goal.name}`}
          </InfoHeading>
          <P className="text-[13px] text-[#8e8e93]">
            {ladder.goal.id === exercise.id
              ? "Steps that lead up to it, easiest first."
              : "Each step is easier than the one below it. Move on when this one feels solid."}
          </P>
          <ProgressionLadder
            steps={ladder.steps}
            index={ladder.index}
            onPick={e => e.id !== exercise.id && onOpen(e)}
          />
        </View>
      ))}
    </>
  );
};
