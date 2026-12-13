import clsx from "clsx";
import { eachDayOfInterval, endOfWeek, format, isSameMonth, startOfWeek } from "date-fns";
import { View } from "react-native";
import { CalendarDay } from "./CalendarDay";
import React, { useMemo } from "react";
import type { BodyLogMark } from "../../db/bodyLog";
import { SelectEvent } from "../../db/types";
import { eventDays, weekSegments } from "../../utils/eventSpan";
import { ymd } from "../../workout/guardrails/history";
import { SpanBars } from "./SpanBars";

interface Props {
  events: Map<string, SelectEvent[]>;
  weekStartDate: Date;
  setSelectedEvent: (event: SelectEvent) => void;
  month: Date;
  /** yyyy-MM-dd days with a body log */
  logDays: Map<string, BodyLogMark>;
  /** The loaded multi-day events, drawn as bars over the days instead of as pills */
  spans: SelectEvent[];
}

// Shared so empty days keep a stable reference and CalendarDay's memo holds
const NO_EVENTS: SelectEvent[] = [];

// Multi-day events are bars, not pills; a day without any keeps its array so its memo holds
const pills = new WeakMap<SelectEvent[], SelectEvent[]>();
const pillsOf = (events: SelectEvent[]) => {
  if (!events.some(e => eventDays(e) > 1)) return events;
  let out = pills.get(events);
  if (!out) {
    out = events.filter(e => eventDays(e) === 1);
    pills.set(events, out);
  }
  return out;
};

export const CalendarWeek = React.memo(
  ({ events, weekStartDate, setSelectedEvent, month, logDays, spans }: Props) => {
    const daysForWeek = useMemo(
      () =>
        eachDayOfInterval({
          start: startOfWeek(weekStartDate),
          end: endOfWeek(weekStartDate),
        }),
      [weekStartDate]
    );
    const segments = useMemo(
      () => weekSegments(spans, startOfWeek(weekStartDate)),
      [spans, weekStartDate]
    );
    const lanes = segments.reduce((n, s) => Math.max(n, s.lane + 1), 0);

    return (
      <View className={clsx("flex-[7] flex-row border-b-2 border-[#222222]")}>
        {daysForWeek.map(day => {
          const eventsForDay = pillsOf(events.get(format(day, "dd-MM-yyyy")) ?? NO_EVENTS);

          return (
            <CalendarDay
              key={day.toISOString()}
              day={day}
              eventsForDay={eventsForDay}
              setSelectedEvent={setSelectedEvent}
              isCurrentMonth={isSameMonth(month, day)}
              bodyLog={logDays.get(ymd(day))}
              barLanes={lanes}
            />
          );
        })}
        <SpanBars segments={segments} setSelectedEvent={setSelectedEvent} />
      </View>
    );
  }
);
