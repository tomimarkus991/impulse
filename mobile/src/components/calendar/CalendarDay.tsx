import { formatDate, isToday } from "date-fns";
import React from "react";
import { Pressable, View } from "react-native";
import type { BodyLogMark } from "../../db/bodyLog";
import { SelectEvent } from "../../db/types";
import { useModal } from "../../hooks/ModalContext";
import { useSelect } from "../../hooks/SelectContext";
import { canPick, inPick, useEndPick } from "../../hooks/EndPickContext";
import { ymd } from "../../workout/guardrails/history";
import { P } from "../P";
import { Icon } from "../ui/Icon";
import { CalendarEvent } from "./CalendarEvent";
import { barsHeight } from "./SpanBars";

interface Props {
  eventsForDay: SelectEvent[];
  day: Date;
  setSelectedEvent: (event: SelectEvent) => void;
  isCurrentMonth: boolean;
  /** The body logs started this day: a plaster for pain, hands for a massage, a blanket for Unwell */
  bodyLog?: BodyLogMark;
  /** Rows of multi-day bars laid over the week under the dates; the day leaves room for them */
  barLanes?: number;
}

export const CalendarDay = React.memo(
  ({ day, eventsForDay, setSelectedEvent, isCurrentMonth, bodyLog, barLanes = 0 }: Props) => {
    const { setIsEditEventModalVisible, setIsCreateEventModalVisible } = useModal();
    const { setSelectedDate } = useSelect();
    // While a period's last day is picked, a tap moves it; days it can't end on fade
    const ends = useEndPick();
    const pick = ends?.pick;
    const key = ymd(day);
    const pickable = pick ? canPick(pick, key) : true;
    const picked = pick ? inPick(pick, key) : false;

    return (
      <Pressable
        className="flex-1 pt-6 pb-12 mx-1 rounded-[10px]"
        style={{
          opacity: pickable ? 1 : 0.35,
          backgroundColor: picked ? "rgba(10,132,255,0.18)" : undefined,
        }}
        accessibilityState={pick ? { disabled: !pickable, selected: picked } : undefined}
        onPress={() => {
          if (pick) return ends?.choose(key);
          setSelectedDate(day);
          setIsCreateEventModalVisible(true);
        }}
      >
        <P
          className={"text-center mb-1"}
          fontFamily="Rubik-SemiBold"
          style={{
            color: isToday(day) ? "#0A84FF" : isCurrentMonth ? "#E5E5E7" : "#575757",
            // A fixed height, so the week's bars (SpanBars) line up under the dates
            height: 20,
            lineHeight: 20,
          }}
        >
          {formatDate(day, "dd")}
        </P>
        {barLanes > 0 && <View style={{ height: barsHeight(barLanes) }} />}
        {bodyLog && (
          <View className="flex-row justify-center mb-1">
            {bodyLog.pain && <Icon name="pain" size={24} accessibilityLabel="Pain logged" />}
            {bodyLog.massage && (
              <Icon name="massage" size={24} accessibilityLabel="Massage logged" />
            )}
            {bodyLog.unwell && <Icon name="unwell" size={24} accessibilityLabel="Unwell logged" />}
          </View>
        )}
        {eventsForDay.map(event => {
          return (
            <CalendarEvent
              key={event.id}
              onPress={() => {
                setSelectedEvent(event);
                setIsEditEventModalVisible(true);
              }}
              {...event}
              // Sunday is the week's last column
              atEdge={day.getDay() === 0}
            />
          );
        })}
      </Pressable>
    );
  }
);
