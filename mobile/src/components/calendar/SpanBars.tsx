import React from "react";
import { Pressable, View } from "react-native";
import { SelectEvent } from "../../db/types";
import { useModal } from "../../hooks/ModalContext";
import type { WeekSegment } from "../../utils/eventSpan";
import { textColorOn } from "../../utils/presets";
import { P } from "../P";

export const BAR_H = 20;
export const BAR_GAP = 4;
/** Where the bars start in a week row: the day's top padding (pt-6), its date and the date's gap */
export const BARS_TOP = 24 + 20 + 4;
const RADIUS = 6;
/** The day columns' side margin (mx-1), which a bar keeps at its round ends */
const INSET = 4;

/** Room a day keeps under its date for `lanes` rows of bars. */
export const barsHeight = (lanes: number) => lanes * (BAR_H + BAR_GAP);

/**
 * The multi-day events of one month-view row, laid over its days: one bar each, across the days it
 * covers. A bar that wraps in from the row above or onto the next has a square end there.
 */
export const SpanBars = ({
  segments,
  setSelectedEvent,
}: {
  segments: WeekSegment<SelectEvent>[];
  setSelectedEvent: (event: SelectEvent) => void;
}) => {
  const { setIsEditEventModalVisible } = useModal();
  if (!segments.length) return null;

  return (
    <View pointerEvents="box-none" className="absolute inset-x-0" style={{ top: BARS_TOP }}>
      {segments.map(({ event, col, length, starts, ends, lane }) => (
        <Pressable
          key={event.id}
          accessibilityRole="button"
          accessibilityLabel={event.title}
          onPress={() => {
            setSelectedEvent(event);
            setIsEditEventModalVisible(true);
          }}
          style={{
            position: "absolute",
            top: lane * (BAR_H + BAR_GAP),
            left: `${(col / 7) * 100}%`,
            width: `${(length / 7) * 100}%`,
            height: BAR_H,
            paddingLeft: starts ? INSET : 0,
            paddingRight: ends ? INSET : 0,
          }}
        >
          <View
            className="justify-center flex-1 px-1.5"
            style={{
              backgroundColor: event.color,
              // A darker lip gives the bar depth, like the pills
              borderBottomWidth: 2,
              borderBottomColor: "rgba(0,0,0,0.35)",
              borderTopLeftRadius: starts ? RADIUS : 0,
              borderBottomLeftRadius: starts ? RADIUS : 0,
              borderTopRightRadius: ends ? RADIUS : 0,
              borderBottomRightRadius: ends ? RADIUS : 0,
            }}
          >
            <P
              className="text-[12px]"
              fontFamily="Rubik-Medium"
              numberOfLines={1}
              style={{ color: textColorOn(event.color) }}
            >
              {event.trip ? `✈ ${event.title}` : event.title}
            </P>
          </View>
        </Pressable>
      ))}
    </View>
  );
};
