import { addDays, differenceInCalendarDays, format, min } from "date-fns";
import React from "react";
import { Pressable, View } from "react-native";
import { useEndPick, type EndPickMark } from "../../hooks/EndPickContext";
import { spanCaption } from "../../utils/eventSpan";
import { fromYmd, ymd } from "../../workout/guardrails/history";
import { P } from "../P";

/** The longest span an event goes to; a two-week trip and then some */
export const MAX_SPAN_DAYS = 31;

/**
 * "Ends   Sun 16 Aug ›" with "3 days · 14–16 Aug" under it: how many days a period lasts, counted
 * from its first day (1 is one day). A tap opens the month calendar to tap the last day on.
 * `maxDays` and `maxDate` cap the period; outside the calendar screen the row only shows it.
 */
export const EndsRow = ({
  label = "Ends",
  start,
  days,
  onChange,
  mark,
  maxDays = MAX_SPAN_DAYS,
  maxDate,
}: {
  label?: string;
  start: Date;
  days: number;
  onChange: (days: number) => void;
  mark: EndPickMark;
  maxDays?: number;
  maxDate?: Date;
}) => {
  const ends = useEndPick();
  const last = addDays(start, days - 1);
  const caps = [
    ...(Number.isFinite(maxDays) ? [addDays(start, maxDays - 1)] : []),
    ...(maxDate ? [maxDate] : []),
  ];
  const open = () =>
    ends?.startPick({
      start: ymd(start),
      end: ymd(last),
      // No cap at all: far enough ahead to never matter
      max: caps.length ? ymd(min(caps)) : "9999-12-31",
      mark,
      onDone: end => onChange(differenceInCalendarDays(fromYmd(end), start) + 1),
    });

  return (
    <View className="gap-1.5">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label} ${format(last, "EEEE d MMMM")}`}
        accessibilityHint="Opens the month to tap the last day"
        disabled={!ends}
        onPress={open}
        className="flex-row items-center gap-3 h-[52px] px-4 rounded-[14px] bg-[#2c2c2b]"
      >
        <P className="flex-1 text-[17px] text-[#a1a1a6]">{label}</P>
        <P className="text-[17px]" fontFamily="Rubik-Medium">
          {format(last, "EEE d MMM")}
        </P>
        {ends && <P className="text-[20px] text-[#8e8e93]">›</P>}
      </Pressable>
      <P className="px-1 text-[13px] text-[#a1a1a6]">{spanCaption(start, days)}</P>
    </View>
  );
};
