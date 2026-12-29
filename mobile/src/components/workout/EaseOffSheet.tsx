import React, { useState } from "react";
import { Pressable, View } from "react-native";
import {
  easeCopy,
  easierText,
  extraRestText,
  type EaseOff,
  type OtherChoice,
} from "../../workout/easeOff";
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

export type EaseChoice = {
  rest: boolean;
  move: boolean;
  lighter: boolean;
  /** Per other exercise (weId): easier, skip or as is */
  others: Record<string, OtherChoice>;
};

const OTHER_CHOICES: { key: OtherChoice; label: string }[] = [
  { key: "easier", label: "Easier" },
  { key: "skip", label: "Skip" },
  { key: "asis", label: "As is" },
];

/** A section label: "ALSO LOADS YOUR LOWER BACK" */
const Label = ({ children }: { children: string }) => (
  <P className="mt-2 text-[12px] tracking-wider text-[#8e8e93]" fontFamily="Rubik-Bold">
    {children.toUpperCase()}
  </P>
);

/** An exercise that loads the spot, with Easier / Skip / As is */
const OtherRow = ({
  name,
  detail,
  value,
  onChange,
}: {
  name: string;
  detail: string;
  value: OtherChoice;
  onChange: (v: OtherChoice) => void;
}) => (
  <View className="flex-row items-center gap-3 py-2">
    <View className="flex-1">
      <P className="text-[16px]" fontFamily="Rubik-SemiBold">
        {name}
      </P>
      <P className="text-[14px] text-[#a1a1a6]">
        {value === "easier" ? detail : value === "skip" ? "Skipped today" : "As planned"}
      </P>
    </View>
    <View className="flex-row rounded-[10px] bg-[#1c1c1e] p-[3px]">
      {OTHER_CHOICES.map(c => {
        const on = c.key === value;
        return (
          <Pressable
            key={c.key}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            accessibilityLabel={`${name}: ${c.label}`}
            onPress={() => onChange(c.key)}
            className="rounded-[8px] px-2.5 py-1.5"
            style={{ backgroundColor: on ? ORANGE : "transparent" }}
          >
            <P
              className="text-[13px]"
              fontFamily="Rubik-Bold"
              style={{ color: on ? "#1c1c1c" : "#a1a1a6" }}
            >
              {c.label}
            </P>
          </Pressable>
        );
      })}
    </View>
  </View>
);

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
 * Opens when milder pain (1–6) is logged on a set (workout/easeOff): "<Spot> hurt just now". The
 * sore exercise's sets left go lighter and after the others, the exercises still to do that load
 * the spot go easier, are skipped (keeping the spot) or stay as is, and rest gets longer; or keep
 * going. Pain of 7 or more opens StopTrainingSheet instead.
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
  const spot = painSpotLabel(ease.entry);
  const [choice, setChoice] = useState<EaseChoice>({
    rest: ease.defaults.rest && !!ease.rest,
    move: ease.defaults.move && !!ease.move,
    lighter: ease.defaults.lighter && !!ease.lighter,
    others: Object.fromEntries(ease.others.map(o => [o.weId, "easier" as OtherChoice])),
  });
  const toggle = (key: "rest" | "move" | "lighter") => setChoice(c => ({ ...c, [key]: !c[key] }));
  const pick = (weId: string, v: OtherChoice) =>
    setChoice(c => ({ ...c, others: { ...c.others, [weId]: v } }));
  // With every other exercise skipped, resting longer between their sets has nothing to act on
  const restLeft = ease.setsLeft > 0 || ease.others.some(o => choice.others[o.weId] !== "skip");
  const any =
    (choice.rest && restLeft) ||
    choice.move ||
    choice.lighter ||
    Object.values(choice.others).some(v => v !== "asis");
  const sub = ease.others.length
    ? `on ${ease.name}. Go easy on what loads it for the rest of today.`
    : `on ${ease.name}. ${easeCopy(ease.entry)}`;
  return (
    <Sheet visible onClose={onKeepGoing}>
      <View className="gap-2">
        <P className="text-2xl" fontFamily="Rubik-SemiBold">
          {cap(spot)} hurt just now
        </P>
        <View className="flex-row flex-wrap items-center gap-x-2 gap-y-1">
          <View className="rounded-lg px-2 py-0.5" style={{ backgroundColor: info.color }}>
            <P className="text-[13px] text-[#1c1c1c]" fontFamily="Rubik-Bold">
              Pain {ease.entry.score}
            </P>
          </View>
          <P className="flex-shrink text-[15px] text-[#a1a1a6]">{sub}</P>
        </View>
      </View>
      <View>
        {(ease.lighter || ease.move) && <Label>{ease.name}</Label>}
        {ease.lighter && (
          <Row
            ticked={choice.lighter}
            title="Lighter sets left"
            detail={ease.lighter.text}
            onPress={() => toggle("lighter")}
          />
        )}
        {ease.move && (
          <Row
            ticked={choice.move}
            title="Do it after the others"
            detail={ease.move.text}
            onPress={() => toggle("move")}
          />
        )}
        {ease.others.length > 0 && <Label>{`Also loads your ${spot}`}</Label>}
        {ease.others.map(o => (
          <OtherRow
            key={o.weId}
            name={o.name}
            detail={easierText(o)}
            value={choice.others[o.weId]}
            onChange={v => pick(o.weId, v)}
          />
        ))}
        {ease.rest && restLeft && (
          <Row
            ticked={choice.rest}
            title="Rest longer"
            detail={`${extraRestText(ease.rest.extraSec)} between sets`}
            onPress={() => toggle("rest")}
          />
        )}
      </View>
      <RealButton
        variant="success"
        title="Ease off"
        disabled={!any}
        onPress={() => onEase({ ...choice, rest: choice.rest && restLeft })}
      />
      <RealButton variant="neutral" title="Keep going as planned" onPress={onKeepGoing} />
    </Sheet>
  );
};
