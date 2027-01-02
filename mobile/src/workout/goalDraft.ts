/**
 * Drafts from goals (roadmap 29): next to next week's copied drafts, at most one extra draft for the
 * training goal's focus pattern furthest below its weekly range: the user's routine with the most
 * sets of it, on a free day away from other sessions of it or of the routine's family, at the
 * routine's usual time. With no such day it isn't added: a session next to one of its kind leaves
 * no time to recover. It never shows alone, and once accepted, moved or dropped its one key keeps
 * it away for the week.
 */
import { addDays, addWeeks, format, set, startOfDay } from "date-fns";
import { PATTERNS, type Pattern, type SelectEvent, type SelectPreset } from "../db/types";
import { eventDays } from "../utils/eventSpan";
import { isRestPreset } from "../utils/presets";
import { PATTERN_LABEL } from "./labels";
import type { RoutineFamilies, WeekDraft } from "./nextWeekDraft";
import { resolveEventPreset } from "./planWorkout";
import { modeRange, modesOf, WEEK_TARGET, type GoalSetting, type WeekTarget } from "./progress/patternModes";

/** Each routine's working sets per pattern, warm-up left out */
export type PresetSets = Map<number, Map<Pattern, number>>;
/** Each routine's latest event before the week, for its usual time of day and length */
export type LastEvents = Map<number, { start: string; end: string }>;

/** One key a week, whatever pattern it was for */
export const GOAL_DRAFT_KEY = "goal";

const DEFAULT_HOUR = 18;
const HOUR = 3600_000;

const dayKey = (d: Date) => format(d, "yyyy-MM-dd");

/** "vertical pull 6 of 9–15 sets" */
export const goalLine = ({ pattern, sets, range }: NonNullable<WeekDraft["goal"]>) =>
  `${PATTERN_LABEL[pattern].toLowerCase()} ${sets} of ${range.min}${range.max == null ? "+" : `–${range.max}`} sets`;

export const goalDraft = ({
  weekStart,
  drafts,
  target,
  lastEvents,
  presets,
  presetSets,
  goal,
  dropped,
  families = new Map(),
}: {
  weekStart: Date;
  /** The copied drafts */
  drafts: WeekDraft[];
  /** Next week's events, as loadDraftWeeks gives them */
  target: SelectEvent[];
  lastEvents: LastEvents;
  presets: SelectPreset[];
  presetSets: PresetSets;
  goal: GoalSetting;
  dropped: Set<string>;
  /** Each routine's push, pull or legs family, as routineFamilies gives them */
  families?: RoutineFamilies;
}): WeekDraft | null => {
  if (!drafts.length || dropped.has(GOAL_DRAFT_KEY)) return null;
  const modes = modesOf(goal);
  const focus = PATTERNS.filter(p => modes[p] === "focus");
  if (!focus.length) return null;

  const from = startOfDay(weekStart);
  const to = addWeeks(from, 1);
  const setsOf = (presetId: number, p: Pattern) => presetSets.get(presetId)?.get(p) ?? 0;
  // The week's sessions: the copied drafts and the routine events starting in the week
  const sessions = [
    ...drafts.map(d => ({ presetId: d.preset.id, day: dayKey(d.start) })),
    ...target.flatMap(e => {
      const start = new Date(e.start);
      if (e.trip || e.busy || start < from || start >= to) return [];
      const p = resolveEventPreset(e, presets);
      return p ? [{ presetId: p.id, day: dayKey(start) }] : [];
    }),
  ];

  let short: { pattern: Pattern; sets: number; range: WeekTarget; gap: number } | null = null;
  for (const pattern of focus) {
    const t = WEEK_TARGET[pattern];
    if (!t) continue;
    const range = modeRange(t, "focus");
    const sets = sessions.reduce((n, s) => n + setsOf(s.presetId, pattern), 0);
    const gap = range.min - sets;
    if (gap > 0 && (!short || gap > short.gap)) short = { pattern, sets, range, gap };
  }
  if (!short) return null;
  const { pattern } = short;

  const routine = presets
    .filter(p => !p.archived && !isRestPreset(p) && setsOf(p.id, pattern) > 0)
    .sort((a, b) => setsOf(b.id, pattern) - setsOf(a.id, pattern) || a.id - b.id)[0];
  if (!routine) return null;

  // Every day a draft or an event covers, multi-day events on each of their days
  const taken = new Set([
    ...drafts.map(d => dayKey(d.start)),
    ...target.flatMap(e =>
      Array.from({ length: eventDays(e) }, (_, i) => dayKey(addDays(new Date(e.start), i)))
    ),
  ]);
  const free = Array.from({ length: 7 }, (_, i) => addDays(from, i)).filter(d => !taken.has(dayKey(d)));
  if (!free.length) return null;
  const kin = families.get(routine.id);
  const sameFamily = (presetId: number) =>
    !!kin && [...(families.get(presetId) ?? [])].some(f => kin.has(f));
  const trains = new Set(
    sessions.filter(s => setsOf(s.presetId, pattern) > 0 || sameFamily(s.presetId)).map(s => s.day)
  );
  const day = free.find(d => !trains.has(dayKey(addDays(d, -1))) && !trains.has(dayKey(addDays(d, 1))));
  if (!day) return null;

  const last = lastEvents.get(routine.id);
  const lastStart = last ? new Date(last.start) : null;
  const start = set(day, {
    hours: lastStart ? lastStart.getHours() : DEFAULT_HOUR,
    minutes: lastStart ? lastStart.getMinutes() : 0,
    seconds: 0,
    milliseconds: 0,
  });
  const length = last ? Date.parse(last.end) - Date.parse(last.start) : HOUR;
  return {
    key: GOAL_DRAFT_KEY,
    preset: routine,
    start,
    end: new Date(start.getTime() + (length > 0 ? length : HOUR)),
    goal: { pattern, sets: short.sets, range: short.range },
  };
};
