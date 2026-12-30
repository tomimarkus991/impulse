import { describe, expect, it } from "@jest/globals";
import {
  coveredText,
  isEmptyWeek,
  isFreeDay,
  nextTitle,
  nextWhy,
  nextWorkout,
  nudgeContent,
  type Family,
  type NextWorkout,
} from "../nextWorkout";
import type { PlannedSession } from "../plannedVolume";
import type { ProgressExercise, ProgressSet } from "../types";
import type { SuggestionRoutine } from "../weekSuggestions";

const ex = (
  id: string,
  pattern: string,
  extra: Partial<ProgressExercise> = {}
): ProgressExercise => ({
  id,
  name: id,
  pattern,
  kind: "reps",
  perSide: false,
  loadStyle: "bodyweight",
  ...extra,
});
const set = (exerciseId: string, startedAt: string, source = "app"): ProgressSet =>
  ({
    setId: `${exerciseId}${startedAt}`,
    workoutId: "w",
    exerciseId,
    startedAt,
    source,
    segments: [],
  }) as ProgressSet;
const sets = (exerciseId: string, startedAt: string, n: number) =>
  Array.from({ length: n }, () => set(exerciseId, startedAt));
const routine = (
  id: number,
  title: string,
  rows: SuggestionRoutine["rows"] = [],
  trainedAt: string | null = null
): SuggestionRoutine => ({ id, title, color: "#fff", trainedAt, rows });
const row = (exerciseId: string, n: number) => ({
  exerciseId,
  section: "main",
  sets: n,
  groupId: null,
});

const exercises = new Map(
  [
    ex("ringrow", "horizontal_pull"),
    ex("pullup", "vertical_pull"),
    ex("chinup", "vertical_pull"),
    ex("lever", "straight_arm"),
    ex("pushup", "horizontal_push"),
    ex("dip", "vertical_push"),
    ex("pike", "vertical_push"),
    ex("squat", "legs"),
    ex("lunge", "legs"),
    ex("hollow", "core"),
    ex("plank", "core"),
    ex("bridge", "mobility"),
    ex("gone", "horizontal_pull", { archived: true }),
  ].map(e => [e.id, e])
);
const seedOrder = new Map(
  ["gone", "ringrow", "chinup", "lever", "pushup", "pike", "lunge", "plank", "bridge"].map(
    (id, i) => [id, i]
  )
);
const now = new Date("2026-12-24T12:00:00Z");
// Every group at its minimum except the ones a test leaves out
const full = (but: string[] = []) =>
  [
    ...sets("pullup", "2026-12-20T10:00:00Z", 6),
    ...sets("ringrow", "2026-12-20T10:00:00Z", 6),
    ...sets("lever", "2026-12-20T10:00:00Z", 3),
    ...sets("pushup", "2026-12-20T10:00:00Z", 6),
    ...sets("dip", "2026-12-20T10:00:00Z", 6),
    ...sets("squat", "2026-12-20T10:00:00Z", 8),
    ...sets("hollow", "2026-12-20T10:00:00Z", 4),
    ...sets("bridge", "2026-12-20T10:00:00Z", 3),
  ].filter(s => !but.includes(exercises.get(s.exerciseId)!.pattern));
const base = { exercises, seedOrder, now, routines: [] as SuggestionRoutine[] };

const event = (start: string, rows: [string, number][], skipped = false): PlannedSession => ({
  kind: "event",
  start,
  rows: rows.map(([exerciseId, n]) => ({ exerciseId, sets: n })),
  presetId: 9,
  skipped,
});
const total = (w: NextWorkout | null) => w?.exercises.reduce((n, e) => n + e.sets, 0) ?? 0;

