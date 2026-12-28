/**
 * Suggested next week (roadmap 29, first slice): next week drafted from the week before it. Each
 * routine session of the source week becomes a draft on the same weekday and time, unless that day
 * of the target week already has something on it. Drafts aren't stored: they are worked out each
 * time, and plan nothing until accepted (so no notifications and no "missed" marks).
 */
import { addDays, addWeeks, format, getDay, isBefore, startOfDay } from "date-fns";
import type { Pattern, SelectEvent, SelectPreset } from "../db/types";
import { eventDays } from "../utils/eventSpan";
import { isRestPreset } from "../utils/presets";
import { weekStartOf } from "../utils/week";
import { resolveEventPreset } from "./planWorkout";
import type { WeekTarget } from "./progress/patternModes";

export type WeekDraft = {
  /** Stable within its week: the day, the routine and the time ("2026-12-28:3:18:00"); "goal" for the goal draft */
  key: string;
  preset: SelectPreset;
  start: Date;
  end: Date;
  /** The session it was copied from; none for the goal draft */
  sourceStart?: Date;
  /** Only on the goal draft: the focus pattern it's for, next week's sets of it, and its focus range */
  goal?: { pattern: Pattern; sets: number; range: WeekTarget };
};

/** Drafts show from Friday on, for the week after */
const FIRST_DAY = 5;

/** yyyy-MM-dd, the key a week's drafts are remembered under */
export const weekKey = (weekStart: Date) => format(weekStart, "yyyy-MM-dd");

/**
 * The week whose drafts show today: next week from Friday to Sunday, else none. `weekStart` is the
 * Monday of the week on screen, so only that page shows them.
 */
export const showsDrafts = (weekStart: Date, now: Date) => {
  const day = getDay(now);
  const fromFriday = day === 0 || day >= FIRST_DAY;
  return fromFriday && weekKey(weekStart) === weekKey(addWeeks(weekStartOf(now), 1));
};

/**
 * Next week's drafts: `source` holds the events of the week before `weekStart`, `target` those of
 * the week itself. A session copies when it has a routine (not Rest, not archived) and spans one
 * day; a target day with any event on it, or a draft the user dropped, gets none.
 */
export const draftWeek = ({
  weekStart,
  source,
  target,
  presets,
  dropped = new Set(),
}: {
  weekStart: Date;
  source: SelectEvent[];
  target: SelectEvent[];
  presets: SelectPreset[];
  dropped?: Set<string>;
}): WeekDraft[] => {
  const from = startOfDay(weekStart);
  const to = addWeeks(from, 1);
  const prev = addWeeks(from, -1);
  // Every day a target event covers, multi-day ones too
  const busyDays = new Set(
    target.flatMap(e =>
      Array.from({ length: eventDays(e) }, (_, i) =>
        format(addDays(new Date(e.start), i), "yyyy-MM-dd")
      )
    )
  );
  const drafts: WeekDraft[] = [];
  for (const event of [...source].sort((a, b) => a.start.localeCompare(b.start))) {
    const sourceStart = new Date(event.start);
    if (isBefore(sourceStart, prev) || !isBefore(sourceStart, from)) continue;
    if (event.trip || event.busy || eventDays(event) > 1) continue;
    const preset = resolveEventPreset(event, presets);
    if (!preset || preset.archived || isRestPreset(preset)) continue;
    const start = addWeeks(sourceStart, 1);
    if (!isBefore(start, to)) continue;
    const day = format(start, "yyyy-MM-dd");
    if (busyDays.has(day)) continue;
    const key = `${day}:${preset.id}:${format(start, "HH:mm")}`;
    if (dropped.has(key) || drafts.some(d => d.key === key)) continue;
    drafts.push({ key, preset, start, end: addWeeks(new Date(event.end), 1), sourceStart });
  }
  return drafts;
};
