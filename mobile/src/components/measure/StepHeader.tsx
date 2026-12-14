import React from "react";
import { Pressable, View } from "react-native";
import { P } from "../P";
import { Icon } from "../ui/Icon";

const DONE = "#0A84FF";
const TODO = "#333333";

/** The measure flow's header: ✕ on the first step, ‹ after it, the title, "2 / 5" and the step bar */
export const StepHeader = ({
  title,
  step,
  count,
  onBack,
}: {
  title: string;
  /** 1-based */
  step: number;
  count: number;
  onBack: () => void;
}) => {
  const first = step === 1;
  return (
    <View className="px-5 pt-4 pb-3 gap-3">
      <View className="flex-row items-center gap-3">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={first ? "Close" : "Back"}
          onPress={onBack}
          className="items-center justify-center rounded-full size-11 bg-[#2c2c2b] active:opacity-60"
        >
          <Icon name={first ? "close" : "chevron-left"} size={20} color="#E5E5E7" />
        </Pressable>
        <P
          className="flex-1 text-[17px] text-center"
          fontFamily="Rubik-SemiBold"
          numberOfLines={1}
          accessibilityRole="header"
        >
          {title}
        </P>
        <P
          className="min-w-11 text-right text-[15px] text-[#8e8e93]"
          style={{ fontVariant: ["tabular-nums"] }}
          accessibilityLabel={`Step ${step} of ${count}`}
        >
          {`${step} / ${count}`}
        </P>
      </View>
      <View className="flex-row gap-1.5">
        {Array.from({ length: count }, (_, i) => (
          <View
            key={i}
            className="flex-1 h-1 rounded-full"
            style={{ backgroundColor: i < step ? DONE : TODO }}
          />
        ))}
      </View>
    </View>
  );
};
