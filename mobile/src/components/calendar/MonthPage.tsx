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
import { useEndPick } from "../../hooks/EndPickContext";
import { eventDays } from "../../utils/eventSpan";
import { pickPreview } from "./endPickPreview";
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
  const loadedSpans = useMemo(
    () => [...events.values()].flat().filter(e => eventDays(e) > 1),
    [events]
  );
  const loadedLogDays = useBodyLogDays(
    weekStartDates[0],
    endOfWeek(weekStartDates[weekStartDates.length - 1])
  );
  // While a period's last day is picked, it shows as it would be saved
  const pick = useEndPick()?.pick ?? null;
  const { spans, logDays } = useMemo(
    () => pickPreview(pick, loadedSpans, loadedLogDays),
    [pick, loadedSpans, loadedLogDays]
  );

  return (
    <ScrollView
      className="flex-1"
      showsVerticalScrollIndicator={false}
      // Tells the "added" toast whether the month is scrolled to its last week
      onScroll={onCalendarScroll}
      scrollEventThrottle={100}
      // Room for the picking bar over the last week
      contentContainerStyle={pick ? { paddingBottom: 110 } : undefined}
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
