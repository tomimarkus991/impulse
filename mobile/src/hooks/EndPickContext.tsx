import { createContext, useContext } from "react";

/** How the calendar previews the period while its last day is picked */
export type EndPickMark =
  /** A multi-day event's bar; `eventId` is the event being edited, whose own bar it replaces */
  | { kind: "bar"; title: string; color: string; eventId?: number }
  /** An Unwell log's blankets, one per day */
  | { kind: "blanket" }
  /** A pain or feels-off log's plasters, one per day while picking */
  | { kind: "plaster" };

/**
 * Picking a period's last day on the month calendar: the sheets step aside, a tap on a day from
 * `start` to `max` (yyyy-MM-dd) moves `end`, and Done hands it to `onDone`.
 */
export type EndPick = {
  start: string;
  end: string;
  max: string;
  mark: EndPickMark;
  onDone: (end: string) => void;
};

export type EndPickState = {
  pick: EndPick | null;
  startPick: (pick: EndPick) => void;
  /** Moves the end to `day` (yyyy-MM-dd) when it can be picked */
  choose: (day: string) => void;
};

export const EndPickContext = createContext<EndPickState | null>(null);

/** Null outside the calendar screen, where there is no month to pick on */
export const useEndPick = () => useContext(EndPickContext);

/** Whether `day` (yyyy-MM-dd) can be the picked period's last day */
export const canPick = (pick: EndPick, day: string) => pick.start <= day && day <= pick.max;

/** Whether `day` (yyyy-MM-dd) is in the picked period */
export const inPick = (pick: EndPick, day: string) => pick.start <= day && day <= pick.end;
