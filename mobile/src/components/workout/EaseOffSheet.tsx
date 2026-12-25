import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { easeCopy, extraRestText, type EaseOff } from "../../workout/easeOff";
import { painInfo } from "../../workout/pain";
import { painSpotLabel } from "../../workout/setTags";
import { P } from "../P";
import { Icon } from "../ui/Icon";
import { Lip } from "../ui/Lip";
import { RealButton } from "../ui/RealButton";
import { Sheet } from "../ui/Sheet";

const ORANGE = "#FF9F0A";
const ORANGE_LIP = "#b86f00";
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export type EaseChoice = { rest: boolean; move: boolean; lighter: boolean };

/** One tickable row: a lipped box, then its title and what it does */
const Row = ({
  ticked,
  title,
  detail,
  onPress,
}: {
  ticked: boolean;
  title: string;
  detail: string;
  onPress: () => void;
}) => (
  <Pressable
    accessibilityRole="checkbox"
    accessibilityState={{ checked: ticked }}
    accessibilityLabel={`${title}. ${detail}`}
    onPress={onPress}
    className="flex-row items-center gap-3 py-2"
  >
    {({ pressed }) => (
      <>
        <Lip
          pressed={pressed}
          lip={3}
          sink={2}
          radius={8}
          height={28}
          width={26}
          color={ticked ? ORANGE : "#3a3a39"}
          lipColor={ticked ? ORANGE_LIP : "#1f1f1e"}
          faceClassName="items-center justify-center"
        >
          {ticked && <Icon name="check" size={18} color="#1c1c1c" />}
        </Lip>
        <View className="flex-1">
          <P className="text-[16px]" fontFamily="Rubik-SemiBold">
            {title}
          </P>
          <P className="text-[14px] text-[#a1a1a6]">{detail}</P>
        </View>
      </>
    )}
  </Pressable>
);

/**
 * Opens when milder pain (1–6) is logged on a set (workout/easeOff): rest longer, do the other
 * exercises first and go lighter, ticked by the score, or keep going. Pain of 7 or more opens
 * StopTrainingSheet instead.
 */
export const EaseOffSheet = ({
  ease,
  onEase,
  onKeepGoing,
}: {
  ease: EaseOff;
  onEase: (choice: EaseChoice) => void;
  onKeepGoing: () => void;
}) => {
  const info = painInfo(ease.entry.score);
  const [choice, setChoice] = useState<EaseChoice>({
    rest: ease.defaults.rest && !!ease.rest,
    move: ease.defaults.move && !!ease.move,
    lighter: ease.defaults.lighter && !!ease.lighter,
  });
  const toggle = (key: keyof EaseChoice) => setChoice(c => ({ ...c, [key]: !c[key] }));
  const any = choice.rest || choice.move || choice.lighter;
  return (
    <Sheet visible onClose={onKeepGoing}>
      <View className="gap-2">
        <View className="self-start rounded-lg px-2 py-1" style={{ backgroundColor: info.color }}>
          <P className="text-[13px] text-[#1c1c1c]" fontFamily="Rubik-Bold">
            {cap(painSpotLabel(ease.entry))} · {ease.entry.score}/10
          </P>
        </View>
        <P className="text-2xl" fontFamily="Rubik-SemiBold">
          Ease off for today?
        </P>
        <P className="text-[15px] text-[#a1a1a6]">{easeCopy(ease.entry)}</P>
      </View>
      <View>
        {ease.rest && (
          <Row
            ticked={choice.rest}
            title="Rest longer"
            detail={`${extraRestText(ease.rest.extraSec)} between ${ease.name}'s sets`}
            onPress={() => toggle("rest")}
          />
        )}
        {ease.move && (
          <Row
            ticked={choice.move}
            title="Do accessories first"
            detail={ease.move.text}
            onPress={() => toggle("move")}
          />
        )}
        {ease.lighter && (
          <Row
            ticked={choice.lighter}
            title="Lighter sets"
            detail={ease.lighter.text}
            onPress={() => toggle("lighter")}
          />
        )}
      </View>
      <RealButton color={ORANGE} title="Ease off" disabled={!any} onPress={() => onEase(choice)} />
      <RealButton variant="neutral" title="Keep going" onPress={onKeepGoing} />
    </Sheet>
  );
};
