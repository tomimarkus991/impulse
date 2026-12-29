import { format } from "date-fns";
import React, { useState } from "react";
import { Pressable, View } from "react-native";
import type { Pattern } from "../../db/types";
import { PATTERN_LABEL } from "../../workout/labels";
import { MAINTAIN_LINE, WHY_IT_MATTERS, type Mode } from "../../workout/progress/patternModes";
import type { ProgressExercise } from "../../workout/progress/types";
import {
  actionText,
  addText,
  routineText,
  swapText,
  weeksCaption,
  whyParts,
  type Suggestion,
  type TextPart,
} from "../../workout/progress/weekSuggestions";
import { targetOf } from "../../workout/progress/weeklyGuide";
import { P } from "../P";
import { Icon } from "../ui/Icon";
import { RealButton } from "../ui/RealButton";
import { ExerciseThumb } from "./ExerciseThumb";

const num = (n: number) => (Number.isInteger(n) ? `${n}` : n.toFixed(1));

const TAG = {
  focus: { bg: "#0A84FF33", fg: "#64D2FF" },
  maintain: { bg: "#FFFFFF1A", fg: "#A1A1A6" },
};

/** The small "focus" or "maintain" pill after a pattern's name; normal is the default, so no pill. */
export const ModeTag = ({ mode }: { mode: Mode | undefined }) => {
  if (mode !== "focus" && mode !== "maintain") return null;
  return (
    <View className="rounded-full px-1.5 py-px" style={{ backgroundColor: TAG[mode].bg }}>
      <P className="text-[10px]" fontFamily="Rubik-Medium" style={{ color: TAG[mode].fg }}>
        {mode}
      </P>
    </View>
  );
};

const SHORT = "#FF9F0A";
const IN_RANGE = "#30D158";
// Too much isn't an error like too little, so over reads blue, not orange
const OVER = "#64D2FF";

// The parts of a why text as the card colours them; plain parts take the line's own colour
const TONE: Record<TextPart["tone"], { color?: string; semibold: boolean }> = {
  plain: { semibold: false },
  short: { color: SHORT, semibold: true },
  over: { color: OVER, semibold: true },
  range: { color: IN_RANGE, semibold: true },
  strong: { color: "#f2f2f7", semibold: true },
};

const Parts = ({ parts }: { parts: TextPart[] }) =>
  parts.map((part, i) =>
    part.tone === "plain" ? (
      part.text
    ) : (
      <P
        key={i}
        style={{ color: TONE[part.tone].color }}
        fontFamily={TONE[part.tone].semibold ? "Rubik-SemiBold" : "Rubik-Regular"}
      >
        {part.text}
      </P>
    )
  );

const BAR_W = 11;
const BAR_GAP = 5;
const CHART_H = 26;

/**
 * The 4 weeks before as small bars over the range's band, so the caption beside it can be seen at
 * a glance. Bars and band share one scale, with a little headroom above the taller of the two.
 */
// The range band's colours, the same as the week chart's: grey marks a maintain range
const MINI_BAND = {
  green: { fill: "#30D15826", edge: "#30D15899" },
  grey: { fill: "#FFFFFF14", edge: "#FFFFFF55" },
};

const MiniWeeks = ({
  weeks,
  min,
  max,
  mode,
}: {
  weeks: number[];
  min: number;
  max: number | null;
  mode: Mode;
}) => {
  const band = MINI_BAND[mode === "maintain" ? "grey" : "green"];
  const scale = Math.max(max ?? min * 1.5, ...weeks) * 1.15;
  const y = (v: number) => (v / scale) * CHART_H;
  // With no max the range is "at least", so the band runs to the top and has no top edge
  const top = max == null ? CHART_H : y(max);
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: weeks.length * BAR_W + (weeks.length - 1) * BAR_GAP,
        height: CHART_H,
        flexDirection: "row",
        alignItems: "flex-end",
        gap: BAR_GAP,
      }}
    >
      <View
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: y(min),
          height: top - y(min),
          backgroundColor: band.fill,
          borderColor: band.edge,
          borderBottomWidth: 1,
          borderTopWidth: max == null ? 0 : 1,
        }}
      />
      {weeks.map((w, i) => (
        <View
          key={i}
          style={{
            width: BAR_W,
            // A zero week keeps a stub, so it reads as a week with nothing rather than no week
            height: w > 0 ? Math.max(2, y(w)) : 2,
            borderTopLeftRadius: 2,
            borderTopRightRadius: 2,
            backgroundColor: w < min ? SHORT : max != null && w > max ? OVER : IN_RANGE,
          }}
        />
      ))}
    </View>
  );
};

/**
 * One pattern this week's plan leaves short or over: why, why the pattern matters, and an Add of a
 * named exercise to a routine (or a Remove of sets from one), whose pill opens the routine list
 * through `onChange`. ⋯ changes the pattern's mode through `onMore`.
 */
