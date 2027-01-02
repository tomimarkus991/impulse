import { format } from "date-fns";
import { LinearGradient } from "expo-linear-gradient";
import React, { useState } from "react";
import { Keyboard, Pressable, TextInput, View } from "react-native";
import Animated, { Easing, FadeIn, ZoomOut } from "react-native-reanimated";
import { addWater, undoLastWater } from "../../db/waterLog";
import type { SelectWaterLog } from "../../db/types";
import {
  GLASS_ML,
  goalSource,
  litres,
  typedGoalMl,
  typedMl,
  waterFill,
  waterGoalMl,
} from "../../food/water";
import { setWaterGoal } from "../../settings/waterGoal";
import { inputTextStyle } from "../calendar/addSheet/ColorSwatches";
import { P } from "../P";
import { Icon } from "../ui/Icon";
import { RealButton } from "../ui/RealButton";
import { Sheet } from "../ui/Sheet";

const MUTED = "#a1a1a6";
const BLUE = "#0A84FF";
const LIGHT_BLUE = "#64D2FF";
/** Two rows of drops; older ones are counted, so Undo stays in reach */
const SHOWN_DROPS = 14;
const INPUT =
  "w-[84px] h-[44px] rounded-[12px] text-center text-[17px] text-white bg-[#1c1c1e] border-[1.5px]";

const Label = ({ children }: { children: string }) => (
  <P className="text-[12.5px]" style={{ color: MUTED }}>
    {children}
  </P>
);

/** One drop per drink with its time; the newest is bright and ringed, the one Undo takes */
const Drop = ({ entry, last }: { entry: SelectWaterLog; last: boolean }) => (
  <Animated.View
    entering={FadeIn.duration(250).easing(Easing.out(Easing.cubic))}
    exiting={ZoomOut.duration(260)}
    className="w-[46px] items-center gap-1"
  >
    <View
      className="p-1 rounded-[10px]"
      style={{ borderWidth: 2, borderColor: last ? "rgba(100,210,255,0.5)" : "transparent" }}
    >
      <View style={{ opacity: last ? 1 : 0.5 }}>
        <Icon name="water" size={24} />
      </View>
    </View>
    <P className="text-[11px]" style={{ color: last ? LIGHT_BLUE : "#8e8e93" }}>
      {format(new Date(entry.at), "HH:mm")}
    </P>
    {entry.ml !== GLASS_ML && (
      <P className="text-[10.5px] -mt-1" style={{ color: "#8e8e93" }}>
        {`${entry.ml} ml`}
      </P>
    )}
  </Animated.View>
);

/**
 * The water row's long press: today's total and drinks, another amount typed in ml, the daily
 * goal with where it comes from (or the user's own), and Undo for the newest drink. It stays
 * open after each, so Undo can go again.
 */
