import { type IconName } from "../ui/Icon";
import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { parseAreas } from "../../db/exercises";
import { exerciseInfo } from "../../db/exerciseInfo";
import { glossaryTerm, splitTerms, type TermPart } from "../../db/glossary";
import { type ExerciseKind, type Pattern, type SelectExercise } from "../../db/types";
import { AREA_LABEL, KIND_SHORT, MUSCLE_LABEL } from "../../workout/labels";
import { laddersFor } from "../../workout/progressions";
import { P } from "../P";
import { RealButton } from "../ui/RealButton";
import { Sheet } from "../ui/Sheet";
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

/** Glossary words in the how-to text: light blue, underlined (dotted where the platform can) */
const TERM_COLOR = "#9FDFFF";

const WATCH_OUT_COLOR = "#FF9F0A";

/** Numbered steps or bullet points, with glossary words marked */
const Bullets = ({
  items,
  numbered = false,
  onTerm,
}: {
  items: TermPart[][];
  numbered?: boolean;
  onTerm: (term: string) => void;
}) => (
  <>
    {items.map((parts, i) => (
      <View key={i} className="flex-row gap-2">
        <P className="w-4 text-[14px] text-[#8e8e93]" fontFamily="Rubik-Medium">
          {numbered ? `${i + 1}.` : "•"}
        </P>
        <P className="flex-1 text-[14px] leading-5">
          {parts.map((part, j) =>
            part.term ? (
              <P
                key={j}
                className="text-[14px] leading-5"
                accessibilityRole="button"
                accessibilityHint="Explains the word"
                onPress={() => onTerm(part.term!)}
                suppressHighlighting
                style={{
                  color: TERM_COLOR,
                  textDecorationLine: "underline",
                  textDecorationStyle: "dotted",
                  textDecorationColor: TERM_COLOR,
                }}
              >
                {part.text}
              </P>
            ) : (
              part.text
            )
          )}
        </P>
      </View>
    ))}
  </>
);

/** A heading over numbered steps or bullet points; nothing when the list is empty */
const InfoList = ({
  title,
  items,
  numbered = false,
  onTerm,
}: {
  title: string;
  items: TermPart[][];
  numbered?: boolean;
  /** A glossary word was tapped */
  onTerm: (term: string) => void;
}) =>
  items.length === 0 ? null : (
    <View className="gap-2">
      {/* Bigger than the small caps labels: these are what people open the page to read */}
      <P className="text-xl" fontFamily="Rubik-SemiBold" accessibilityRole="header">
        {title}
      </P>
      <Bullets items={items} numbered={numbered} onTerm={onTerm} />
    </View>
  );

/** The mistakes to avoid, in an orange box right under the name so they're read before scrolling */
const WatchOut = ({
  items,
  onTerm,
}: {
  items: TermPart[][];
  /** A glossary word was tapped */
  onTerm: (term: string) => void;
}) =>
  items.length === 0 ? null : (
    <View
      className="gap-1.5 rounded-[14px] p-3.5"
      style={{
        backgroundColor: "rgba(255,159,10,0.12)",
        borderWidth: 1,
        borderColor: "rgba(255,159,10,0.45)",
      }}
    >
      <P className="text-[15px]" fontFamily="Rubik-SemiBold" style={{ color: WATCH_OUT_COLOR }}>
        ⚠ Watch out
      </P>
      <Bullets items={items} onTerm={onTerm} />
    </View>
  );

/** What a tapped glossary word means, with the exercise that teaches it when there is one */
const TermSheet = ({
  term,
  all,
  current,
  onOpen,
  onClose,
}: {
  term: string | null;
  all: SelectExercise[];
  /** The exercise on screen, which needs no link to itself */
  current: string;
  onOpen: (exercise: SelectExercise) => void;
  onClose: () => void;
}) => {
  const entry = term ? glossaryTerm(term) : null;
  const linked =
    entry?.exercise && entry.exercise !== current
      ? all.find(e => e.id === entry.exercise)
      : undefined;
  return (
    <Sheet visible={!!entry} onClose={onClose}>
      {entry && (
        <View className="gap-2">
          <P className="text-[19px]" fontFamily="Rubik-SemiBold" accessibilityRole="header">
            {term}
          </P>
          <P className="text-[15px] leading-[22px] text-[#d1d1d6]">{entry.definition}</P>
          {linked && (
            <View className="mt-2 self-start">
              <RealButton
                size="pillSm"
                variant="neutral"
                title={`See ${linked.name}`}
                onPress={() => {
                  onClose();
                  onOpen(linked);
                }}
              />
            </View>
          )}
        </View>
      )}
    </Sheet>
  );
};

/**
 * An exercise's details: picture, mistakes to watch out for, muscles, how to, benefits and progression. The library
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
  // Each glossary word is marked once per exercise, the first time it shows up
  const lists = useMemo(() => {
    const seen = new Set<string>();
    const split = (lines: string[]) => lines.map(line => splitTerms(line, seen));
    // Split in screen order: the mistakes now sit above the how-to
    const mistakeParts = split(mistakes);
    return {
      mistakes: mistakeParts,
      instructions: split(instructions),
      benefits: split(benefits),
    };
  }, [instructions, mistakes, benefits]);
  const [term, setTerm] = useState<string | null>(null);
  return (
    <>
      <View className="overflow-hidden rounded-2xl">
        <Picture exercise={exercise} shape="square" />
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
      <WatchOut items={lists.mistakes} onTerm={setTerm} />
      <InfoList title="How to do it" items={lists.instructions} numbered onTerm={setTerm} />
      <InfoList title="Benefits" items={lists.benefits} onTerm={setTerm} />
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
      <TermSheet
        term={term}
        all={all}
        current={exercise.id}
        onOpen={onOpen}
        onClose={() => setTerm(null)}
      />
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
