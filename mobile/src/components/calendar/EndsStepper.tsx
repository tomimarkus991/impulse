import { addDays, format } from "date-fns";
import React from "react";
import { View } from "react-native";
import { spanCaption } from "../../utils/eventSpan";
import { P } from "../P";
import { StepButton } from "../ui/StepButton";

/** The longest span the stepper goes to; a two-week trip and then some */
export const MAX_SPAN_DAYS = 31;

/**
 * "Ends − [Sun 16 Aug] +" with "3 days · 14–16 Aug" under it: how many days an event lasts,
 * counted from its first day. 1 is an ordinary one-day event.
 */
export const EndsStepper = ({
  start,
  days,
  onChange,
}: {
  start: Date;
  days: number;
  onChange: (days: number) => void;
}) => (
  <View className="gap-1.5">
    <View className="flex-row items-center gap-3 h-[52px] pl-4 pr-1.5 rounded-[14px] bg-[#2c2c2b]">
      <P className="text-[17px] text-[#a1a1a6]">Ends</P>
      <View className="flex-row items-center justify-end flex-1 gap-2">
        <StepButton
          icon="remove"
          label="One day shorter"
          size={38}
          disabled={days <= 1}
          onStep={() => onChange(Math.max(1, days - 1))}
        />
        <P
          className="text-[17px] text-center min-w-[104px]"
          fontFamily="Rubik-Medium"
          accessibilityLiveRegion="polite"
        >
          {format(addDays(start, days - 1), "EEE d MMM")}
        </P>
        <StepButton
          icon="add"
          label="One day longer"
          size={38}
          disabled={days >= MAX_SPAN_DAYS}
          onStep={() => onChange(Math.min(MAX_SPAN_DAYS, days + 1))}
        />
      </View>
    </View>
    <P className="px-1 text-[13px] text-[#a1a1a6]">{spanCaption(start, days)}</P>
  </View>
);
