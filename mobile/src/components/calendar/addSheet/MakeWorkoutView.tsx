import React, { useRef, useState } from "react";
import { Pressable, Switch, TextInput, type TextInputInstance, View } from "react-native";
import {
  GROUP_LABEL,
  LENGTHS,
  TRAIN_LABEL,
  goEasyLabel,
  spotsLine,
  spotsTitle,
  type TrainChoice,
  TYPED_MAX,
  TYPED_MIN,
  typedMinutes,
} from "../../../workout/generate";
import { inputTextStyle } from "./ColorSwatches";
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
 * easy on it. A group the pain rules out is struck through and named in the pain card.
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
  // Other: a length typed with the phone's number keyboard, for anything the quick chips miss
  const quick = (LENGTHS as readonly number[]).includes(maker.minutes);
  const [typing, setTyping] = useState(!quick);
  const [typed, setTyped] = useState(quick ? "" : String(maker.minutes));
  const input = useRef<TextInputInstance>(null);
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
              label={String(m)}
              accessibilityLabel={`${m} minutes`}
              selected={!typing && maker.minutes === m}
              onPress={() => {
                setTyping(false);
                maker.setMinutes(m);
              }}
            />
          ))}
          <RealChip
            fill
            label={typing && !quick ? `${maker.minutes} min` : "Other"}
            accessibilityLabel="Other length"
            selected={typing}
            onPress={() => {
              setTyping(true);
              requestAnimationFrame(() => input.current?.focus());
            }}
          />
        </View>
        {typing && (
          <View className="flex-row items-center gap-2.5">
            <TextInput
              ref={input}
              accessibilityLabel="Minutes"
              keyboardType="number-pad"
              maxLength={3}
              cursorColor="#fff"
              placeholder="90"
              placeholderTextColor="#8e8e93"
              value={typed}
              onChangeText={t => {
                setTyped(t);
                const m = typedMinutes(t);
                if (m != null) maker.setMinutes(m);
              }}
              // Out of range snaps to the nearest length it allows, so the box says what is used
              onBlur={() => typedMinutes(typed) != null && setTyped(String(maker.minutes))}
              className="w-[76px] h-[46px] rounded-[12px] text-center text-[18px] text-white bg-[#1c1c1e] border-[1.5px] border-[#0A84FF]"
              style={[inputTextStyle, { fontFamily: "Rubik-SemiBold" }]}
            />
            <P className="text-[13px] text-[#a1a1a6]">
              minutes, {TYPED_MIN} to {TYPED_MAX}
            </P>
          </View>
        )}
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
          {/* The struck TRAIN chips, named here beside why, not in a line each under the chips */}
          {ruledOut.size > 0 && (
            <View className="gap-1">
              <View className="flex-row flex-wrap gap-1.5">
                {[...ruledOut.keys()].map(group => (
                  <View
                    key={group}
                    className="px-2 py-[3px] rounded-[7px]"
                    style={{ backgroundColor: "rgba(255,69,58,0.18)" }}
                  >
                    <P className="text-[13px] text-[#ffb1ab]">
                      {GROUP_LABEL[group as keyof typeof GROUP_LABEL]}
                    </P>
                  </View>
                ))}
              </View>
              <P className="text-[12.5px] text-[#8e8e93]">off for now</P>
            </View>
          )}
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
