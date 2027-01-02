import { addWeeks, format, isSameDay, isToday } from "date-fns";
import type { SessionTime } from "../../../db/workouts";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { LayoutChangeEvent, Pressable, ScrollViewInstance, View } from "react-native";
import { ScrollView } from "react-native-gesture-handler";
import { SelectEvent } from "../../../db/types";
import { useEvent } from "../../../hooks/EventContext";
import { useModal } from "../../../hooks/ModalContext";
import { useSelect } from "../../../hooks/SelectContext";
import { useBodyLogDays } from "../../../hooks/useBodyLogDays";
import { dayOfLabel, eventDays, spreadOverDays } from "../../../utils/eventSpan";
import { dismissMissedNote, loadDismissedMissedNotes } from "../../../settings/missedNote";
import { weekDays, weekStartOf } from "../../../utils/week";
import type { GoalPill } from "../../../workout/goalProgress";
import { ymd } from "../../../workout/guardrails/history";
import { missedNoteEvent } from "../../../workout/missedNote";
import { pausedDays } from "../../../workout/trip";
import { P } from "../../P";
import { Icon } from "../../ui/Icon";
import { MissedDayNote } from "./MissedDayNote";
import { WeekEventCard } from "./WeekEventCard";
import { TravelDayHint } from "./TravelDayHint";
import { DraftBanner, DraftCard, DraftSheet, useDraftActions, useWeekDrafts } from "./NextWeekDrafts";
import { useTravelSuggestions } from "../../../hooks/useTravelSuggestions";
import { onCalendarScroll, resetCalendarScroll } from "../calendarScroll";

const PRIMARY = "#0A84FF";

interface Props {
  anchorWeek: Date;
  weekIndex: number;
  /** The week on screen; paging back to it centres today again */
  active: boolean;
  setSelectedEvent: (event: SelectEvent) => void;
  templateCounts: Map<number, number>;
  durations: Map<number, SessionTime>;
  /** eventId → metres of a finished session's runs and rides */
  distances: Map<number, number>;
  notes: Map<number, string>;
  /** Goal pills: coming sessions by routine id, done ones by event id */
  goalPills: { coming: Map<number, GoalPill>; done: Map<number, GoalPill> };
  /** Pages the pager to a week index: the "Next week is drafted" row */
  onGoTo: (weekIndex: number) => void;
}

