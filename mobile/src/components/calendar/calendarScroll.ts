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
