import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { setTimedStep, timedStep } from "../../settings/timedStep";
import { TIME_STEPS, type TimeStep } from "../../workout/timedStep";
import { P } from "../P";
import { RealButton } from "../ui/RealButton";

/**
 * A timed card's − / + beside + Set: moves the sets not done yet, today and in the routine, by the
 * step in the middle. Tapping the step opens 5 / 10 / 15 / 60 s; the pick is kept on this phone.
 */
export const TimeStepper = ({
  name,
  onShift,
}: {
  name: string;
  onShift: (delta: number) => void;
}) => {
  const [step, setStep] = useState<TimeStep>(timedStep);
  const [open, setOpen] = useState(false);
  const pick = (s: TimeStep) => {
    setStep(s);
    setTimedStep(s);
    setOpen(false);
  };
  return (
    <View className="items-end gap-2">
      <View className="flex-row items-center gap-1.5">
        <RealButton
          variant="neutral"
          size="pillSm"
          icon="remove"
          accessibilityLabel={`${step} seconds less on ${name}`}
          onPress={() => onShift(-step)}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Step ${step} seconds, change`}
          accessibilityState={{ expanded: open }}
          onPress={() => setOpen(o => !o)}
          hitSlop={4}
          className="h-9 min-w-[48px] items-center justify-center rounded-[10px] border border-[#48484a] px-1.5 active:opacity-60"
        >
          <P className="text-[14px]" fontFamily="Rubik-SemiBold">{`${step} s`}</P>
        </Pressable>
        <RealButton
          variant="neutral"
          size="pillSm"
          icon="add"
          accessibilityLabel={`${step} seconds more on ${name}`}
          onPress={() => onShift(step)}
        />
      </View>
      {open && (
        <View className="flex-row gap-1.5">
          {TIME_STEPS.map(s => (
            <Pressable
              key={s}
              accessibilityRole="radio"
              accessibilityState={{ selected: s === step }}
              onPress={() => pick(s)}
              className={`h-9 items-center justify-center rounded-[10px] border px-2.5 active:opacity-60 ${
                s === step ? "border-white bg-white" : "border-[#48484a]"
              }`}
            >
              <P
                className={`text-[14px] ${s === step ? "text-black" : "text-white"}`}
                fontFamily="Rubik-SemiBold"
              >{`${s} s`}</P>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
};
