import React, { useState } from "react";
import { View } from "react-native";
import Svg, { G, Rect, Text as SvgText } from "react-native-svg";
import { DIGITS, type Digit } from "../../db/types";
import { DIGIT_LABEL } from "../../workout/labels";
import type { FingerPick, PainSide } from "../../workout/setTags";
import { PAIN_COLOR } from "../exercises/BodyMap";
import { P } from "../P";
import { RealButton } from "../ui/RealButton";
import { RealChip } from "../ui/RealChip";
import { Sheet } from "../ui/Sheet";
import { SlidingTabs } from "../ui/SlidingTabs";

const OFF = "#4a4a49";
const W = 220;
const H = 220;
const MIRROR = `translate(${W} 0) scale(-1 1)`;

/**
 * A left hand, thumb on the left: the palm, four fingers standing on it and the thumb angled out
 * from the palm's lower side. The right hand is the same drawing mirrored.
 */
const PALM = { x: 60, y: 110, width: 100, height: 90, rx: 22 };
const FINGERS: Record<Exclude<Digit, "thumb">, { x: number; y: number; width: number }> = {
  index: { x: 62, y: 46, width: 22 },
  middle: { x: 88, y: 28, width: 22 },
  ring: { x: 114, y: 40, width: 22 },
  little: { x: 140, y: 66, width: 18 },
};
const THUMB = { x: 54, y: 110, width: 24, height: 66, rotate: "rotate(-38 66 176)" };
/** Where each finger's small label sits on the left hand: above its tip */
const LABEL_AT: Record<Digit, { x: number; y: number }> = {
  thumb: { x: 22, y: 110 },
  ...(Object.fromEntries(
    Object.entries(FINGERS).map(([d, f]) => [d, { x: f.x + f.width / 2, y: f.y - 8 }])
  ) as Record<Exclude<Digit, "thumb">, { x: number; y: number }>),
};

/** One hand with five tappable fingers; a picked one fills red */
const Hand = ({
  side,
  picked,
  onToggle,
}: {
  side: PainSide;
  picked: Digit[];
  onToggle: (digit: Digit) => void;
}) => {
  const mirrored = side === "right";
  const fill = (d: Digit) => (picked.includes(d) ? PAIN_COLOR : OFF);
  return (
    <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`}>
      <G transform={mirrored ? MIRROR : undefined}>
        <Rect {...PALM} fill="#3a3a39" />
        {(Object.keys(FINGERS) as (keyof typeof FINGERS)[]).map(d => {
          const f = FINGERS[d];
          return (
            <Rect
              key={d}
              x={f.x}
              y={f.y}
              width={f.width}
              // Down into the palm, so the finger stands on it
              height={PALM.y + 20 - f.y}
              rx={f.width / 2}
              fill={fill(d)}
              onPress={() => onToggle(d)}
            />
          );
        })}
        <Rect
          x={THUMB.x}
          y={THUMB.y}
          width={THUMB.width}
          height={THUMB.height}
          rx={THUMB.width / 2}
          transform={THUMB.rotate}
          fill={fill("thumb")}
          onPress={() => onToggle("thumb")}
        />
      </G>
      {/* Outside the mirror, so the words read the right way round */}
      {DIGITS.map(d => {
        const at = LABEL_AT[d];
        return (
          <SvgText
            key={d}
            x={mirrored ? W - at.x : at.x}
            y={at.y}
            fontSize={11}
            fill="#8e8e93"
            textAnchor="middle"
          >
            {DIGIT_LABEL[d]}
          </SvgText>
        );
      })}
    </Svg>
  );
};

const HANDS: PainSide[] = ["left", "right"];

/**
 * "Which fingers?": the Fingers dot tapped while picking pain opens this over the picker. Each
 * hand's fingers are picked on a drawing or with chips; Done hands back each hand that changed
 * (none picked clears that hand). All five is the whole hand, as a plain Fingers tap used to be.
 */
export const FingerSheet = ({
  side,
  initial,
  onDone,
  onClose,
}: {
  /** The hand whose dot was tapped: the tab it opens on */
  side: PainSide;
  /** Each hand's fingers already picked */
  initial: Record<PainSide, Digit[]>;
  onDone: (picks: FingerPick[]) => void;
  onClose: () => void;
}) => {
  const [hand, setHand] = useState<PainSide>(side);
  const [picked, setPicked] = useState(initial);
  const digits = picked[hand];
  const all = digits.length === DIGITS.length;
  const set = (next: Digit[]) =>
    setPicked(p => ({ ...p, [hand]: DIGITS.filter(d => next.includes(d)) }));
  const toggle = (d: Digit) =>
    set(digits.includes(d) ? digits.filter(x => x !== d) : [...digits, d]);

  const done = () =>
    onDone(
      HANDS.filter(h => picked[h].join() !== initial[h].join()).map(h => ({
        side: h,
        digits: picked[h],
      }))
    );

  return (
    <Sheet visible onClose={onClose}>
      <View className="gap-4">
        <View className="gap-1">
          <P className="text-xl" fontFamily="Rubik-SemiBold">
            Which fingers?
          </P>
          <P className="text-[13px] text-[#8e8e93]">Tap one or more</P>
        </View>
        <SlidingTabs
          options={[
            { value: "left", label: "Left hand" },
            { value: "right", label: "Right hand" },
          ]}
          value={hand}
          onChange={setHand}
          fontSize={13}
        />
        <View className="rounded-2xl bg-[#1b1b1a] py-3">
          <Hand side={hand} picked={digits} onToggle={toggle} />
        </View>
        <View className="flex-row flex-wrap gap-2">
          {DIGITS.map(d => (
            <RealChip
              key={d}
              label={DIGIT_LABEL[d]}
              selected={digits.includes(d)}
              onPress={() => toggle(d)}
            />
          ))}
          <RealChip label="All" selected={all} onPress={() => set(all ? [] : [...DIGITS])} />
        </View>
        <RealButton variant="primary" title="Done" onPress={done} />
      </View>
    </Sheet>
  );
};
