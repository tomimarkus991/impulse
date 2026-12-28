import DateTimePicker from "@react-native-community/datetimepicker";
import { format, set } from "date-fns";
import React, { useState } from "react";
import { Platform, Pressable, View } from "react-native";
import { formatDuration } from "../../workout/sectionTimes";
import { P } from "../P";
import { StepButton } from "../ui/StepButton";

/** "Took" steps by a quarter of an hour, up to 12 hours */
const TOOK_STEP = 15;
const TOOK_MAX = 12 * 60;

export type LogTimes = { start: Date; minutes: number };

/**
 * A past day's workout times: when it started (a clock) and how long it took (− / +). Used by the
 * event sheet's Log workout and by the Add training sheet on a day gone by.
 */
export const PastLogFields = ({
  times,
  onChange,
}: {
  times: LogTimes;
  onChange: (times: LogTimes) => void;
}) => {
  const [pickingStart, setPickingStart] = useState(false);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Started at ${format(times.start, "HH:mm")}`}
        accessibilityHint="Opens a clock to change when it started"
        onPress={() => setPickingStart(true)}
        className="flex-row items-center gap-3 h-[52px] px-4 rounded-[14px] bg-[#2c2c2b]"
      >
        <P className="flex-1 text-[17px] text-[#a1a1a6]">Started</P>
        <P className="text-[17px]" fontFamily="Rubik-Medium">
          {format(times.start, "HH:mm")}
        </P>
        <P className="text-[20px] text-[#8e8e93]">›</P>
      </Pressable>
      <View className="flex-row items-center gap-3 h-[52px] pl-4 pr-1.5 rounded-[14px] bg-[#2c2c2b]">
        <P className="flex-1 text-[17px] text-[#a1a1a6]">Took</P>
        <StepButton
          icon="remove"
          label="15 minutes less"
          disabled={times.minutes <= TOOK_STEP}
          onStep={() =>
            onChange({ ...times, minutes: Math.max(TOOK_STEP, times.minutes - TOOK_STEP) })
          }
        />
        <P className="min-w-[84px] text-center text-[17px]" fontFamily="Rubik-Medium">
          {formatDuration(times.minutes * 60_000)}
        </P>
        <StepButton
          icon="add"
          label="15 minutes more"
          disabled={times.minutes >= TOOK_MAX}
          onStep={() =>
            onChange({ ...times, minutes: Math.min(TOOK_MAX, times.minutes + TOOK_STEP) })
          }
        />
      </View>
      {pickingStart && (
        <DateTimePicker
          value={times.start}
          mode="time"
          is24Hour
          display={Platform.OS === "ios" ? "spinner" : "default"}
          themeVariant="dark"
          onChange={(e, picked) => {
            if (Platform.OS === "android") setPickingStart(false);
            if (e.type === "set" && picked)
              // Only the time changes: the workout stays on its day
              onChange({
                ...times,
                start: set(times.start, {
                  hours: picked.getHours(),
                  minutes: picked.getMinutes(),
                }),
              });
          }}
        />
      )}
    </>
  );
};
