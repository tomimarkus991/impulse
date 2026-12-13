import { formatDate, isToday } from "date-fns";
import React from "react";
import { Pressable, View } from "react-native";
import type { BodyLogMark } from "../../db/bodyLog";
import { SelectEvent } from "../../db/types";
import { useModal } from "../../hooks/ModalContext";
import { useSelect } from "../../hooks/SelectContext";
import { P } from "../P";
import { Icon } from "../ui/Icon";
import { CalendarEvent } from "./CalendarEvent";
import { barsHeight } from "./SpanBars";

interface Props {
  eventsForDay: SelectEvent[];
  day: Date;
  setSelectedEvent: (event: SelectEvent) => void;
  isCurrentMonth: boolean;
  /** The body logs started this day: a plaster for pain, hands for a massage */
  bodyLog?: BodyLogMark;
  /** Rows of multi-day bars laid over the week under the dates; the day leaves room for them */
  barLanes?: number;
}

export const CalendarDay = React.memo(
  ({ day, eventsForDay, setSelectedEvent, isCurrentMonth, bodyLog, barLanes = 0 }: Props) => {
    const { setIsEditEventModalVisible, setIsCreateEventModalVisible } = useModal();
    const { setSelectedDate } = useSelect();

    return (
      <Pressable
        className="flex-1 pt-6 pb-12 mx-1"
        onPress={() => {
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
            />
          );
        })}
      </Pressable>
    );
  }
);
