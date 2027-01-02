import React from "react";
import { Pressable, Switch, View } from "react-native";
import {
  GROUP_LABEL,
  LENGTHS,
  TRAIN_LABEL,
  goEasyLabel,
  spotsLine,
  spotsTitle,
  type TrainChoice,
} from "../../../workout/generate";
import { P } from "../../P";
import { RealButton } from "../../ui/RealButton";
import { RealChip } from "../../ui/RealChip";
import type { WorkoutMaker } from "./useWorkoutMaker";

const CHOICES: TrainChoice[] = ["core", "legs", "push", "pull", "arms", "mobility", "full"];

/** The views' header: back on the left, the title in the middle */
export const MakerHeader = ({
  title,
  subtitle,
  onBack,
}: {
  title: string;
  subtitle?: string;
  onBack: () => void;
}) => (
  <View className="flex-row items-center gap-2">
    <RealButton
      variant="neutral"
      size="pill"
      icon="chevron-left"
      accessibilityLabel="Back"
      onPress={onBack}
    />
    <View className="items-center flex-1">
      <P className="text-[20px] text-center" fontFamily="Rubik-SemiBold">
        {title}
      </P>
      {subtitle != null && <P className="text-[14px] text-[#a1a1a6]">{subtitle}</P>}
    </View>
    {/* As wide as the back button, so the title sits in the middle */}
    <View className="w-11" />
  </View>
);

const Label = ({ children }: { children: string }) => (
  <P className="text-[13px] uppercase tracking-wider text-[#a1a1a6]">{children}</P>
);

/**
 * "Make a workout", first view: how long, what to train and, with a painful spot, whether to go
 * easy on it. A group the pain rules out is struck through, with why.
 */
export const MakeWorkoutView = ({
  maker,
  onBack,
  onMake,
}: {
  maker: WorkoutMaker;
  onBack: () => void;
  onMake: () => void;
}) => {
  const { spots, ruledOut } = maker;
  return (
    <View className="gap-5">
      <MakerHeader title="Make a workout" onBack={onBack} />

      <View className="gap-2">
        <Label>How long</Label>
        <View className="flex-row gap-2">
          {LENGTHS.map(m => (
            <RealChip
              key={m}
              fill
              label={`${m} min`}
              selected={maker.minutes === m}
              onPress={() => maker.setMinutes(m)}
            />
          ))}
        </View>
      </View>

      <View className="gap-2">
        <Label>Train</Label>
        <View className="flex-row flex-wrap gap-2">
          {CHOICES.map(c => (
            <RealChip
              key={c}
              label={TRAIN_LABEL[c]}
              selected={maker.choices.includes(c)}
              disabled={c !== "full" && ruledOut.has(c)}
              onPress={() => maker.tap(c)}
            />
          ))}
        </View>
        {[...ruledOut].map(([group, why]) => (
          <P key={group} className="text-[13px] text-[#8e8e93]">
            {`${GROUP_LABEL[group as keyof typeof GROUP_LABEL]}: ${why}`}
          </P>
        ))}
      </View>

      {spots.length > 0 && (
        <View
          className="gap-2 p-3.5"
          style={{
            backgroundColor: "rgba(255,69,58,0.1)",
            borderColor: "rgba(255,69,58,0.4)",
            borderWidth: 1,
            borderRadius: 14,
          }}
        >
          <P className="text-[17px]" fontFamily="Rubik-SemiBold">
            {spotsTitle(spots)}
          </P>
          <P className="text-[15px] text-[#d1d1d6]">
            {maker.goEasy ? spotsLine(spots) : "Nothing is left out."}
          </P>
          <Pressable
            accessibilityRole="switch"
            accessibilityState={{ checked: maker.goEasy }}
            accessibilityLabel={goEasyLabel(spots)}
            onPress={() => maker.setGoEasy(!maker.goEasy)}
            className="flex-row items-center gap-3 mt-1"
          >
            <P className="flex-1 text-[16px]" fontFamily="Rubik-Medium">
              {goEasyLabel(spots)}
            </P>
            <Switch
              value={maker.goEasy}
              onValueChange={maker.setGoEasy}
              trackColor={{ true: "#0A84FF", false: "#48484a" }}
              thumbColor="#FFFFFF"
            />
          </Pressable>
        </View>
      )}

      <RealButton
        title="Make workout"
        icon="make-workout"
        disabled={!maker.loaded || !maker.choices.length}
        onPress={onMake}
      />
    </View>
  );
};