export const WaterSheet = ({
  entries,
  totalMl,
  goalMl,
  ownGoal,
  kg,
  onClose,
}: {
  entries: SelectWaterLog[];
  totalMl: number;
  goalMl: number;
  /** The goal the user typed, or null when it comes from weight */
  ownGoal: number | null;
  /** The latest weigh-in the goal from weight uses */
  kg: number | null;
  onClose: () => void;
}) => {
  const [amount, setAmount] = useState("");
  const [goalText, setGoalText] = useState(litres(goalMl));
  const amountMl = typedMl(amount);
  const last = entries.at(-1);
  const fromWeight = waterGoalMl(kg);

  const add = () => {
    if (amountMl == null) return;
    addWater(amountMl);
    setAmount("");
    Keyboard.dismiss();
  };
  // A goal that can't be read goes back to the one shown
  const saveGoal = () => {
    const ml = typedGoalMl(goalText);
    // Typing the goal from weight goes back to following the weight
    if (ml != null && ml !== goalMl) setWaterGoal(ml === fromWeight ? null : ml);
    setGoalText(litres(ml ?? goalMl));
  };
  const reset = () => {
    setWaterGoal(null);
    setGoalText(litres(fromWeight));
  };

  return (
    <Sheet visible onClose={onClose}>
      <P className="text-xl" fontFamily="Rubik-SemiBold">
        Water today
      </P>

      <View className="gap-2.5">
        <View className="flex-row items-baseline gap-1.5">
          <P className="text-[34px]" fontFamily="Rubik-SemiBold" style={{ color: LIGHT_BLUE }}>
            {litres(totalMl)}
          </P>
          <P className="text-[14px]" style={{ color: MUTED }}>
            {`of ${litres(goalMl)} L`}
          </P>
        </View>
        <View className="h-2.5 rounded-[5px] bg-[#3a3a39] overflow-hidden">
          <LinearGradient
            colors={[BLUE, LIGHT_BLUE]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={{
              height: "100%",
              borderRadius: 5,
              width: `${waterFill(totalMl, goalMl) * 100}%`,
            }}
          />
        </View>
      </View>

      <View className="gap-2">
        <Label>
          {entries.length
            ? `${entries.length} ${entries.length === 1 ? "glass" : "glasses"}`
            : "No water yet today"}
        </Label>
        {entries.length > SHOWN_DROPS && (
          <P className="text-[11px]" style={{ color: "#8e8e93" }}>
            {`+ ${entries.length - SHOWN_DROPS} earlier`}
          </P>
        )}
        {entries.length > 0 && (
          <View className="flex-row flex-wrap gap-2">
            {entries.slice(-SHOWN_DROPS).map(e => (
              <Drop key={e.id} entry={e} last={e.id === last?.id} />
            ))}
          </View>
        )}
      </View>

      <View className="gap-1.5">
        <Label>Add another amount</Label>
        <View className="flex-row items-center gap-2.5">
          <TextInput
            accessibilityLabel="Amount in ml"
            keyboardType="number-pad"
            maxLength={4}
            cursorColor="#fff"
            placeholder="ml"
            placeholderTextColor="#8e8e93"
            value={amount}
            onChangeText={setAmount}
            onSubmitEditing={add}
            className={INPUT}
            style={[
              inputTextStyle,
              { fontFamily: "Rubik-SemiBold", borderColor: amount ? BLUE : "#3a3a3c" },
            ]}
          />
          <RealButton
            size="pillSm"
            variant="neutral"
            disabled={amountMl == null}
            accessibilityLabel={amountMl == null ? "Add" : `Add ${amountMl} ml of water`}
            onPress={add}
          >
            <P
              className="text-[15px]"
              fontFamily="Rubik-SemiBold"
              style={{ color: amountMl == null ? "#8e8e93" : LIGHT_BLUE }}
            >
              Add
            </P>
          </RealButton>
        </View>
      </View>

      <View className="gap-1.5">
        <Label>Daily goal</Label>
        <View className="flex-row items-center gap-2">
          <TextInput
            accessibilityLabel="Daily goal in litres"
            keyboardType="decimal-pad"
            maxLength={4}
            cursorColor="#fff"
            value={goalText}
            onChangeText={setGoalText}
            onEndEditing={saveGoal}
            className={INPUT}
            style={[inputTextStyle, { fontFamily: "Rubik-SemiBold", borderColor: BLUE }]}
          />
          <P className="text-[14px]" style={{ color: MUTED }}>
            L
          </P>
        </View>
        {ownGoal == null ? (
          <P className="text-[12.5px]" style={{ color: "#8e8e93" }}>
            {goalSource(kg)}
          </P>
        ) : (
          <View className="flex-row flex-wrap items-center">
            <P className="text-[12.5px]" style={{ color: "#8e8e93" }}>
              {"Your own goal · "}
            </P>
            <Pressable accessibilityRole="button" onPress={reset} hitSlop={8}>
              <P className="text-[12.5px]" style={{ color: BLUE }}>
                {`Reset to ${litres(fromWeight)} L (from your weight)`}
              </P>
            </Pressable>
          </View>
        )}
      </View>

      <RealButton
        color={BLUE}
        disabled={!last}
        accessibilityLabel={last ? `Undo last glass, ${last.ml} ml` : "Undo last glass"}
        onPress={() => undoLastWater()}
      >
        <View className="flex-row items-center gap-2">
          <Icon name="undo" size={20} color="#fff" />
          <P className="text-[16px] text-white" fontFamily="Rubik-SemiBold">
            Undo last glass
          </P>
          {last && (
            <P className="text-[14px]" style={{ color: "rgba(255,255,255,0.85)" }}>
              {`−${last.ml} ml`}
            </P>
          )}
        </View>
      </RealButton>

      <Pressable accessibilityRole="button" onPress={onClose} className="items-center py-1">
        <P className="text-[15px]" style={{ color: MUTED }}>
          Done
        </P>
      </Pressable>
    </Sheet>
  );
};
