import {
  addMonths,
  addWeeks,
  differenceInCalendarMonths,
  differenceInCalendarWeeks,
  isSameMonth,
  startOfMonth,
} from "date-fns";
import React, { useMemo, useRef, useState } from "react";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { AddSheet } from "../../src/components/calendar/addSheet/AddSheet";
import { EditEventModal } from "../../src/components/calendar/event/EditEventModal";
import { RestModal } from "../../src/components/calendar/modals/RestModal";
import { WeekPager, WeekPagerHandle } from "../../src/components/calendar/week/WeekPager";
import { ResumeBanner } from "../../src/components/workout/ResumeBanner";
import { MonthPager } from "../../src/components/calendar/MonthPager";
import { DynamicHeader } from "../../src/components/ScrollHeader";
import { SlidingTabs } from "../../src/components/ui/SlidingTabs";
import { SelectEvent } from "../../src/db/types";
import { useMonthEvents } from "../../src/hooks/useMonthEvents";
import { weekStartOf, weekTitle } from "../../src/utils/week";

type CalendarView = "week" | "month";

const VIEWS: { value: CalendarView; label: string }[] = [
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
];

const WEEK = { weekStartsOn: 1 } as const;

export default function TabOneScreen() {
  const [selectedEvent, setSelectedEvent] = useState<SelectEvent | null>(null);
  const [view, setView] = useState<CalendarView>("week");
  // Months and weeks are addressed as offsets from the ones the app was opened in
  const [anchorMonth] = useState(() => startOfMonth(new Date()));
  const [anchorWeek] = useState(() => weekStartOf(new Date()));
  const [monthIndex, setMonthIndex] = useState(0);
  const [weekIndex, setWeekIndex] = useState(0);
  const weekPager = useRef<WeekPagerHandle>(null);

  const currentMonth = useMemo(() => addMonths(anchorMonth, monthIndex), [anchorMonth, monthIndex]);
  const currentWeek = useMemo(() => addWeeks(anchorWeek, weekIndex), [anchorWeek, weekIndex]);

  // The loader keeps two months either side loaded, so a week spanning two months is covered
  useMonthEvents(view === "week" ? startOfMonth(currentWeek) : currentMonth);

  // Switching keeps your place: Month opens on the week's month, Week opens on today's week when
  // that month holds today, otherwise on the month's first week
  const changeView = (next: CalendarView) => {
    if (next === view) return;
    if (next === "month") {
      setMonthIndex(differenceInCalendarMonths(currentWeek, anchorMonth));
    } else {
      const target = isSameMonth(currentMonth, new Date()) ? new Date() : currentMonth;
      setWeekIndex(differenceInCalendarWeeks(target, anchorWeek, WEEK));
    }
    setView(next);
  };

  return (
    <SafeAreaProvider>
      <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
        <DynamicHeader
          month={currentMonth}
          title={view === "week" ? weekTitle(currentWeek) : undefined}
          showWeekdays={view === "month"}
          onPrev={view === "week" ? () => weekPager.current?.step(-1) : undefined}
          onNext={view === "week" ? () => weekPager.current?.step(1) : undefined}
          step={view === "week" ? weekIndex : monthIndex}
          accessory={
            <SlidingTabs tone="primary" options={VIEWS} value={view} onChange={changeView} />
          }
        />
        <ResumeBanner />
        {view === "week" ? (
          <WeekPager
            controlRef={weekPager}
            anchorWeek={anchorWeek}
            weekIndex={weekIndex}
            setWeekIndex={setWeekIndex}
            setSelectedEvent={setSelectedEvent}
          />
        ) : (
          <MonthPager
            anchorMonth={anchorMonth}
            monthIndex={monthIndex}
            setMonthIndex={setMonthIndex}
            setSelectedEvent={setSelectedEvent}
          />
        )}
        <EditEventModal selectedEvent={selectedEvent} />
        <AddSheet />
        <RestModal />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