describe("nextWorkout", () => {
  it("is null when every group is in its range", () => {
    expect(nextWorkout({ ...base, sets: full() })).toBeNull();
  });

  it("picks the group furthest behind by share of its minimums", () => {
    // Legs 0 of 8 (all short) beats pull, 6 of 15 short
    const s = full(["legs", "vertical_pull", "horizontal_pull"]).concat(
      sets("pullup", "2026-12-20T10:00:00Z", 6)
    );
    expect(nextWorkout({ ...base, sets: s })?.family).toBe("legs");
  });

  it("leaves out the families in leaveOut", () => {
    // Legs would win (0 of 8); left out, pull is next (6 of 15 short)
    const s = full(["legs", "vertical_pull", "horizontal_pull"]).concat(
      sets("pullup", "2026-12-20T10:00:00Z", 6)
    );
    expect(nextWorkout({ ...base, sets: s, leaveOut: new Set<Family>(["legs"]) })?.family).toBe(
      "pull"
    );
    expect(nextWorkout({ ...base, sets: s, leaveOut: new Set<Family>(["legs", "pull"]) })).toBeNull();
  });

  it("on a fresh start picks Pull, or the group the goal focuses on", () => {
    // Every group is all short and never trained: the tie goes to the goal's focus first
    expect(nextWorkout({ ...base, sets: [] })?.family).toBe("pull");
    expect(nextWorkout({ ...base, sets: [], modes: { legs: "focus" } })?.family).toBe("legs");
  });

  it("leaves a group trained in the last 2 days to recover, even when it's the only one behind", () => {
    // Pull is further behind but was trained yesterday, so core goes first
    const s = full(["vertical_pull", "horizontal_pull", "straight_arm", "core"]).concat(
      sets("pullup", "2026-12-23T18:00:00Z", 2),
      sets("hollow", "2026-12-20T10:00:00Z", 2)
    );
    expect(nextWorkout({ ...base, sets: s })?.family).toBe("core");
    const only = full(["core"]).concat(sets("hollow", "2026-12-23T18:00:00Z", 1));
    expect(nextWorkout({ ...base, sets: only })).toBeNull();
  });

  it("counts only the last 7 days and leaves out log results", () => {
    const s = full(["legs"]).concat(sets("squat", "2026-12-16T10:00:00Z", 8), [
      set("squat", "2026-12-22T10:00:00Z", "log"),
    ]);
    const w = nextWorkout({ ...base, sets: s })!;
    expect(w.family).toBe("legs");
    expect(w.done).toBe(0);
    expect(w.target).toBe(8);
    expect(w.daysSince).toBe(8);
  });

  it("caps the session at 10 sets for the group, the pattern furthest behind first", () => {
    // Pull is 15 short (6 + 6 + 3); one session takes 10 of them, at most 4 sets an exercise
    const s = full(["vertical_pull", "horizontal_pull", "straight_arm"]).concat(
      [set("pullup", "2026-12-01T10:00:00Z")],
      [set("chinup", "2026-12-05T10:00:00Z")]
    );
    const w = nextWorkout({ ...base, sets: s })!;
    expect(w.family).toBe("pull");
    expect(w.exercises.map(e => [e.id, e.sets])).toEqual([
      ["chinup", 4],
      ["ringrow", 3],
      ["lever", 3],
    ]);
    expect(w.exercises[0].lastDone).toBe("2026-12-05T10:00:00Z");
    expect(w.exercises[1].lastDone).toBeNull();
  });

  it("caps one pattern at 6 sets, leaving out what its exercises can't hold", () => {
    // Legs 8 short: 6 in the session, but only lunge is left to do them (squat was never done)
    const s = full(["legs"]);
    const w = nextWorkout({ ...base, sets: s })!;
    expect(w.family).toBe("legs");
    expect(w.exercises.map(e => [e.id, e.sets])).toEqual([["lunge", 4]]);
  });

  it("adds exactly a small gap, with no padding", () => {
    const s = full(["core"]).concat(sets("hollow", "2026-12-20T10:00:00Z", 3));
    const w = nextWorkout({ ...base, sets: s })!;
    expect(w.exercises.map(e => [e.id, e.sets])).toEqual([["hollow", 1]]);
  });

  it("skips archived and warm-up exercises", () => {
    const w = nextWorkout({ ...base, sets: full(["horizontal_pull"]) })!;
    expect(w.exercises.map(e => e.id)).not.toContain("gone");
  });

  it("counts the routine's own sets, and doesn't suggest its exercises again", () => {
    const routines = [
      routine(1, "Push", [row("pushup", 9)]),
      routine(2, "Upper", [row("pullup", 4)]),
    ];
    const s = full(["vertical_pull", "horizontal_pull", "straight_arm"]);
    const w = nextWorkout({ ...base, routines, sets: s })!;
    // Upper has the most pull sets; its 4 pull-ups leave 6 of the session's 10
    expect(w.routine?.id).toBe(2);
    expect(w.exercises.map(e => e.id)).not.toContain("pullup");
    expect(total(w)).toBe(6);
    // Picked as Push, nothing of pull is in the routine: the full 10
    const push = nextWorkout({ ...base, routines, sets: s, picked: 1 })!;
    expect(push.routine?.id).toBe(1);
    expect(total(push)).toBe(10);
  });

  it("adds nothing when the routine already covers the gap", () => {
    const routines = [routine(1, "Pull", [row("pullup", 6)])];
    const w = nextWorkout({ ...base, routines, sets: full(["vertical_pull"]) })!;
    expect(w.exercises).toEqual([]);
    expect(coveredText(w)).toBe("Pull covers it as it is");
  });

  it("counts sets planned in the next 2 days as done, but not later or skipped ones", () => {
    const s = full(["core"]);
    const soon = event("2026-12-25T18:00:00Z", [["hollow", 4]]);
    expect(nextWorkout({ ...base, sets: s, planned: [soon] })).toBeNull();
    const later = event("2026-12-28T18:00:00Z", [["hollow", 4]]);
    expect(nextWorkout({ ...base, sets: s, planned: [later] })?.family).toBe("core");
    const skipped = event("2026-12-25T18:00:00Z", [["hollow", 4]], true);
    expect(nextWorkout({ ...base, sets: s, planned: [skipped] })?.family).toBe("core");
    // A missed day earlier in the week isn't still to come
    const missed = event("2026-12-22T18:00:00Z", [["hollow", 4]]);
    expect(nextWorkout({ ...base, sets: s, planned: [missed] })?.family).toBe("core");
  });

  it("stays under the volume warning's line", () => {
    // Legs averaged 4 a week, so 8 this week would warn (ceiling 7); 3 are planned tomorrow
    const s = full(["legs"]).concat(
      ...["2026-11-24", "2026-12-01", "2026-12-08", "2026-12-15"].map(d =>
        sets("squat", `${d}T10:00:00Z`, 4)
      )
    );
    const planned = [event("2026-12-25T10:00:00Z", [["lunge", 3]])];
    const w = nextWorkout({ ...base, sets: s, planned })!;
    expect(w.family).toBe("legs");
    expect(w.planned).toBe(3);
    // The gap is 5, the session cap 6, but 3 planned + 4 reaches the ceiling of 7
    expect(total(w)).toBe(4);
  });

  it("measures against the goal's ranges", () => {
    // In focus, core's minimum rises above the 4 sets done
    expect(nextWorkout({ ...base, sets: full(), modes: { core: "focus" } })?.family).toBe("core");
  });
});