export const SuggestionCard = ({
  card,
  exercise,
  added,
  mode,
  goal,
  onAdd,
  onChange,
  onMore,
  onChangeExercise,
  detailed = true,
}: {
  card: Suggestion;
  exercise: ProgressExercise | undefined;
  added: boolean;
  mode: Mode;
  /** The goals as the why line names them (goalForWhy) */
  goal: string;
  onAdd: () => void;
  onChange: () => void;
  onMore: () => void;
  /** Opens the exercises to choose from; an add card with a choice only */
  onChangeExercise?: () => void;
  /** With the why line, the 4 weeks before and Why it matters; the short form has only the action */
  detailed?: boolean;
}) => {
  const [open, setOpen] = useState(false);
  const swap = swapText(card);
  const name = PATTERN_LABEL[card.pattern as Pattern] ?? card.pattern;
  const why = WHY_IT_MATTERS[card.pattern as Pattern];
  const range = targetOf(card.pattern, { [card.pattern]: card.mode });
  return (
    <View className="rounded-xl bg-[#232322] p-3.5">
      <View className="flex-row items-center gap-2">
        <View className="flex-1 flex-row items-center gap-1.5">
          <P
            className="shrink text-[14px] text-[#f2f2f7]"
            fontFamily="Rubik-Medium"
            numberOfLines={1}
          >
            {name} ·{" "}
            {card.planned > 0 || card.skipped
              ? [
                  num(card.sets),
                  ...(card.planned > 0 ? [`${num(card.planned)} planned`] : []),
                  ...(card.skipped ? [`${num(card.skipped)} skipped`] : []),
                ].join(" + ")
              : `${num(card.sets)} ${card.sets === 1 ? "set" : "sets"}`}
          </P>
          <ModeTag mode={mode} />
        </View>
        <P
          className="text-[14px]"
          fontFamily="Rubik-Medium"
          style={{ color: card.kind === "remove" ? OVER : SHORT }}
        >
          {card.kind === "remove" ? "+" : "−"}
          {card.gap}
        </P>
        <Pressable
          onPress={onMore}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={`Change ${name}'s mode`}
          className="size-[26px] items-center justify-center rounded-lg bg-[#3a3a39] active:opacity-70"
        >
          <Icon name="more" size={16} color="#E5E5E7" />
        </Pressable>
      </View>
      {detailed && (
        <>
          <P className="text-[13px] mt-1.5" style={{ color: "#e5e5e7" }}>
            <Parts parts={whyParts(card, goal)} />
          </P>
          <View className="flex-row items-center gap-2.5 mt-2">
            {range && <MiniWeeks weeks={card.weeks} min={range.min} max={range.max} mode={mode} />}
            <P className="flex-1 text-[11.5px]" style={{ color: "#a1a1a6" }}>
              <Parts parts={weeksCaption(card)} />
            </P>
          </View>
        </>
      )}
      {swap && <P className="text-[12px] mt-1.5 text-[#a1a1a6]">{swap}</P>}
      {detailed && why && (
        <>
          <Pressable
            onPress={() => setOpen(o => !o)}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityState={{ expanded: open }}
            className="self-start mt-2.5"
          >
            <P className="text-[12px]" style={{ color: "#64D2FF" }}>
              Why it matters {open ? "⌄" : "›"}
            </P>
          </Pressable>
          {open && (
            <View
              className="mt-1.5 pl-2"
              style={{ borderLeftWidth: 2, borderLeftColor: "#64D2FF" }}
            >
              <P className="text-[12px] text-[#c7c7cc]">
                {mode === "maintain" ? `${why} ${MAINTAIN_LINE}` : why}
              </P>
            </View>
          )}
        </>
      )}
      {card.exercise && card.routine && (
        <View className="flex-row items-center gap-2 mt-3 rounded-lg bg-[#2f2f2e] p-2">
          {exercise && (
            <ExerciseThumb
              exercise={{
                id: exercise.id,
                name: exercise.name,
                pattern: exercise.pattern,
                image: exercise.image ?? null,
              }}
            />
          )}
          <View className="flex-1">
            <P className="text-[13px] text-[#f2f2f7]" fontFamily="Rubik-Medium">
              {addText(card)}
            </P>
            <View className="flex-row flex-wrap items-center gap-x-1.5 gap-y-1 mt-1">
              {onChangeExercise && card.kind === "add" && (card.options?.length ?? 0) > 1 && (
                <Pressable
                  onPress={onChangeExercise}
                  hitSlop={6}
                  accessibilityRole="button"
                  accessibilityLabel={`${card.exercise.name}. Change exercise`}
                  className="flex-row items-center gap-1 rounded-full bg-[#3a3a39] px-2 py-0.5 active:opacity-70"
                >
                  <P className="text-[12px] text-[#e5e5e7]">Exercise</P>
                  <Icon name="chevron-down" size={12} color="#E5E5E7" />
                </Pressable>
              )}
              <Pressable
                onPress={onChange}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel={`${routineText(card)}. Change routine`}
                className="flex-row items-center gap-1 rounded-full bg-[#3a3a39] px-2 py-0.5 active:opacity-70"
              >
                <View
                  className="size-2 rounded-full"
                  style={{ backgroundColor: card.routine.color }}
                />
                <P className="text-[12px] text-[#e5e5e7]" numberOfLines={1}>
                  {routineText(card)}
                </P>
                <Icon name="chevron-down" size={12} color="#E5E5E7" />
              </Pressable>
              {card.exercise.lastDone && (
                <P className="text-[12px] text-[#8e8e93]">
                  did it {format(new Date(card.exercise.lastDone), "d MMM")}
                </P>
              )}
            </View>
          </View>
          {added ? (
            <View className="flex-row items-center gap-1">
              <Icon name="check" size={14} color="#30D158" />
              <P className="text-[13px] text-[#30D158]">
                {card.kind === "remove" ? "Removed" : "Added"}
              </P>
            </View>
          ) : (
            <RealButton
              title={card.kind === "remove" ? "Remove" : "Add"}
              variant={card.kind === "remove" ? "neutral" : "primary"}
              size="pillSm"
              onPress={onAdd}
              accessibilityLabel={actionText(card)}
            />
          )}
        </View>
      )}
    </View>
  );
};
