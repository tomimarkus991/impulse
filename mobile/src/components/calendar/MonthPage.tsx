import {
  addMonths,
  eachWeekOfInterval,
  endOfMonth,
  endOfWeek,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import React, { useMemo } from "react";
import { ScrollView } from "react-native-gesture-handler";
import { SelectEvent } from "../../db/types";
import { useEvent } from "../../hooks/EventContext";
import { useBodyLogDays } from "../../hooks/useBodyLogDays";
import { eventDays } from "../../utils/eventSpan";
import { CalendarWeek } from "./CalendarWeek";
import { onCalendarScroll } from "./calendarScroll";

interface Props {
  anchorMonth: Date;
  monthIndex: number;
  setSelectedEvent: (event: SelectEvent) => void;
}

export const MonthPage = React.memo(({ anchorMonth, monthIndex, setSelectedEvent }: Props) => {
  const { events } = useEvent();

  const month = useMemo(() => addMonths(anchorMonth, monthIndex), [anchorMonth, monthIndex]);

  const weekStartDates = useMemo(
    () =>
      eachWeekOfInterval({
        start: startOfWeek(startOfMonth(month)),
        end: endOfWeek(endOfMonth(month)),
      }),
    [month]
  );
  const spans = useMemo(() => [...events.values()].flat().filter(e => eventDays(e) > 1), [events]);
  const logDays = useBodyLogDays(
    weekStartDates[0],
    endOfWeek(weekStartDates[weekStartDates.length - 1])
  );

  return (
    <ScrollView
      className="flex-1"
      showsVerticalScrollIndicator={false}
      // Tells the "added" toast whether the month is scrolled to its last week
      onScroll={onCalendarScroll}
      scrollEventThrottle={100}
    >
      {weekStartDates.map((weekStartDate, i) => (
        <CalendarWeek
          key={i}
          events={events}
          setSelectedEvent={setSelectedEvent}
          weekStartDate={weekStartDate}
          month={month}
          logDays={logDays}
          spans={spans}
        />
      ))}
    </ScrollView>
  );
});
