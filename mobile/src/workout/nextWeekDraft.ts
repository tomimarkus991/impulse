/**
 * Suggested next week (roadmap 29): next week drafted from the weeks before it. A routine the user
 * keeps on the same weekday becomes a draft on that day; the rest of last week's sessions are copied
 * too, moved only so two sessions of the same family (push, pull, legs) don't land on neighbouring
 * days. A day of the target week that already has something on it gets none. Drafts aren't stored:
 * they are worked out each time, and plan nothing until accepted (so no notifications and no
 * "missed" marks).
 */
import {
  addDays,
  addWeeks,
  differenceInCalendarDays,
  format,
  getDay,
  isBefore,
  set,
  startOfDay,
} from "date-fns";
import type { Pattern, SelectEvent, SelectPreset } from "../db/types";
import { eventDays } from "../utils/eventSpan";
import { isRestPreset } from "../utils/presets";
import { weekStartOf } from "../utils/week";
import { resolveEventPreset } from "./planWorkout";
import type { WeekTarget } from "./progress/patternModes";
import { familyOf } from "./progress/weekSuggestions";

export type WeekDraft = {
  /**
   * Stable within its week: the day it was copied to, the routine and the time
   * ("2026-12-28:3:18:00"), even when spacing placed it on another day; "goal" for the goal draft
   */
  key: string;
  preset: SelectPreset;
  start: Date;
  end: Date;
  /** The session it was copied from; none for the goal draft */
  sourceStart?: Date;
  /** Set when it's the user's usual day for the routine, not a copy of last week */
  usual?: true;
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

/** The families kept a day apart: two hard sessions of one in a row leave it no time to recover */
const SPACED = ["push", "pull", "legs"] as const;
export type SpacedFamily = (typeof SPACED)[number];
/** Each routine's spaced families */
export type RoutineFamilies = Map<number, Set<SpacedFamily>>;

/**
 * Each routine's family: the push, pull or legs family most of its working sets are in; a tie gives
 * each. Routines with none of them (core, mobility) are left out and can go on any day.
 */
export const routineFamilies = (presetSets: Map<number, Map<Pattern, number>>): RoutineFamilies => {
  const out: RoutineFamilies = new Map();
  for (const [id, byPattern] of presetSets) {
    const sets = new Map<SpacedFamily, number>();
    for (const [pattern, n] of byPattern) {
      const f = familyOf(pattern) as SpacedFamily | undefined;
      if (f && SPACED.includes(f) && n > 0) sets.set(f, (sets.get(f) ?? 0) + n);
    }
    const most = Math.max(0, ...sets.values());
    if (most > 0) out.set(id, new Set([...sets].filter(([, n]) => n === most).map(([f]) => f)));
  }
  return out;
};

/**
 * How many weeks back a usual day is looked for, and in how many of them it must recur. Kept
 * strict on purpose: the same routine on the same weekday in at least 2 of the last 4 weeks. Once
 * is a coincidence; anything looser would pin drafts to days the user only happened to train on.
 */
const STRUCTURE_WEEKS = 4;
const STRUCTURE_MIN = 2;

/** More days to try than this and spacing keeps last week's days rather than search them all */
const MAX_SEARCH = 50_000;

const dayKey = (d: Date) => format(d, "yyyy-MM-dd");

type Session = { preset: SelectPreset; start: Date; end: Date };
type Move = { sessions: Session[]; families: Set<SpacedFamily>; day: number };

/**
 * Places each day's sessions on a free day (0 = Monday) so the fewest neighbouring days share a
 * family, then so they move the fewest days from where they were. Every arrangement is tried, so
 * two of a family end up side by side only when no other arrangement would do. `fixed` holds the
 * families already on each day (-1 is the Sunday before).
 */
const spread = (moves: Move[], free: number[], fixed: Map<number, Set<SpacedFamily>>) => {
  const clash = (a: Set<SpacedFamily> | undefined, b: Set<SpacedFamily> | undefined) =>
    !!a && !!b && [...a].some(f => b.has(f));
  let best: { clashes: number; moved: number; days: number[] } | null = null;
  let tried = 0;
  const days: number[] = [];
  const used = new Set<number>();
  const onDay = new Map(fixed);
  const walk = (i: number, clashes: number, moved: number) => {
    if (best && (clashes > best.clashes || (clashes === best.clashes && moved >= best.moved)))
      return;
    if (i === moves.length) {
      best = { clashes, moved, days: [...days] };
      return;
    }
    // Its own day first, then the nearest, so the first arrangement found is the least moved
    const order = [...free].sort(
      (a, b) => Math.abs(a - moves[i].day) - Math.abs(b - moves[i].day) || a - b
    );
    for (const d of order) {
      if (used.has(d) || ++tried > MAX_SEARCH) continue;
      const fam = moves[i].families;
      const c = Number(clash(fam, onDay.get(d - 1))) + Number(clash(fam, onDay.get(d + 1)));
      used.add(d);
      days.push(d);
      onDay.set(d, fam);
      walk(i + 1, clashes + c, moved + Math.abs(d - moves[i].day));
      onDay.delete(d);
      days.pop();
      used.delete(d);
    }
  };
  walk(0, 0, 0);
  return (best as { days: number[] } | null)?.days ?? moves.map(m => m.day);
};

/**
 * Next week's drafts: `source` holds the events of the 4 weeks before `weekStart`, `target` those
 * of the week itself. A session counts when it has a routine (not Rest, not archived) and spans one
 * day. A routine on the same weekday in 2 of those 4 weeks is the user's structure: it's drafted on
 * that day at its latest time, as it is. Last week's other sessions are copied and spread so two
 * of a family (`families`) aren't on neighbouring days when another free day allows it. A target
 * day with any event on it, or a draft the user dropped, gets none.
 */
export const draftWeek = ({
  weekStart,
  source,
  target,
  presets,
  families = new Map(),
  dropped = new Set(),
}: {
  weekStart: Date;
  source: SelectEvent[];
  target: SelectEvent[];
  presets: SelectPreset[];
  families?: RoutineFamilies;
  dropped?: Set<string>;
}): WeekDraft[] => {
  const from = startOfDay(weekStart);
  const to = addWeeks(from, 1);
  const earliest = addWeeks(from, -STRUCTURE_WEEKS);
  const lastWeek = addWeeks(from, -1);
  // Every day a target event covers, multi-day ones too
  const busyDays = new Set(
    target.flatMap(e =>
      Array.from({ length: eventDays(e) }, (_, i) => dayKey(addDays(new Date(e.start), i)))
    )
  );
  const sessions: Session[] = [];
  for (const event of [...source].sort((a, b) => a.start.localeCompare(b.start))) {
    const start = new Date(event.start);
    if (isBefore(start, earliest) || !isBefore(start, from)) continue;
    if (event.trip || event.busy || eventDays(event) > 1) continue;
    const preset = resolveEventPreset(event, presets);
    if (!preset || preset.archived || isRestPreset(preset)) continue;
    sessions.push({ preset, start, end: new Date(event.end) });
  }
  // Monday 0 to Sunday 6
  const weekday = (d: Date) => (getDay(d) + 6) % 7;
  const onTarget = (s: Session, day: number) => {
    const start = set(addDays(from, day), {
      hours: s.start.getHours(),
      minutes: s.start.getMinutes(),
      seconds: 0,
      milliseconds: 0,
    });
    return { start, end: new Date(start.getTime() + (s.end.getTime() - s.start.getTime())) };
  };
  const keyOf = (s: Session, day: number) =>
    `${dayKey(addDays(from, day))}:${s.preset.id}:${format(s.start, "HH:mm")}`;

  // The user's structure: routine and weekday, with the weeks it was on and its latest session
  const slots = new Map<string, { weeks: Set<number>; latest: Session; day: number }>();
  for (const s of sessions) {
    const day = weekday(s.start);
    const id = `${day}:${s.preset.id}`;
    const slot = slots.get(id) ?? { weeks: new Set(), latest: s, day };
    slot.weeks.add(Math.floor(differenceInCalendarDays(s.start, earliest) / 7));
    slot.latest = s;
    slots.set(id, slot);
  }
  const usual = [...slots.values()].filter(s => s.weeks.size >= STRUCTURE_MIN);

  // Each usual day stands for one of last week's sessions of its routine, its own weekday first,
  // so a routine moved last week isn't drafted twice
  const copies = sessions.filter(s => !isBefore(s.start, lastWeek));
  for (const slot of [...usual].sort((a, b) => a.day - b.day)) {
    const same = (s: Session) => s.preset.id === slot.latest.preset.id;
    const i = copies.findIndex(s => same(s) && weekday(s.start) === slot.day);
    const j = i >= 0 ? i : copies.findIndex(same);
    if (j >= 0) copies.splice(j, 1);
  }

  const drafts: WeekDraft[] = [];
  const add = (s: Session, day: number, key: string, extra: Partial<WeekDraft>) => {
    if (dropped.has(key) || drafts.some(d => d.key === key)) return;
    drafts.push({ key, preset: s.preset, ...onTarget(s, day), ...extra });
  };
  for (const slot of usual) {
    const day = slot.day;
    if (busyDays.has(dayKey(addDays(from, day)))) continue;
    add(slot.latest, day, keyOf(slot.latest, day), { sourceStart: slot.latest.start, usual: true });
  }

  // Last week's other sessions, a day's sessions moving together
  const byDay = new Map<number, Move>();
  for (const s of copies) {
    const day = weekday(s.start);
    if (busyDays.has(dayKey(addDays(from, day)))) continue;
    if (dropped.has(keyOf(s, day))) continue;
    const move = byDay.get(day) ?? { sessions: [], families: new Set(), day };
    move.sessions.push(s);
    families.get(s.preset.id)?.forEach(f => move.families.add(f));
    byDay.set(day, move);
  }
  // What's on each day already: next week's planned routines, the usual days, the Sunday before
  const fixed = new Map<number, Set<SpacedFamily>>();
  const put = (day: number, presetId: number) => {
    const f = families.get(presetId);
    if (f) fixed.set(day, new Set([...(fixed.get(day) ?? []), ...f]));
  };
  for (const e of target) {
    const start = new Date(e.start);
    if (e.trip || e.busy || isBefore(start, from) || !isBefore(start, to)) continue;
    const p = resolveEventPreset(e, presets);
    if (p) put(weekday(start), p.id);
  }
  drafts.forEach(d => put(weekday(d.start), d.preset.id));
  const sunday = addDays(from, -1);
  sessions.filter(s => dayKey(s.start) === dayKey(sunday)).forEach(s => put(-1, s.preset.id));

  const taken = new Set(drafts.map(d => weekday(d.start)));
  const free = Array.from({ length: 7 }, (_, d) => d).filter(
    d => !taken.has(d) && !busyDays.has(dayKey(addDays(from, d)))
  );
  // Sessions that shared a day with a usual one stay with it, as they did last week
  for (const m of byDay.values())
    if (taken.has(m.day))
      m.sessions.forEach(s => add(s, m.day, keyOf(s, m.day), { sourceStart: s.start }));
  const moves = [...byDay.values()].filter(m => !taken.has(m.day));
  const placed = spread(moves, free, fixed);
  moves.forEach((m, i) =>
    m.sessions.forEach(s => add(s, placed[i], keyOf(s, m.day), { sourceStart: s.start }))
  );
  return drafts.sort((a, b) => a.start.getTime() - b.start.getTime());
};
