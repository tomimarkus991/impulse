process.env.TZ = "Europe/Tallinn";

import { describe, expect, it } from "@jest/globals";
import type { Pattern, SelectEvent, SelectPreset } from "../../db/types";
import { GOAL_DRAFT_KEY, goalDraft, goalLine, type LastEvents, type PresetSets } from "../goalDraft";
import { draftWeek, routineFamilies, type WeekDraft } from "../nextWeekDraft";
import type { GoalSetting } from "../progress/patternModes";

const local = (y: number, m: number, d: number, h = 0, min = 0) => new Date(y, m - 1, d, h, min);

let nextId = 1;
const event = (start: Date, presetId: number | null, over: Partial<SelectEvent> = {}, hours = 1): SelectEvent => ({
  id: nextId++,
  color: "#000000",
  locked: false,
  start: start.toISOString(),
  end: new Date(start.getTime() + hours * 3600_000).toISOString(),
  title: "x",
  presetId,
  trip: false,
  busy: false,
  ...over,
});
const preset = (id: number, title: string, archived = false) =>
  ({ id, title, archived, color: "#b91c1c" }) as SelectPreset;

const PUSH = preset(1, "Push");
const PULL = preset(2, "Pull");
const BACK = preset(3, "Back");
const CORE = preset(4, "Core");
const LEGS = preset(5, "Legs");
const presets = [PUSH, PULL, BACK, CORE, LEGS];

const sets = (s: Record<number, Partial<Record<Pattern, number>>>): PresetSets =>
  new Map(Object.entries(s).map(([id, p]) => [Number(id), new Map(Object.entries(p)) as Map<Pattern, number>]));
const SETS = sets({
  1: { vertical_push: 6, horizontal_push: 6 },
  2: { vertical_pull: 6, horizontal_pull: 4 },
  3: { vertical_pull: 4 },
  4: { core: 5 },
  5: { legs: 8 },
});

const draft = (p: SelectPreset, start: Date): WeekDraft => ({
  key: `${start.toISOString()}:${p.id}`,
  preset: p,
  start,
  end: new Date(start.getTime() + 3600_000),
  sourceStart: start,
});

// Monday 4 Jan 2027
const weekStart = local(2027, 1, 4);
const PULL_UP: GoalSetting = { goals: ["pull_up"] };
// Push Mon, Pull Wed, Push Fri: 6 vertical pull sets, under the focus range 9–15
const WEEK = [
  draft(PUSH, local(2027, 1, 4, 18)),
  draft(PULL, local(2027, 1, 6, 18)),
  draft(PUSH, local(2027, 1, 8, 18)),
];

const input = (over: Partial<Parameters<typeof goalDraft>[0]> = {}): Parameters<typeof goalDraft>[0] => ({
  weekStart,
  drafts: WEEK,
  target: [],
  lastEvents: new Map(),
  presets,
  presetSets: SETS,
  goal: PULL_UP,
  dropped: new Set(),
  ...over,
});