describe("the short patterns", () => {
  it("counts only the pattern that is short, not the whole group", () => {
    // Push is picked for horizontal push (0 of 6) while vertical push is far over (20)
    const s = full(["vertical_push", "horizontal_push"]).concat(
      sets("dip", "2026-12-20T10:00:00Z", 20)
    );
    const w = nextWorkout({ ...base, sets: s })!;
    expect(w.family).toBe("push");
    expect(w.short).toEqual(["horizontal_push"]);
    expect([w.done, w.target]).toEqual([0, 6]);
    expect(w.daysSince).toBeNull();
    expect(nextTitle(w)).toBe("Horizontal push is behind");
    expect(nextWhy(w)).toEqual({
      count: "0 of 6",
      rest: " horizontal push sets in the last 7 days. No horizontal push sets logged yet.",
    });
    expect(nudgeContent(w).body).toMatch(/^0 of 6 sets in the last 7 days\./);
  });

  it("names the group when every pattern of it is short", () => {
    const w = nextWorkout({ ...base, sets: full(["vertical_push", "horizontal_push"]) })!;
    expect(w.short).toEqual(["vertical_push", "horizontal_push"]);
    expect(nextTitle(w)).toBe("Push is behind");
  });

  it("names two short patterns of three", () => {
    const s = full(["vertical_pull", "straight_arm"]);
    const w = nextWorkout({ ...base, sets: s })!;
    expect(w.family).toBe("pull");
    expect([w.done, w.target]).toEqual([0, 9]);
    expect(nextTitle(w)).toBe("Vertical pull and straight arm are behind");
    expect(nextWhy(w).rest).toContain(" vertical pull and straight arm sets in the last 7 days");
  });
});

describe("nextWhy", () => {
  it("names the count and when the group was last trained", () => {
    const w: NextWorkout = {
      family: "pull",
      short: ["vertical_pull", "horizontal_pull", "straight_arm"],
      done: 5,
      target: 15,
      planned: 0,
      daysSince: 6,
      exercises: [],
      routine: null,
    };
    expect(nextWhy(w)).toEqual({
      count: "5 of 15",
      rest: " pull sets in the last 7 days. Last pull sets were 6 days ago.",
    });
    expect(nextWhy({ ...w, daysSince: null }).rest).toContain("No pull sets logged yet.");
  });
});

