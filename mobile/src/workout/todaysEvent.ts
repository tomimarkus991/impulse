import { isSameDay } from "date-fns";
import type { SelectEvent, SelectPreset } from "../db/types";
import { resolveEventPreset } from "./planWorkout";

/**
 * The event a workout started from a routine goes on: today's earliest event for that routine
 * that has no workout yet, or null when there is none (a new event is made then).
 */
export const todaysOpenEvent = (
  events: SelectEvent[],
  preset: SelectPreset,
  presets: SelectPreset[],
  usedEventIds: Set<number>,
  now: Date
): SelectEvent | null =>
  events
    .filter(
      e =>
        isSameDay(new Date(e.start), now) &&
        !usedEventIds.has(e.id) &&
        resolveEventPreset(e, presets)?.id === preset.id
    )
    .sort((a, b) => a.start.localeCompare(b.start))[0] ?? null;
