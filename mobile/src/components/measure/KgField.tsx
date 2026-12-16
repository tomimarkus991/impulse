import React, { useEffect, useState } from "react";
import { TextInput, View } from "react-native";
import { KG_MAX, KG_MIN, parseKg, stepKg } from "../../measure/display";
import { inputTextStyle } from "../calendar/addSheet/ColorSwatches";
import { P } from "../P";
import { RealButton } from "../ui/RealButton";
import { useRepeatPress } from "../ui/StepButton";
import { useRevealOnFocus } from "./StepBody";

const STEP = 0.1;

/**
 * A kg field with − / + (0.1 kg a tap, repeating while held). Typing reports the value as it goes, or null while it is
 * empty or out of range, so the caller can turn Save off.
 */
export const KgField = ({
  value,
  onChange,
  min = KG_MIN,
  max = KG_MAX,
}: {
  value: number | null;
  onChange: (kg: number | null) => void;
  min?: number;
  max?: number;
}) => {
  const [text, setText] = useState(value?.toFixed(1) ?? "");
  const reveal = useRevealOnFocus();
  // Steps (and a prefill arriving late) change the value from outside; half-typed text like
  // "78." already stands for that value, so it stays as typed
  useEffect(() => {
    if (parseKg(text, min, max) !== value) setText(value?.toFixed(1) ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const type = (t: string) => {
    setText(t);
    onChange(parseKg(t, min, max));
  };
  const step = (delta: number) => onChange(stepKg(value, delta, min, max));
  // useRepeatPress reads step through a ref, so a held button steps from the latest value
  const less = useRepeatPress(() => step(-STEP));
  const more = useRepeatPress(() => step(STEP));

  return (
    <View className="flex-row items-center gap-2">
      <RealButton variant="neutral" icon="remove" accessibilityLabel="0.1 kg less" {...less} />
      <View className="flex-1 h-[52px] flex-row items-center justify-center gap-1.5 rounded-[14px] bg-[#2c2c2b] px-4">
        <TextInput
          accessibilityLabel="Weight in kg"
          keyboardType="decimal-pad"
          selectTextOnFocus
          placeholder="0.0"
          placeholderTextColor="#8e8e93"
          cursorColor="#fff"
          value={text}
          onChangeText={type}
          onFocus={reveal}
          onEndEditing={() => setText(value?.toFixed(1) ?? "")}
          className="text-[22px] text-white text-center min-w-[64px]"
          style={[inputTextStyle, { fontFamily: "Rubik-Medium", fontVariant: ["tabular-nums"] }]}
        />
        <P className="text-[17px] text-[#a1a1a6]" fontFamily="Rubik-Medium">
          kg
        </P>
      </View>
      <RealButton variant="neutral" icon="add" accessibilityLabel="0.1 kg more" {...more} />
    </View>
  );
};
