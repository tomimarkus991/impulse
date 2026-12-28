/**
 * The missed-day note (roadmap 29): under the latest missed session of the current week, "leave it
 * skipped, don't cram it into the rest of the week". Sick, injured and paused (trip or busy) days get
 * none: the user already knows why. A "Didn't train" marked ahead of time doesn't count until its day.
 */
import { format, isSameDay, startOfDay } from "date-fns";
import type { SelectEvent, SelectPreset } from "../db/types";
import { eventDays } from "../utils/eventSpan";
import { isRestPreset } from "../utils/presets";
import { weekStartOf } from "../utils/week";
import { endedBeforeToday } from "./eventOutcome";
import { resolveEventPreset } from "./planWorkout";

export type MissedNoteCtx = {
  /** The page's Monday */
  weekStart: Date;
  presets: SelectPreset[];
  statusOf: (eventId: number) => string | undefined;
  now: Date;
  /** Event ids whose note was closed with ✕ */
  dismissed: Set<number>;
  /** yyyy-MM-dd days on a trip or busy (workout/trip pausedDays) */
  pausedDays: Set<string>;
};

const missedForNote = (e: SelectEvent, ctx: MissedNoteCtx) => {
  const preset = resolveEventPreset(e, ctx.presets);
  if (!preset || isRestPreset(preset) || eventDays(e) !== 1) return false;
  if (ctx.pausedDays.has(format(new Date(e.start), "yyyy-MM-dd"))) return false;
  const status = ctx.statusOf(e.id);
  if (status === undefined) return endedBeforeToday(e, true, ctx.now);
  return status === "cancelled" && startOfDay(new Date(e.start)) <= startOfDay(ctx.now);
};

/** The event that gets the note, or null. `weekEvents` may repeat an event; the latest start wins. */
export const missedNoteEvent = (weekEvents: SelectEvent[], ctx: MissedNoteCtx): SelectEvent | null => {
  if (!isSameDay(ctx.weekStart, weekStartOf(ctx.now))) return null;
  let latest: SelectEvent | null = null;
  for (const e of weekEvents) {
    if (ctx.dismissed.has(e.id) || !missedForNote(e, ctx)) continue;
    if (!latest || Date.parse(e.start) > Date.parse(latest.start)) latest = e;
  }
  return latest;
};

/** How many dismissed notes are remembered: the most recently closed */
export const MISSED_NOTE_KEEP = 20;

export const parseDismissedMissedNotes = (raw: string | null): number[] => {
  try {
    const list: unknown = JSON.parse(raw ?? "[]");
    return Array.isArray(list) ? list.filter((id): id is number => typeof id === "number") : [];
  } catch {
    return [];
  }
};

export const pushDismissedMissedNote = (list: number[], eventId: number) =>
  [...list.filter(id => id !== eventId), eventId].slice(-MISSED_NOTE_KEEP);
