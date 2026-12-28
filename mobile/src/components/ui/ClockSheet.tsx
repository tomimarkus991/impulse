import MaskedView from "@react-native-masked-view/masked-view";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import React, { ReactNode, useCallback, useState } from "react";
import { View } from "react-native";
import { TimerPicker } from "react-native-timer-picker";
import { P } from "../P";
import { RealButton } from "./RealButton";
import { Sheet } from "./Sheet";

export type ClockTime = { hour: number; minute: number };

const pad = (n: number) => String(n).padStart(2, "0");
export const formatClockTime = (t: ClockTime) => `${pad(t.hour)}:${pad(t.minute)}`;

const SIZE = 44;

/**
 * A time of day in the app's own sheet: hour and minute wheels you swipe (24 h, a tick on each
 * step) and a Set button, in place of the system clock dialog. `children` sit between the wheels
 * and the button (e.g. Auto / Fixed time).
 */
export const ClockSheet = ({
  title,
  value,
  onSave,
  onClose,
  children,
}: {
  title: string;
  value: ClockTime;
  onSave: (time: ClockTime) => void;
  onClose: () => void;
  children?: ReactNode;
}) => {
  // The wheels own the value while you swipe; it is read once, when the sheet opens
  const [picked, setPicked] = useState(value);
  const tick = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  }, []);

  return (
    // The wheels are dragged themselves, so dragging must not close the sheet
    <Sheet visible onClose={onClose} dragToClose={false}>
      <P className="text-xl text-center" fontFamily="Rubik-SemiBold">
        {title}
      </P>
      {/* The columns stretch to fill their parent, so it gets the width of its two columns */}
      <View style={{ alignSelf: "center", width: SIZE * 5.2 }}>
        <TimerPicker
          hideSeconds
          initialValue={{ hours: value.hour, minutes: value.minute }}
          padHoursWithZero
          padMinutesWithZero
          onDurationChange={({ hours, minutes }) => setPicked({ hour: hours, minute: minutes })}
          pickerFeedback={tick}
          LinearGradient={LinearGradient}
          MaskedView={MaskedView}
          hourLabel={
            // Lifted a little: the font's colon sits below the digits' middle
            <P
              className="text-[#8e8e93]"
              style={{ fontSize: SIZE, transform: [{ translateY: -SIZE * 0.12 }] }}
              fontFamily="Rubik-SemiBold"
            >
              :
            </P>
          }
          minuteLabel=""
          styles={{
            theme: "dark",
            backgroundColor: "transparent",
            pickerItem: { fontSize: SIZE, fontFamily: "Rubik-SemiBold", color: "#fff" },
            pickerItemContainer: { width: SIZE * 2.2, height: SIZE * 1.5 },
            pickerLabelContainer: {
              right: -SIZE * 0.25,
              top: 0,
              bottom: 0,
              justifyContent: "center",
            },
          }}
        />
      </View>
      {children}
      <RealButton title={`Set ${formatClockTime(picked)}`} onPress={() => onSave(picked)} />
    </Sheet>
  );
};
