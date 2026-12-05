import MaskedView from "@react-native-masked-view/masked-view";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import React, { useCallback, useMemo } from "react";
import { LogBox, View } from "react-native";
import { TimerPicker } from "react-native-timer-picker";
import { REST_WHEEL, restFromWheel, restOnWheel } from "../../workout/restInput";
import { P } from "../P";

// The wheels are short FlatLists, so sitting in a page's ScrollView costs nothing; drop the warning
LogBox.ignoreLogs(["VirtualizedLists should never be nested"]);

/**
 * Rest as two wheels you swipe, minutes (0–10) and seconds (5 s steps), with a tick on each step.
 * 0:00 is no rest timer. The wheels start at `value` and report every settled pick.
 */
export const RestPicker = ({
  value,
  onChange,
  size = 34,
}: {
  value: number | null;
  onChange: (restSec: number | null) => void;
  /** Font size of the numbers */
  size?: number;
}) => {
  // Read once: the wheels own the value while you swipe
  const initialValue = useMemo(() => restOnWheel(value), []);
  const tick = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  }, []);
  const label = (text: string) => (
    <P className="text-[#a1a1a6]" style={{ fontSize: size * 0.5 }} fontFamily="Rubik-SemiBold">
      {text}
    </P>
  );

  return (
    // The picker's columns stretch to fill their parent, so it gets the width of its two columns,
    // padded so the digits and labels (not the empty gap after them) sit in the middle
    <View
      style={{
        alignSelf: "center",
        width: size * 7,
        paddingLeft: size * 0.2,
        paddingRight: size * 0.4,
      }}
    >
      <TimerPicker
        hideHours
        initialValue={initialValue}
        maximumMinutes={REST_WHEEL.maxMinutes}
        secondInterval={REST_WHEEL.step}
        maximumSeconds={REST_WHEEL.maxSeconds}
        padSecondsWithZero
        onDurationChange={({ minutes, seconds }) => onChange(restFromWheel(minutes, seconds))}
        pickerFeedback={tick}
        LinearGradient={LinearGradient}
        MaskedView={MaskedView}
        minuteLabel={label("min")}
        secondLabel={label("s")}
        styles={{
          theme: "dark",
          backgroundColor: "transparent",
          pickerItem: { fontSize: size, fontFamily: "Rubik-SemiBold", color: "#fff" },
          pickerItemContainer: { width: size * 2.6, height: size * 1.5 },
          pickerLabelContainer: {
            right: -size * 0.15,
            top: 0,
            bottom: 0,
            width: size * 1.1,
            justifyContent: "center",
          },
          pickerContainer: { marginRight: size * 0.6 },
        }}
      />
    </View>
  );
};
