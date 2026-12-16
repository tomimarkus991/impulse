import React, { useRef, useState } from "react";
import { TextInput, TextInputInstance, View } from "react-native";
import { parseKg } from "../../measure/display";
import { keyPhrase } from "../../measure/flow";
import { siteOf, sidesOf, type Side, type SiteKey } from "../../measure/sites";
import { inputTextStyle } from "../calendar/addSheet/ColorSwatches";
import { P } from "../P";
import { RealButton } from "../ui/RealButton";
import { MeasureFigure } from "./MeasureFigure";
import { StepBody, useRevealOnFocus } from "./StepBody";

const CM_MIN = 5;
const CM_MAX = 250;
const FLEX = { text: "#F5C542", bg: "#3a2a0f" };
const RELAX = { text: "#a1a1a6", bg: "#2c2c2b" };
const SIDE_LABEL: Record<Side, string | null> = { left: "Left", right: "Right", none: null };

const CmField = ({
  side,
  text,
  last,
  inputRef,
  hasNext,
  onChange,
  onSubmit,
}: {
  side: Side;
  text: string;
  last: number | null;
  inputRef: (input: TextInputInstance | null) => void;
  /** Another field follows: the keyboard key says Next and moves there */
  hasNext: boolean;
  onChange: (t: string) => void;
  onSubmit: () => void;
}) => {
  const label = SIDE_LABEL[side];
  const reveal = useRevealOnFocus();
  return (
    <View className="h-[52px] flex-row items-center gap-3 rounded-[14px] bg-[#2c2c2b] px-4">
      {label && (
        <P className="w-12 text-[15px] text-[#a1a1a6]" fontFamily="Rubik-Medium">
          {label}
        </P>
      )}
      <TextInput
        accessibilityLabel={`${label ?? "Measurement"} in cm`}
        keyboardType="decimal-pad"
        selectTextOnFocus
        placeholder="0.0"
        placeholderTextColor="#5a5a59"
        cursorColor="#fff"
        ref={inputRef}
        value={text}
        onChangeText={onChange}
        returnKeyType={hasNext ? "next" : "done"}
        submitBehavior={hasNext ? "submit" : "blurAndSubmit"}
        onSubmitEditing={onSubmit}
        onFocus={reveal}
        className="flex-1 text-[22px] text-white"
        style={[inputTextStyle, { fontFamily: "Rubik-Medium", fontVariant: ["tabular-nums"] }]}
      />
      <P className="text-[15px] text-[#a1a1a6]">cm</P>
      {last != null && (
        <P
          className="text-[15px] text-[#8e8e93]"
          style={{ fontVariant: ["tabular-nums"] }}
          accessibilityLabel={`Last time ${last.toFixed(1)}`}
        >
          {last.toFixed(1)}
        </P>
      )}
    </View>
  );
};

/**
 * Step 4, once per site: the zoomed figure with the tape where it goes, Flex or Relax, the
 * instruction, and a cm field per side. The grey number is the last non-pumped value; on pass 2
 * the fields start empty so the first numbers don't steer the second.
 */
export const SiteStep = ({
  site: key,
  initial,
  last,
  onChange,
  onSkip,
  onNext,
}: {
  site: SiteKey;
  /** This pass's readings so far (after Back), by side */
  initial: Partial<Record<Side, number | null>>;
  last: Partial<Record<Side, number | null>>;
  onChange: (side: Side, cm: number | null) => void;
  onSkip: () => void;
  onNext: () => void;
}) => {
  const site = siteOf(key);
  const sides = sidesOf(key);
  // The figure fills the frame, so its zoom is widened to the frame's shape once it is measured
  const [frameWidth, setFrameWidth] = useState(0);
  const [texts, setTexts] = useState<Partial<Record<Side, string>>>(() =>
    Object.fromEntries(sides.map(s => [s, initial[s]?.toFixed(1) ?? ""]))
  );
  const type = (side: Side, t: string) => {
    setTexts(prev => ({ ...prev, [side]: t }));
    onChange(side, parseKg(t, CM_MIN, CM_MAX));
  };
  const filled = sides.filter(s => (texts[s] ?? "").trim() !== "");
  const inputs = useRef<Partial<Record<Side, TextInputInstance | null>>>({});
  // Next with a side still empty goes to that field first; pressed again, it moves on (one side only)
  const [askedEmpty, setAskedEmpty] = useState(false);
  const next = () => {
    const empty = sides.find(s => (texts[s] ?? "").trim() === "");
    if (empty && !askedEmpty) {
      setAskedEmpty(true);
      inputs.current[empty]?.focus();
      return;
    }
    onNext();
  };
  // A typed value out of range or not a number holds Next; an empty side is just not measured
  const valid = filled.every(s => parseKg(texts[s] ?? "", CM_MIN, CM_MAX) != null);
  const flex = site.state === "flexed";
  const pill = flex ? FLEX : RELAX;
  const [before, bold, after] = keyPhrase(site.instruction);

  return (
    <StepBody
      buttons={
        <View className="flex-row gap-3">
          <RealButton className="flex-1" variant="neutral" title="Skip" onPress={onSkip} />
          <RealButton
            className="flex-1"
            title="Next"
            disabled={filled.length === 0 || !valid}
            onPress={next}
          />
        </View>
      }
    >
      <View
        className="h-[220px] rounded-[18px] bg-[#1c1c1b] items-center justify-center overflow-hidden"
        onLayout={e => setFrameWidth(e.nativeEvent.layout.width)}
      >
        {frameWidth > 0 && <MeasureFigure mode="site" height={220} width={frameWidth} site={key} />}
      </View>
      <View className="flex-row">
        <View
          className="flex-row items-center gap-1.5 rounded-full px-3 py-1"
          style={{ backgroundColor: pill.bg }}
        >
          <View className="size-2 rounded-full" style={{ backgroundColor: pill.text }} />
          <P className="text-[14px]" fontFamily="Rubik-SemiBold" style={{ color: pill.text }}>
            {flex ? "Flex" : "Relax"}
          </P>
        </View>
      </View>
      <P className="text-[16px] text-[#E5E5E7] leading-6">
        {before}
        <P className="text-[16px] text-white" fontFamily="Rubik-SemiBold">
          {bold}
        </P>
        {after}
      </P>
      <View className="gap-2.5">
        {sides.map((side, i) => (
          <CmField
            key={side}
            side={side}
            text={texts[side] ?? ""}
            last={last[side] ?? null}
            inputRef={input => {
              inputs.current[side] = input;
            }}
            hasNext={i < sides.length - 1}
            onChange={t => type(side, t)}
            onSubmit={() => inputs.current[sides[i + 1]]?.focus()}
          />
        ))}
      </View>
    </StepBody>
  );
};
