import React from "react";
import { Pressable, View } from "react-native";
import type { Section } from "../../db/types";
import { SECTION_LABEL, SECTIONS } from "../../workout/labels";
import { P } from "../P";
import { RealButton } from "../ui/RealButton";
import { SECTION_COLOR } from "../workout/SectionTimesCard";

/** What each section is for, on an empty preset's guide card; `add` is its button */
export const GUIDE_CARD: Record<Section, { title: string; body: string; add: string }> = {
  warmup: {
    title: "5–10 min to get warm",
    body: "Light moves for the joints you'll use. Add your Main moves first and a ready warm-up for them shows up here.",
    add: "Add warm-up",
  },
  main: {
    title: "The moves you're getting better at",
    body: "2–4 exercises, 3 hard sets each.",
    add: "Add exercise",
  },
  accessory: {
    title: "Extras at the end",
    body: "Smaller work like core, grip or arms. Optional, skip it on short days.",
    add: "Add accessory",
  },
};

/** White on Warm-up's orange is hard to read: its button takes dark text */
const BUTTON_TEXT: Partial<Record<Section, string>> = { warmup: "#121212" };

/** "extras at the end": a card's title as the slim row's tail */
const slimHint = (section: Section) =>
  GUIDE_CARD[section].title[0].toLowerCase() + GUIDE_CARD[section].title.slice(1);

/** A section header as the preset page draws it: a dot, the label and a hairline, in its colour */
const GuideHeader = ({ section }: { section: Section }) => (
  <View className="flex-row items-center gap-2 pt-3">
    <View
      className="w-[7px] h-[7px] rounded-full"
      style={{ backgroundColor: SECTION_COLOR[section] }}
    />
    <P
      className="text-[13px] uppercase tracking-wider"
      fontFamily="Rubik-SemiBold"
      style={{ color: SECTION_COLOR[section] }}
      accessibilityRole="header"
    >
      {SECTION_LABEL[section]}
    </P>
    <View className="flex-1 h-px opacity-30" style={{ backgroundColor: SECTION_COLOR[section] }} />
  </View>
);

/**
 * An empty preset's three sections, each with a dashed card that says what goes in it and a button
 * that opens the picker for it. It draws its own headers: the page skips empty sections.
 */
export const SectionGuide = ({ onAdd }: { onAdd: (section: Section) => void }) => (
  <View className="gap-3">
    {SECTIONS.map(section => {
      const card = GUIDE_CARD[section];
      const color = SECTION_COLOR[section];
      return (
        <View key={section} className="gap-3">
          <GuideHeader section={section} />
          <View
            className="gap-1 p-4 rounded-2xl bg-[#1c1c1e]"
            style={{ borderWidth: 1.5, borderStyle: "dashed", borderColor: `${color}80` }}
          >
            <P className="text-[16px]" fontFamily="Rubik-Medium">
              {card.title}
            </P>
            <P className="text-[14px] text-[#a1a1a6]">{card.body}</P>
            <RealButton
              title={card.add}
              accessibilityLabel={card.add}
              icon="add"
              size="pillSm"
              color={color}
              textColor={BUTTON_TEXT[section]}
              onPress={() => onAdd(section)}
              className="self-start mt-2"
            />
          </View>
        </View>
      );
    })}
  </View>
);

/** While the guide runs, an empty Main or Accessory section: "＋ Add accessory · extras at the end" */
export const SlimAddRow = ({
  section,
  onPress,
}: {
  section: Exclude<Section, "warmup">;
  onPress: () => void;
}) => {
  const color = SECTION_COLOR[section];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${GUIDE_CARD[section].add}, ${slimHint(section)}`}
      onPress={onPress}
      className="items-center px-4 py-3 rounded-2xl active:opacity-70"
      style={{ borderWidth: 1.5, borderStyle: "dashed", borderColor: `${color}80` }}
    >
      <P className="text-[15px]" fontFamily="Rubik-Medium" style={{ color }} numberOfLines={1}>
        {`＋ ${GUIDE_CARD[section].add}`}
        <P className="text-[14px] text-[#8e8e93]">{` · ${slimHint(section)}`}</P>
      </P>
    </Pressable>
  );
};