describe("goalDraft", () => {
  it("adds the routine with the most sets of the short pattern, on a free day away from it", () => {
    // Tue and Thu sit next to Wednesday's Pull; Saturday is the first free day that doesn't
    expect(goalDraft(input())).toEqual({
      key: GOAL_DRAFT_KEY,
      preset: PULL,
      start: local(2027, 1, 9, 18),
      end: local(2027, 1, 9, 19),
      goal: { pattern: "vertical_pull", sets: 6, range: { min: 9, max: 15 } },
    });
  });

  it("counts next week's planned events: none when the pattern reaches its range", () => {
    expect(goalDraft(input({ target: [event(local(2027, 1, 5, 18), BACK.id)] }))).toBeNull();
  });

  it("shows none without copied drafts, on Balanced, once its key is stored, or without a routine for it", () => {
    expect(goalDraft(input({ drafts: [] }))).toBeNull();
    expect(goalDraft(input({ goal: { goals: [] } }))).toBeNull();
    expect(goalDraft(input({ dropped: new Set([GOAL_DRAFT_KEY]) }))).toBeNull();
    expect(goalDraft(input({ presetSets: sets({ 1: { vertical_push: 6 } }) }))).toBeNull();
  });

  it("shows none when every day is taken", () => {
    const full = Array.from({ length: 7 }, (_, i) => draft(PUSH, local(2027, 1, 4 + i, 18)));
    expect(goalDraft(input({ drafts: full }))).toBeNull();
  });

  it("stays at one a week: a stored key gives none even when another pattern is now short", () => {
    expect(goalDraft(input({ goal: { goals: ["front_lever"] }, dropped: new Set([GOAL_DRAFT_KEY]) }))).toBeNull();
  });

  it("picks the pattern furthest below its range", () => {
    // Front lever: straight arm 0 of 5, horizontal pull 4 of 9, core 0 of 6 → core
    const d = goalDraft(input({ goal: { goals: ["front_lever"] } }));
    expect(d?.preset).toBe(CORE);
    expect(d?.goal).toEqual({ pattern: "core", sets: 0, range: { min: 6, max: 12 } });
  });

  it("skips archived and Rest routines", () => {
    const heavy = preset(6, "Weighted pull", true);
    const rest = preset(7, "Rest");
    const d = goalDraft(
      input({
        presets: [...presets, heavy, rest],
        presetSets: new Map([...SETS, ...sets({ 6: { vertical_pull: 10 }, 7: { vertical_pull: 10 } })]),
      })
    );
    expect(d?.preset).toBe(PULL);
  });

  it("adds none when every free day sits next to the pattern", () => {
    const pulls = [4, 6, 8, 10].map(d => draft(BACK, local(2027, 1, d, 18)));
    // Back on Mon and Wed: 8 sets, short. Tue and Thu sit next to it → Friday
    const two = [draft(BACK, local(2027, 1, 4, 18)), draft(BACK, local(2027, 1, 6, 18))];
    expect(goalDraft(input({ drafts: two }))?.start).toEqual(local(2027, 1, 8, 18));
    // Back on all four days: 16 sets, not short
    expect(goalDraft(input({ drafts: pulls }))).toBeNull();
    const short = sets({ 2: { vertical_pull: 6 }, 3: { vertical_pull: 1 } });
    // Back Mon, Wed, Fri, Sun (4 sets): Tue, Thu and Sat all sit next to it → none
    expect(goalDraft(input({ drafts: pulls, presetSets: short }))).toBeNull();
  });

  it("keeps away from sessions of the routine's family too", () => {
    const ROWS = preset(6, "Rows");
    const withRows = new Map([...SETS, [6, new Map<Pattern, number>([["horizontal_pull", 8]])]]);
    // Push Mon, Pull Wed, Push Fri, Rows Sat: Tue and Thu sit next to Pull, Sunday next to Rows
    const drafts = [...WEEK, draft(ROWS, local(2027, 1, 9, 18))];
    const over = { drafts, presets: [...presets, ROWS], presetSets: withRows };
    expect(goalDraft(input(over))?.start).toEqual(local(2027, 1, 10, 18));
    expect(goalDraft(input({ ...over, families: routineFamilies(withRows) }))).toBeNull();
  });

  it("doesn't count a multi-day event's days as free", () => {
    const holiday = event(local(2027, 1, 4, 9), null, { title: "Holiday" }, 40);
    const d = goalDraft(input({ drafts: [draft(PUSH, local(2027, 1, 7, 18))], target: [holiday] }));
    // Mon and Tue are the holiday's: Wednesday is the first free day
    expect(d?.start).toEqual(local(2027, 1, 6, 18));
  });

  it("uses the routine's last time of day and length", () => {
    const last: LastEvents = new Map([
      [PULL.id, { start: local(2026, 12, 30, 7, 30).toISOString(), end: local(2026, 12, 30, 9).toISOString() }],
    ]);
    const d = goalDraft(input({ lastEvents: last }));
    expect(d?.start).toEqual(local(2027, 1, 9, 7, 30));
    expect(d?.end).toEqual(local(2027, 1, 9, 9));
  });

  it("frees a dropped copied draft's day", () => {
    // Last week: Push Mon, Push Tue, Pull Wed; next week's Pull is dropped
    const source = [
      event(local(2026, 12, 28, 18), PUSH.id),
      event(local(2026, 12, 29, 18), PUSH.id),
      event(local(2026, 12, 30, 18), PULL.id),
    ];
    const drafts = draftWeek({ weekStart, source, target: [], presets, dropped: new Set(["2027-01-06:2:18:00"]) });
    expect(drafts).toHaveLength(2);
    const d = goalDraft(input({ drafts }));
    expect(d?.start).toEqual(local(2027, 1, 6, 18));
    expect(d?.goal?.sets).toBe(0);
  });

  it("follows a custom goal's focus modes", () => {
    const d = goalDraft(input({ goal: { goals: [], custom: true, modes: { legs: "focus" } } }));
    expect(d?.preset).toBe(LEGS);
    expect(d?.goal?.pattern).toBe("legs");
  });
});

describe("goalLine", () => {
  it("names the pattern, the sets and the range", () => {
    expect(goalLine({ pattern: "vertical_pull", sets: 6, range: { min: 9, max: 15 } })).toBe(
      "vertical pull 6 of 9–15 sets"
    );
    expect(goalLine({ pattern: "mobility", sets: 1, range: { min: 5, max: null } })).toBe("mobility 1 of 5+ sets");
  });
});