describe("isFreeDay", () => {
  // Midday local, so the day doesn't shift with the test machine's zone
  const at = new Date(2026, 11, 24, 12);
  const iso = (h: number) => new Date(2026, 11, 24, h).toISOString();
  const none = {
    planned: [],
    sets: [],
    away: new Set<string>(),
    events: new Set<string>(),
    now: at,
  };

  it("is free with nothing planned, done or away", () => {
    expect(isFreeDay(none)).toBe(true);
  });

  it("isn't with a routine event today, Rest included, unless it was skipped", () => {
    const event = { kind: "event" as const, start: iso(18), rows: [], presetId: 1 };
    expect(isFreeDay({ ...none, planned: [event] })).toBe(false);
    expect(isFreeDay({ ...none, planned: [{ ...event, skipped: true }] })).toBe(true);
    // Tomorrow's doesn't count
    expect(
      isFreeDay({
        ...none,
        planned: [{ ...event, start: new Date(2026, 11, 25, 9).toISOString() }],
      })
    ).toBe(true);
  });

  it("isn't with a workout in progress or a set logged today", () => {
    expect(isFreeDay({ ...none, planned: [{ kind: "active", start: iso(9), rows: [] }] })).toBe(
      false
    );
    expect(isFreeDay({ ...none, sets: [set("squat", iso(8))] })).toBe(false);
    expect(isFreeDay({ ...none, sets: [set("squat", iso(8), "log")] })).toBe(true);
  });

  it("isn't with a typed event today, such as a run", () => {
    expect(isFreeDay({ ...none, events: new Set(["2026-12-24"]) })).toBe(false);
    expect(isFreeDay({ ...none, events: new Set(["2026-12-25"]) })).toBe(true);
  });

  it("isn't on a trip or busy day", () => {
    expect(isFreeDay({ ...none, away: new Set(["2026-12-24"]) })).toBe(false);
  });
});

describe("nudgeContent", () => {
  it("names the group, the count and the exercises", () => {
    const w: NextWorkout = {
      family: "pull",
      short: ["vertical_pull", "horizontal_pull", "straight_arm"],
      done: 5,
      target: 15,
      planned: 0,
      daysSince: 6,
      exercises: [1, 2, 3, 4].map(i => ({
        id: `e${i}`,
        name: "e",
        pattern: "core",
        sets: 3,
        lastDone: null,
      })),
      routine: null,
    };
    expect(nudgeContent(w)).toEqual({
      title: "Pull is behind",
      body: "5 of 15 sets in the last 7 days. Tap for 4 exercises to add.",
    });
  });
});

describe("nextWorkout with a level", () => {
  // Library ids, so their tags are read: Pistol squat is advanced, the diagonal bound beginner
  const PISTOL = "d6d4e589-9336-41b7-824f-019bc6b389e3";
  const BOUND = "379f1246-850f-57a8-8618-4c6e6913f72e";
  const input = {
    ...base,
    exercises: new Map<string, ProgressExercise>([
      ...exercises,
      [PISTOL, ex(PISTOL, "legs")],
      [BOUND, ex(BOUND, "legs")],
    ]),
    seedOrder: new Map([
      [PISTOL, 0],
      [BOUND, 1],
    ]),
  };
  const ids = (w: NextWorkout | null) => w?.exercises.map(e => e.id);

  it("puts exercises nearer the level first among ones never done", () => {
    const s = full(["legs"]);
    expect(ids(nextWorkout({ ...input, sets: s }))).toEqual([PISTOL, BOUND]);
    expect(ids(nextWorkout({ ...input, sets: s, level: "new" }))).toEqual([BOUND, PISTOL]);
    expect(ids(nextWorkout({ ...input, sets: s, level: "advanced" }))).toEqual([PISTOL, BOUND]);
  });

  it("keeps an exercise done recently in its place", () => {
    // Done 10 days ago: outside the 7-day count, but still the latest done
    const s = full(["legs"]).concat(sets(PISTOL, "2026-12-14T10:00:00Z", 2));
    expect(ids(nextWorkout({ ...input, sets: s, level: "new" }))).toEqual([PISTOL, BOUND]);
  });
});

describe("isEmptyWeek", () => {
  // now is Thursday 24 Dec; the week ends Monday 28 Dec
  it("is empty with nothing finished and nothing planned", () => {
    expect(isEmptyWeek({ sets: [], planned: [], now })).toBe(true);
  });

  it("isn't once anything is finished", () => {
    expect(isEmptyWeek({ sets: [set("pullup", "2026-12-20T10:00:00Z")], planned: [], now })).toBe(
      false
    );
  });

  it("isn't with a session planned from today to the week's end", () => {
    expect(isEmptyWeek({ sets: [], planned: [event("2026-12-26T10:00:00Z", [])], now })).toBe(
      false
    );
  });

  it("is with only past, skipped or next week's sessions", () => {
    const planned = [
      event("2026-12-23T10:00:00Z", []),
      event("2026-12-26T10:00:00Z", [], true),
      event("2026-12-29T10:00:00Z", []),
    ];
    expect(isEmptyWeek({ sets: [], planned, now })).toBe(true);
  });

  it("isn't while a workout is in progress", () => {
    const active: PlannedSession = { kind: "active", start: "2026-12-20T10:00:00Z", rows: [] };
    expect(isEmptyWeek({ sets: [], planned: [active], now })).toBe(false);
  });
});
