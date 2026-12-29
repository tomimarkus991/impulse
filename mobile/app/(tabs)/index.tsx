import {
  addMonths,
  addWeeks,
  differenceInCalendarMonths,
  differenceInCalendarWeeks,
  isSameMonth,
  isSameWeek,
  startOfMonth,
} from "date-fns";
import { router } from "expo-router";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { BackHandler } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { AddSheet } from "../../src/components/calendar/addSheet/AddSheet";
import { EditEventModal } from "../../src/components/calendar/event/EditEventModal";
import { RestModal } from "../../src/components/calendar/modals/RestModal";
import { WeekPager } from "../../src/components/calendar/week/WeekPager";
import { PagerHandle } from "../../src/components/calendar/slideTo";
import { MonthPager } from "../../src/components/calendar/MonthPager";
import { DynamicHeader } from "../../src/components/ScrollHeader";
import { SlidingTabs } from "../../src/components/ui/SlidingTabs";
import { GoneSheet } from "../../src/components/bodyLog/GoneSheet";
import { StillThereSheet } from "../../src/components/bodyLog/StillThereSheet";
import { EndPickBar } from "../../src/components/calendar/EndPickBar";
import { EmptyWeekCard } from "../../src/components/calendar/EmptyWeekCard";
import { NextNudgeBanner } from "../../src/components/calendar/NextNudgeBanner";
import { NextNudgeOpener } from "../../src/components/progress/NextNudgeOpener";
import {
  canPick,
  EndPickContext,
  type EndPick,
  type EndPickState,
} from "../../src/hooks/EndPickContext";
import { fromYmd } from "../../src/workout/guardrails/history";
import { SelectEvent } from "../../src/db/types";
import { useModal } from "../../src/hooks/ModalContext";
import { useSelect } from "../../src/hooks/SelectContext";
import { useMonthEvents } from "../../src/hooks/useMonthEvents";
import { TravelOfferNotificationOpener } from "../../src/components/workout/LightOfferOpener";
import { type Toast, WorkoutToast } from "../../src/components/workout/WorkoutToast";
import { BodyLogNotificationOpener } from "../../src/notifications/bodyLogNotifications";
import { monthOfWeek, weekForMonth, weekStartOf, weekTitle } from "../../src/utils/week";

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
  const weekPager = useRef<PagerHandle>(null);
  const monthPager = useRef<PagerHandle>(null);
  // The tabs switch at once; the pagers swap a frame later (see changeView)
  const [tab, setTab] = useState<CalendarView>("week");
  // The log a reminder's "It's gone" button closes
  const [goneId, setGoneId] = useState<string | null>(null);
  // A period's last day being tapped on the month; the view to go back to after
  const [pick, setPick] = useState<EndPick | null>(null);
  const pickedFrom = useRef<CalendarView>("week");
  const { setIsCreateEventModalVisible } = useModal();
  const { setSelectedDate } = useSelect();
  // "Couldn't start" from the empty week card
  const [toast, setToast] = useState<Toast | null>(null);

  const currentMonth = useMemo(() => addMonths(anchorMonth, monthIndex), [anchorMonth, monthIndex]);
  const currentWeek = useMemo(() => addWeeks(anchorWeek, weekIndex), [anchorWeek, weekIndex]);

  // The loader keeps two months either side loaded, so a week spanning two months is covered
  useMonthEvents(view === "week" ? startOfMonth(currentWeek) : currentMonth);

  // Switching keeps your place: Month opens on the week's month (see monthOfWeek), Week opens on
  // today's week when that month holds today, otherwise on the month's first week
  // The pill moves first; the pager swap (which mounts three weeks or months) waits a frame, so
  // the pill doesn't sit still until the new pages are built
  const changeView = (next: CalendarView) => {
    // While a last day is picked the calendar stays on the month
    if (next === tab || pick) return;
    setTab(next);
    requestAnimationFrame(() => {
      if (next === "month") {
        setMonthIndex(
          differenceInCalendarMonths(monthOfWeek(currentWeek, new Date()), anchorMonth)
        );
      } else {
        const target = isSameMonth(currentMonth, new Date()) ? new Date() : currentMonth;
        setWeekIndex(differenceInCalendarWeeks(target, anchorWeek, WEEK));
      }
      setView(next);
    });
  };

  // The sheets step aside and the month opens on the period's last day
  const startPick = (next: EndPick) => {
    pickedFrom.current = view;
    const target = differenceInCalendarMonths(fromYmd(next.end), anchorMonth);
    if (view === "month") monthPager.current?.goTo(target);
    else {
      // The month pager mounts on its index, so set it before switching
      setMonthIndex(target);
      setTab("month");
      setView("month");
    }
    setPick(next);
  };
  const endPick = (done: boolean) => {
    if (!pick) return;
    if (done) pick.onDone(pick.end);
    setPick(null);
    if (pickedFrom.current === "week") {
      setTab("week");
      setView("week");
    }
  };
  const endPickState = useMemo<EndPickState>(
    () => ({
      pick,
      startPick,
      choose: day => setPick(p => (p && canPick(p, day) ? { ...p, end: day } : p)),
    }),
    // startPick reads the current view; it changes with it
    [pick, view, anchorMonth]
  );

  // Back leaves the picking without changing the day
  useEffect(() => {
    if (!pick) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      endPick(false);
      return true;
    });
    return () => sub.remove();
  }, [pick]);

  return (
    <EndPickContext.Provider value={endPickState}>
      <SafeAreaProvider>
        <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
          <DynamicHeader
            month={currentMonth}
            title={view === "week" ? weekTitle(currentWeek) : undefined}
            showWeekdays={view === "month"}
            onPrev={view === "week" ? () => weekPager.current?.goTo(weekIndex - 1) : undefined}
            onNext={view === "week" ? () => weekPager.current?.goTo(weekIndex + 1) : undefined}
            onToday={() =>
              view === "week"
                ? weekPager.current?.goTo(differenceInCalendarWeeks(new Date(), anchorWeek, WEEK))
                : monthPager.current?.goTo(differenceInCalendarMonths(new Date(), anchorMonth))
            }
            step={view === "week" ? weekIndex : monthIndex}
            stripMonth={view === "week" ? monthOfWeek(currentWeek, new Date()) : currentMonth}
            onPickMonth={m =>
              view === "week"
                ? weekPager.current?.goTo(
                    differenceInCalendarWeeks(weekForMonth(m, new Date()), anchorWeek, WEEK)
                  )
                : monthPager.current?.goTo(differenceInCalendarMonths(m, anchorMonth))
            }
            accessory={<SlidingTabs options={VIEWS} value={tab} onChange={changeView} />}
          />
          {/* The banner and the empty week card only fit the page that shows today; at most one shows */}
          {(view === "week"
            ? isSameWeek(currentWeek, new Date(), WEEK)
            : isSameMonth(currentMonth, new Date())) && (
            <>
              <EmptyWeekCard
                onFail={() =>
                  setToast({ id: Date.now(), title: "Couldn't start", detail: "Try again" })
                }
              />
              <NextNudgeBanner />
            </>
          )}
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
              controlRef={monthPager}
              anchorMonth={anchorMonth}
              monthIndex={monthIndex}
              setMonthIndex={setMonthIndex}
              setSelectedEvent={setSelectedEvent}
            />
          )}
          <EditEventModal selectedEvent={selectedEvent} />
          <AddSheet />
          <RestModal />
          {goneId && <GoneSheet logId={goneId} onClose={() => setGoneId(null)} />}
          <StillThereSheet />
          <BodyLogNotificationOpener
            onGone={id => {
              router.navigate("/");
              setGoneId(id);
            }}
            // The + Add sheet is a day's sheet and lists its ongoing logs
            onOpenDay={() => {
              setSelectedDate(new Date());
              setIsCreateEventModalVisible(true);
            }}
          />
          <NextNudgeOpener />
          <TravelOfferNotificationOpener
            onOpenDay={day => {
              router.navigate("/");
              setTab("week");
              setView("week");
              setWeekIndex(differenceInCalendarWeeks(day, anchorWeek, WEEK));
            }}
          />
          {pick && <EndPickBar pick={pick} onDone={() => endPick(true)} />}
          {toast && (
            <WorkoutToast
              key={toast.id}
              toast={toast}
              onDone={() => setToast(t => (t?.id === toast.id ? null : t))}
            />
          )}
        </SafeAreaView>
      </SafeAreaProvider>
    </EndPickContext.Provider>
  );
}
