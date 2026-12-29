import { endOfMonth, isBefore, startOfDay, startOfWeek } from "date-fns";
import type { NativeScrollEvent, NativeSyntheticEvent } from "react-native";

/** How close to the end still counts as the bottom, so a slight bounce doesn't flip it */
const EDGE = 48;

/** Whether a list is scrolled to its end; a list that fits on screen never is. */
export const isAtBottom = (offsetY: number, viewHeight: number, contentHeight: number) =>
  contentHeight > viewHeight && offsetY + viewHeight >= contentHeight - EDGE;

// The calendar page in view, scrolled to its end: the "added" toast then shows at the top, so it
// doesn't cover the last days (Sunday) where the new event just appeared
let atBottom = false;

export const onCalendarScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
  const { contentOffset, layoutMeasurement, contentSize } = e.nativeEvent;
  atBottom = isAtBottom(contentOffset.y, layoutMeasurement.height, contentSize.height);
};

export const calendarAtBottom = () => atBottom;

/** A page change or a new view starts away from the bottom until it scrolls there. */
export const resetCalendarScroll = () => {
  atBottom = false;
};

/** Whether a day falls in the month grid's last row (that row may run into the next month). */
export const isInLastWeek = (day: Date, month: Date) =>
  !isBefore(startOfDay(day), startOfWeek(endOfMonth(month)));

// The month in view, while the calendar shows months: an event added to its last row sits where the
// toast would, so the toast shows at the top
let monthInView: Date | null = null;

export const setCalendarMonth = (month: Date | null) => {
  monthInView = month;
};

/** Whether the "added" toast should show at the top, so it doesn't cover the new event's day. */
export const toastAtTop = (eventStart: Date) =>
  atBottom || (monthInView !== null && isInLastWeek(eventStart, monthInView));
