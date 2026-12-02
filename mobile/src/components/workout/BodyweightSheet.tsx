import React, { useState } from "react";
import { TextInput, View } from "react-native";
import Animated from "react-native-reanimated";
import { inputTextStyle } from "../calendar/addSheet/ColorSwatches";
import { P } from "../P";
import { toNumber } from "../ui/Field";
import { RealButton } from "../ui/RealButton";
import { useStepNudge } from "../ui/RollingNumber";
import { Sheet } from "../ui/Sheet";
import { StepButton } from "../ui/StepButton";

const STEP = 0.1;
const FALLBACK_KG = 70;
const round1 = (n: number) => Math.round(n * 10) / 10;

/**
 * The workout's bodyweight: clothed and mid-training, so it stays apart from morning weigh-ins.
 * Tap the number to type it, or step with − / + (0.1 kg, repeating while held).
 */
export const BodyweightSheet = ({
  initial,
  onSave,
  onClose,
}: {
  initial: number | null;
  onSave: (kg: number) => void;
  onClose: () => void;
}) => {
  const [text, setText] = useState(() => round1(initial ?? FALLBACK_KG).toFixed(1));
  const parsed = toNumber(text);
  const kg = parsed != null && parsed > 0 ? round1(parsed) : null;

  const { style: nudgeStyle, nudge } = useStepNudge();
  const step = (delta: number) => {
    nudge(delta > 0 ? 1 : -1);
    setText(t => Math.max(0, round1((toNumber(t) ?? FALLBACK_KG) + delta)).toFixed(1));
  };

  return (
    <Sheet visible onClose={onClose}>
      <P className="text-xl" fontFamily="Rubik-SemiBold">
        Bodyweight
      </P>
      <View className="flex-row items-center justify-between py-2">
        <StepButton icon="remove" label="0.1 kg less" size={56} onStep={() => step(-STEP)} />
        <View className="flex-row items-baseline flex-1 justify-center gap-1.5">
          <Animated.View style={nudgeStyle}>
            <TextInput
              accessibilityLabel="Bodyweight in kg"
              keyboardType="decimal-pad"
              selectTextOnFocus
              value={text}
              onChangeText={setText}
              onEndEditing={() => kg != null && setText(kg.toFixed(1))}
              className="text-[56px] text-white text-center min-w-[120px]"
              style={[
                inputTextStyle,
                {
                  fontFamily: "Rubik-ExtraBold",
                  fontVariant: ["tabular-nums"],
                  lineHeight: 64,
                  height: 64,
                },
              ]}
            />
          </Animated.View>
          <P className="text-xl text-[#a1a1a6]" fontFamily="Rubik-Medium">
            kg
          </P>
        </View>
        <StepButton icon="add" label="0.1 kg more" size={56} onStep={() => step(STEP)} />
      </View>
      <P className="text-center text-[15px] text-[#a1a1a6]">With clothes, during training</P>
      <RealButton title="Save" disabled={kg == null} onPress={() => kg != null && onSave(kg)} />
    </Sheet>
  );
};