/** One week as seven day rows, Monday to Sunday. Taps behave like the month grid's days. */
export const WeekPage = React.memo(
  ({
    anchorWeek,
    weekIndex,
    active,
    setSelectedEvent,
    templateCounts,
    durations,
    distances,
    notes,
    goalPills,
    onGoTo,
  }: Props) => {
    const { events: byStart, presets, workoutStatus } = useEvent();
    // A multi-day event shows on each of its days, above that day's other events
    const events = useMemo(
      () => spreadOverDays(byStart, day => format(day, "dd-MM-yyyy")),
      [byStart]
    );
    const { setIsEditEventModalVisible, setIsCreateEventModalVisible } = useModal();
    const { setSelectedDate } = useSelect();

    const days = useMemo(() => weekDays(addWeeks(anchorWeek, weekIndex)), [anchorWeek, weekIndex]);
    const logDays = useBodyLogDays(days[0], days[6]);
    // Next week, from Friday on: last week's sessions as drafts to accept (roadmap 29)
    const drafts = useDraftActions(days[0]);
    // This week's page, Friday to Sunday: a row to next week's drafts, which only that page shows.
    // Next week's drafts are on (showsDrafts) only when this is the current week
    const nextMonday = useMemo(() => addWeeks(days[0], 1), [days]);
    const nextDrafts = useWeekDrafts(nextMonday);
    // Dismiss or a dropped draft on next week's page is stored, not shared: read it again on paging back
    useEffect(() => {
      if (active) nextDrafts.reload();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [active]);
    // A trip day with nothing else on it suggests something short that needs no gear
    const isTravelDay = (dayEvents: SelectEvent[]) =>
      dayEvents.length > 0 && dayEvents.every(e => e.trip);
    const suggestions = useTravelSuggestions(
      days.some(d => isTravelDay(events.get(format(d, "dd-MM-yyyy")) ?? []))
    );

    // Under the latest missed session of this week: leave it skipped (roadmap 29)
    const now = new Date();
    const current = isSameDay(days[0], weekStartOf(now));
    const [dismissed, setDismissed] = useState<Set<number>>(() =>
      current ? loadDismissedMissedNotes() : new Set()
    );
    // A multi-day event repeats on each of its days: keep it once
    const weekEvents = [
      ...new Map(days.flatMap(d => events.get(format(d, "dd-MM-yyyy")) ?? []).map(e => [e.id, e])).values(),
    ];
    const missedNote = missedNoteEvent(weekEvents, {
      weekStart: days[0],
      presets,
      statusOf: id => workoutStatus.get(id),
      now,
      dismissed,
      pausedDays: pausedDays(weekEvents),
    });
    const hideMissedNote = (eventId: number) => {
      dismissMissedNote(eventId);
      setDismissed(s => new Set([...s, eventId]));
    };

    // Today's row sits in the middle of the screen. Rows above it grow as events load, so keep
    // re-centring on layout changes until the person scrolls the list themselves.
    const scroll = useRef<ScrollViewInstance>(null);
    const viewport = useRef(0);
    const todayRow = useRef<{ y: number; height: number } | null>(null);
    const userScrolled = useRef(false);
    const centreToday = (animated: boolean) => {
      const row = todayRow.current;
      if (!row || !viewport.current) return;
      const y = Math.max(0, row.y + row.height / 2 - viewport.current / 2);
      scroll.current?.scrollTo({ y, animated });
    };
    const onTodayLayout = (e: LayoutChangeEvent) => {
      const { y, height } = e.nativeEvent.layout;
      todayRow.current = { y, height };
      if (!userScrolled.current) centreToday(false);
    };
    // Paging back to this week brings today back to the middle
    useEffect(() => {
      if (!active) return;
      resetCalendarScroll();
      userScrolled.current = false;
      centreToday(true);
    }, [active]);

    return (
      <ScrollView
        ref={scroll}
        onLayout={e => {
          viewport.current = e.nativeEvent.layout.height;
          if (!userScrolled.current) centreToday(false);
        }}
        onScrollBeginDrag={() => {
          userScrolled.current = true;
        }}
        // Only the week in view tells the "added" toast where it can show
        onScroll={active ? onCalendarScroll : undefined}
        scrollEventThrottle={100}
        className="flex-1"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 12, paddingTop: 4, paddingBottom: 32 }}
      >
        {drafts.drafts.length > 0 && (
          <DraftBanner
            count={drafts.drafts.filter(d => !d.goal).length}
            usual={drafts.drafts.every(d => d.goal || d.usual)}
            goalName={drafts.drafts.some(d => d.goal) ? drafts.goalName : null}
            onAcceptAll={drafts.acceptAll}
            onDismiss={drafts.dismissAll}
            onTurnOff={drafts.turnOff}
          />
        )}
        {days.map(day => {
          const dayDrafts = drafts.drafts.filter(d => isSameDay(d.start, day));
          const today = isToday(day);
          const eventsForDay = [...(events.get(format(day, "dd-MM-yyyy")) ?? [])].sort(
            (a, b) => Number(eventDays(b) > 1) - Number(eventDays(a) > 1)
          );

          return (
            <Pressable
              key={day.toISOString()}
              accessibilityLabel={`Add to ${format(day, "EEEE d MMMM")}`}
              onPress={() => {
                setSelectedDate(day);
                setIsCreateEventModalVisible(true);
              }}
              onLayout={today ? onTodayLayout : undefined}
              className="flex-row py-2"
              style={{ minHeight: 64 }}
            >
              <View className="items-center w-12 pt-1">
                <P
                  className="text-xs"
                  fontFamily="Rubik-SemiBold"
                  style={{ color: today ? PRIMARY : "#8e8e93", letterSpacing: 0.5 }}
                >
                  {format(day, "EEE").toUpperCase()}
                </P>
                <P
                  className="text-2xl"
                  fontFamily="Rubik-SemiBold"
                  style={{ color: today ? PRIMARY : "#E5E5E7" }}
                >
                  {format(day, "d")}
                </P>
                {logDays.has(ymd(day)) && (
                  <View className="mt-1 flex-row">
                    {logDays.get(ymd(day))!.pain && (
                      <Icon name="pain" size={18} accessibilityLabel="Pain logged" />
                    )}
                    {logDays.get(ymd(day))!.massage && (
                      <Icon name="massage" size={18} accessibilityLabel="Massage logged" />
                    )}
                    {logDays.get(ymd(day))!.unwell && (
                      <Icon name="unwell" size={18} accessibilityLabel="Unwell logged" />
                    )}
                  </View>
                )}
                {/* A line down from the date ties several events to the same day */}
                {eventsForDay.length > 1 && (
                  <View
                    className="flex-1 mt-1 mb-2 rounded-full"
                    style={{ width: 3, backgroundColor: today ? PRIMARY : "#48484a" }}
                  />
                )}
              </View>
              <View className="flex-1 gap-2 ml-2">
                {dayDrafts.map(draft => (
                  <DraftCard key={draft.key} draft={draft} onPress={() => drafts.setOpen(draft)} />
                ))}
                {eventsForDay.length ? (
                  eventsForDay.map(event => (
                    <WeekEventCard
                      key={event.id}
                      event={event}
                      isToday={today}
                      templateCounts={templateCounts}
                      durations={durations}
                      distances={distances}
                      notes={notes}
                      goalPills={goalPills}
                      spanLabel={dayOfLabel(event, day)}
                      onPress={() => {
                        setSelectedEvent(event);
                        setIsEditEventModalVisible(true);
                      }}
                    />
                  ))
                ) : dayDrafts.length ? null : (
                  // The row's tap opens the add sheet; "+ Add" says so
                  <View className="flex-1 flex-row items-center gap-2">
                    <P className="text-[13px]" style={{ color: "#636366" }}>
                      + Add
                    </P>
                    <View className="flex-1" style={{ height: 1, backgroundColor: "#262625" }} />
                  </View>
                )}
                {missedNote && eventsForDay.some(e => e.id === missedNote.id) && (
                  <MissedDayNote title={missedNote.title} onDismiss={() => hideMissedNote(missedNote.id)} />
                )}
                {isTravelDay(eventsForDay) && <TravelDayHint suggestions={suggestions} />}
              </View>
            </Pressable>
          );
        })}
        {nextDrafts.drafts.length > 0 && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Next week is drafted. Show next week"
            onPress={() => onGoTo(weekIndex + 1)}
            className="mt-2 px-3.5 py-3 rounded-[16px] bg-[#1d2a3d] active:opacity-70"
          >
            <P className="text-[15px] text-white" fontFamily="Rubik-Medium">
              Next week is drafted →
            </P>
          </Pressable>
        )}
        {drafts.open && (
          <DraftSheet
            draft={drafts.open}
            days={days}
            onAccept={change => drafts.accept(drafts.open!, change)}
            onDrop={() => drafts.drop(drafts.open!)}
            onClose={() => drafts.setOpen(null)}
          />
        )}
      </ScrollView>
    );
  }
);
