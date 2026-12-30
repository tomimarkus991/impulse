import { describe, expect, it } from "@jest/globals";
import type { SetDraft } from "../../types";
import type { Watched } from "../index";
import {
  easeInstead,
  easedLoadText,
  leaveOut,
  exerciseLine,
  firstSentence,
  guardrailRowKinds,
  startCards,
  undoConfirm,
  undoLosses,
  workoutLines,
} from "../startCards";
import type { GuardrailAction, WeGuardrail } from "../types";

const watched = (extra: Partial<Watched>): Watched => ({
  rule: "rampUp",
  key: "k",
  severity: "amber",
  subject: "",
  title: "",
  reason: "",
  level: 1,
  fix: null,
  state: "open",
  action: null,
  ...extra,
});

const action = (extra: Partial<GuardrailAction>): GuardrailAction => ({
  id: "a",
  key: "k",
  kind: "fix",
  fix: null,
  level: 1,
  createdAt: "2026-12-01T10:00:00.000Z",
  until: null,
  appliedWorkoutId: null,
  undoneAt: null,
  ...extra,
});

const g = (extra: Partial<WeGuardrail>): WeGuardrail => ({
  actionIds: ["a"],
  plannedSetsBefore: 3,
  loadPct: null,
  noBump: false,
  added: false,
  skipped: false,
  undone: false,
  ...extra,
});

const ex = (exerciseId: string, pattern: string | null, extra = {}) => ({
  exerciseId,
  pattern,
  section: "main",
  status: "planned",
  ...extra,
});

const STARTED = { id: "w", startedAt: "2026-12-08T09:00:00.000Z" };

describe("startCards", () => {
  const exercises = [ex("pullup", "vertical_pull"), ex("bench", "horizontal_push")];

  it("keeps open ramp-up, deload and empty warnings for any workout", () => {
    const ws = [
      watched({ rule: "rampUp", key: "r" }),
      watched({ rule: "deload", key: "d" }),
      watched({ rule: "empty", key: "e" }),
    ];
    expect(startCards(ws, [], exercises, STARTED).map(w => w.key)).toEqual(["r", "d", "e"]);
  });

  it("drops queued and active warnings, and dropped-out ones", () => {
    const ws = [
      watched({ key: "q", state: "queued" }),
      watched({ key: "a", state: "active" }),
      watched({ rule: "droppedOut", key: "o", fix: { kind: "addBack", exerciseId: "x" } }),
    ];
    expect(startCards(ws, [], exercises, STARTED)).toEqual([]);
  });

  it("keeps a volume warning only when an exercise has its pattern", () => {
    const cap = (pattern: string) =>
      watched({
        rule: "volume",
        key: pattern,
        fix: { kind: "cap", pattern, maxSets: 4, weekEnd: "2026-12-14" },
      });
    const out = startCards([cap("vertical_pull"), cap("squat")], [], exercises, STARTED);
    expect(out.map(w => w.key)).toEqual(["vertical_pull"]);
  });

  it("keeps a pain warning only when an exercise is in its skip list", () => {
    const skip = (key: string, ids: string[]) =>
      watched({
        rule: "pain",
        key,
        fix: {
          kind: "skip",
          exerciseIds: ids,
          spot: { kind: "joint", part: "elbow", side: "left" },
        },
      });
    const out = startCards([skip("p1", ["bench"]), skip("p2", ["dip"])], [], exercises, STARTED);
    expect(out.map(w => w.key)).toEqual(["p1"]);
  });

  it("keeps a pain warning when an exercise loads its spot, skipping those too", () => {
    const traps = { kind: "muscle" as const, part: "traps", side: "right" as const };
    const sore = watched({ rule: "pain", key: "pain:traps", spot: traps });
    const red = watched({
      rule: "pain",
      key: "pain:traps",
      severity: "red",
      fix: { kind: "skip", exerciseIds: ["shrug"], spot: traps },
    });
    const work = [
      ex("hs", "vertical_push", { regions: ["shoulder", "traps", "wrist"] }),
      ex("curl", "arms", { regions: ["biceps"] }),
      ex("shrug", "arms", { regions: [] }),
    ];
    expect(startCards([sore], [], work, STARTED)).toMatchObject([
      { key: "pain:traps", fix: { kind: "skip", exerciseIds: ["hs"], spot: traps } },
    ]);
    expect(startCards([red], [], work, STARTED)).toMatchObject([
      { fix: { kind: "skip", exerciseIds: ["shrug", "hs"], spot: traps } },
    ]);
    expect(startCards([sore], [], [ex("curl", "arms", { regions: ["biceps"] })], STARTED)).toEqual(
      []
    );
  });

  it("eases back in when the warning says so, naming this workout's exercises", () => {
    const traps = { kind: "muscle" as const, part: "traps", side: null };
    const work = [
      ex("hs", "vertical_push", { regions: ["traps"] }),
      ex("hs", "vertical_push", { regions: ["traps"] }),
      ex("shrug", "arms", { regions: [] }),
      ex("curl", "arms", { regions: ["biceps"] }),
    ];
    const old = watched({ rule: "pain", key: "pain:traps", spot: traps, painFix: "easeSpot" });
    expect(startCards([old], [], work, STARTED)).toMatchObject([
      { fix: { kind: "easeSpot", exerciseIds: ["hs"], spot: traps, step: 1 }, here: ["hs"] },
    ]);
    const red = watched({
      rule: "pain",
      key: "pain:traps",
      severity: "red",
      spot: traps,
      painFix: "easeSpot",
      fix: { kind: "easeSpot", exerciseIds: ["shrug", "dip"], spot: traps, step: 1 },
    });
    expect(startCards([red], [], work, STARTED)).toMatchObject([
      {
        fix: { kind: "easeSpot", exerciseIds: ["shrug", "dip", "hs"], step: 1 },
        here: ["hs", "shrug"],
      },
    ]);
  });

  it("names this workout's exercises a skip card skips", () => {
    const traps = { kind: "muscle" as const, part: "traps", side: null };
    const red = watched({
      rule: "pain",
      key: "pain:traps",
      spot: traps,
      fix: { kind: "skip", exerciseIds: ["dip"], spot: traps },
    });
    const work = [ex("hs", "vertical_push", { regions: ["traps"] })];
    expect(startCards([red], [], work, STARTED)).toMatchObject([
      { fix: { kind: "skip", exerciseIds: ["dip", "hs"] }, here: ["hs"] },
    ]);
  });

  it("matches a joint warning to an exercise's muscle of the same place", () => {
    const neck = watched({
      rule: "pain",
      key: "pain:traps",
      spot: { kind: "joint", part: "trapezius_neck", side: null },
    });
    expect(
      startCards([neck], [], [ex("row", "horizontal_pull", { regions: ["traps"] })], STARTED)
    ).toHaveLength(1);
  });

  it("shows a massage warning on the exercises that load any of its regions, skipping them", () => {
    const traps = { kind: "muscle" as const, part: "traps", side: null };
    const massage = watched({
      rule: "massage",
      key: "massage:m1",
      spot: traps,
      regions: ["traps", "upper_back"],
      fix: { kind: "skip", exerciseIds: [], spot: traps },
      startOnly: true,
    });
    const work = [
      ex("shrug", "arms", { regions: ["traps"] }),
      ex("row", "horizontal_pull", { regions: ["upper_back", "biceps"] }),
      ex("squat", "squat", { regions: ["quads", "knee"] }),
      ex("face", "arms", { regions: ["upper_back"], section: "warmup" }),
    ];
    expect(startCards([massage], [], work, STARTED)).toMatchObject([
      { key: "massage:m1", fix: { kind: "skip", exerciseIds: ["shrug", "row"], spot: traps } },
    ]);
    expect(
      startCards([massage], [], [ex("squat", "squat", { regions: ["quads"] })], STARTED)
    ).toEqual([]);
  });

  it("ignores warm-up section and skipped exercises", () => {
    const w = watched({
      rule: "volume",
      key: "v",
      fix: { kind: "cap", pattern: "vertical_pull", maxSets: 4, weekEnd: "2026-12-14" },
    });
    const only = [
      ex("pullup", "vertical_pull", { section: "warmup" }),
      ex("chin", "vertical_pull", { status: "skipped" }),
    ];
    expect(startCards([w], [], only, STARTED)).toEqual([]);
  });

  it("hides a warning overridden since the workout started, not one overridden before", () => {
    const w = watched({ key: "r" });
    const before = action({ key: "r", kind: "override", createdAt: "2026-12-07T09:00:00.000Z" });
    const after = action({ key: "r", kind: "override", createdAt: "2026-12-08T09:05:00.000Z" });
    expect(startCards([w], [before], exercises, STARTED)).toHaveLength(1);
    expect(startCards([w], [after], exercises, STARTED)).toEqual([]);
  });

  it("hides a warning whose fix is already written into this workout, until it is undone", () => {
    // A lighter day is no longer live once applied, so watchList calls it open again
    const w = watched({ rule: "empty", key: "e", fix: { kind: "lighter" } });
    const here = action({ key: "e", fix: { kind: "lighter" }, appliedWorkoutId: "w" });
    const earlier = action({ key: "e", fix: { kind: "lighter" }, appliedWorkoutId: "w0" });
    const undone = { ...here, undoneAt: "2026-12-08T09:10:00.000Z" };
    expect(startCards([w], [here], exercises, STARTED)).toEqual([]);
    expect(startCards([w], [earlier], exercises, STARTED)).toHaveLength(1);
    expect(startCards([w], [undone], exercises, STARTED)).toHaveLength(1);
  });
});

describe("easeInstead", () => {
  const traps = { kind: "muscle" as const, part: "traps", side: null };
  it("turns a pain skip card into easing the same exercises back in", () => {
    const w = watched({
      rule: "pain",
      fix: { kind: "skip", exerciseIds: ["dip", "hs"], spot: traps },
    });
    expect(easeInstead(w)?.fix).toEqual({
      kind: "easeSpot",
      exerciseIds: ["dip", "hs"],
      spot: traps,
      step: 1,
    });
  });
  it("is null for an ease card and a massage skip", () => {
    const ease = watched({
      rule: "pain",
      fix: { kind: "easeSpot", exerciseIds: ["dip"], spot: traps, step: 1 },
    });
    const massage = watched({
      rule: "massage",
      fix: { kind: "skip", exerciseIds: ["dip"], spot: traps },
    });
    expect(easeInstead(ease)).toBeNull();
    expect(easeInstead(massage)).toBeNull();
  });
});

describe("leaveOut", () => {
  const traps = { kind: "muscle" as const, part: "traps", side: null };
  it("takes the unticked chips out of the fix, for the whole climb, and keeps the rest", () => {
    const w = watched({
      rule: "pain",
      here: ["dip", "hs", "raise"],
      fix: { kind: "easeSpot", exerciseIds: ["other", "dip", "hs", "raise"], spot: traps, step: 1 },
    });
    const out = leaveOut(w, new Set(["raise", "dip"]));
    expect(out.fix).toEqual({
      kind: "easeSpot",
      exerciseIds: ["other", "hs"],
      spot: traps,
      step: 1,
    });
    expect(out.here).toEqual(["hs"]);
  });
  it("leaves a skip's ids the same way, and nothing left out changes nothing", () => {
    const w = watched({
      rule: "pain",
      here: ["dip", "hs"],
      fix: { kind: "skip", exerciseIds: ["dip", "hs"], spot: traps },
    });
    expect(leaveOut(w, new Set(["hs"])).fix).toEqual({
      kind: "skip",
      exerciseIds: ["dip"],
      spot: traps,
    });
    expect(leaveOut(w, new Set())).toBe(w);
  });
});

describe("firstSentence", () => {
  it("cuts at the first full stop", () => {
    expect(firstSentence("One thing. Another thing.")).toBe("One thing.");
  });
  it("keeps a text with one sentence", () => {
    expect(firstSentence("Just one.")).toBe("Just one.");
    expect(firstSentence("No stop")).toBe("No stop");
  });
});

describe("workoutLines", () => {
  it("shows the ease-in day and % from the exercises' load %", () => {
    const a = action({ id: "a", fix: { kind: "easeIn", step: 2 }, appliedWorkoutId: "w" });
    expect(workoutLines([a], [g({ loadPct: 0.8, noBump: true })])).toEqual([
      { actionId: "a", text: "Easing in · day 2 of 3 · 80%", hero: "easing in 80%" },
    ]);
  });

  it("falls back to the action's step without a load %", () => {
    const a = action({ id: "a", fix: { kind: "easeIn", step: 1 } });
    expect(workoutLines([a], [g({ noBump: true })])[0].text).toBe("Easing in · day 1 of 3 · 60%");
  });

  it("shows the step of easing a spot back in from the exercises", () => {
    const spot = { kind: "muscle" as const, part: "traps", side: "right" as const };
    const a = action({
      id: "s",
      fix: { kind: "easeSpot", exerciseIds: ["x"], spot, step: 3 },
      appliedWorkoutId: "w",
    });
    expect(workoutLines([a], [g({ actionIds: ["s"], easeStep: 2, loadPct: 0.8 })])).toEqual([
      { actionId: "s", text: "Easing traps back in · step 2 of 3", hero: null },
    ]);
  });

  it("shows a deload and a lighter day", () => {
    const d = action({ id: "d", fix: { kind: "deload", until: "2026-12-15T00:00:00.000Z" } });
    const l = action({ id: "l", fix: { kind: "lighter" } });
    expect(workoutLines([d, l], [g({ actionIds: ["d", "l"], noBump: true })])).toEqual([
      { actionId: "d", text: "Lighter week · half the sets", hero: null },
      { actionId: "l", text: "Lighter day · 70% of sets", hero: null },
    ]);
  });

  it("leaves out undone actions, undone exercises and per-exercise fixes", () => {
    const e = action({ id: "e", fix: { kind: "easeIn", step: 1 } });
    const u = action({ id: "u", fix: { kind: "lighter" }, undoneAt: "2026-12-08T10:00:00Z" });
    const c = action({
      id: "c",
      fix: { kind: "cap", pattern: "x", maxSets: 2, weekEnd: "2026-12-14" },
    });
    expect(
      workoutLines(
        [e, u, c],
        [g({ actionIds: ["e"], undone: true }), g({ actionIds: ["u", "c"] }), null]
      )
    ).toEqual([]);
  });
});

describe("exerciseLine", () => {
  const byId = (...as: GuardrailAction[]) => new Map(as.map(a => [a.id, a]));

  it("is null without a live guardrail", () => {
    expect(exerciseLine(null, byId(), 2, null)).toBeNull();
    expect(exerciseLine(g({ undone: true, loadPct: 0.6 }), byId(), 2, null)).toBeNull();
  });

  it("shows an ease-in's %, sets and load", () => {
    expect(exerciseLine(g({ loadPct: 0.6 }), byId(), 2, "+12 kg")).toBe("60% · 2 sets, +12 kg");
    expect(exerciseLine(g({ loadPct: 0.8 }), byId(), 1, null)).toBe("80% · 1 set");
  });

  it("shows added back and skipped with the spot", () => {
    expect(exerciseLine(g({ added: true }), byId(), 3, null)).toBe("Added back");
    // Rows from before addedBy: the first action added it
    expect(exerciseLine(g({ added: true, actionIds: ["a"] }), byId(), 3, null)).toBe("Added back");
    const ease = action({ id: "e", fix: { kind: "easeIn", step: 1 } });
    expect(
      exerciseLine(
        g({ added: true, addedBy: "a", actionIds: ["a", "e"], loadPct: 0.6, noBump: true }),
        byId(ease),
        2,
        "+12 kg"
      )
    ).toBe("Added back · 60% · 2 sets, +12 kg");
    const skip = action({
      id: "a",
      fix: {
        kind: "skip",
        exerciseIds: ["x"],
        spot: { kind: "joint", part: "elbow", side: "left" },
      },
    });
    expect(exerciseLine(g({ skipped: true }), byId(skip), 3, null)).toMatch(/^Skipped · .*elbow/i);
  });

  it("names the exercise an easier step stands in for", () => {
    const names = new Map([["dip", "Dip"]]);
    const swapped = g({ swappedFrom: "dip", easeStep: 1, noBump: true });
    expect(exerciseLine(swapped, byId(), 3, null, names)).toBe("Easier step for Dip");
    expect(exerciseLine(swapped, byId(), 3, null)).toBe("Easier step");
  });

  it("names a cap, a deload and a lighter day", () => {
    const cap = action({
      id: "a",
      fix: { kind: "cap", pattern: "x", maxSets: 2, weekEnd: "2026-12-14" },
    });
    expect(exerciseLine(g({}), byId(cap), 2, null)).toBe("Capped · 2 sets");
    const d = action({ id: "a", fix: { kind: "deload", until: "2026-12-15T00:00:00Z" } });
    expect(exerciseLine(g({ noBump: true }), byId(d), 2, null)).toBe("Lighter week · 2 sets");
    const l = action({ id: "a", fix: { kind: "lighter" } });
    expect(exerciseLine(g({ noBump: true }), byId(l), 3, null)).toBe("Lighter · 3 sets");
  });

  it("marks a required spot drill with 🛡, and one skipped with its warm-up", () => {
    const ease = action({
      id: "a",
      fix: {
        kind: "easeSpot",
        exerciseIds: ["x"],
        spot: { kind: "muscle", part: "traps", side: null },
        step: 2,
      },
    });
    const drill = g({ drill: true, added: true, addedBy: "a" });
    expect(exerciseLine(drill, byId(ease), 1, null)).toBe("🛡 Warm-up for easing traps back in");
    expect(exerciseLine({ ...drill, skipped: true }, byId(ease), 1, null)).toBe(
      "🛡 Skipped · traps warm-up"
    );
    expect(exerciseLine(drill, byId(), 1, null)).toBe("🛡 Warm-up first");
  });

  it("falls back to the set count when the actions aren't loaded", () => {
    expect(exerciseLine(g({}), byId(), 2, null)).toBe("Fewer sets · 2 sets");
  });
});

const row = (loadKg: number | null, warmup = false, bands: SetDraft["segments"][0]["bands"] = []) =>
  ({
    warmup,
    segments: [{ kind: "work", side: "both", reps: 5, seconds: null, loadKg, bands }],
  }) as unknown as SetDraft;

describe("easedLoadText", () => {
  it("is the first working row's kg, + for bodyweight exercises", () => {
    expect(easedLoadText([row(5, true), row(12), row(12)], "bodyweight")).toBe("+12 kg");
    expect(easedLoadText([row(48)], "external")).toBe("48 kg");
  });
  it("is null without kg", () => {
    expect(easedLoadText([row(null), null], "bodyweight")).toBeNull();
  });
});

describe("guardrailRowKinds", () => {
  it("marks rows whose kg or bands changed", () => {
    const before = [
      row(5, true),
      row(20),
      row(null, false, [{ equipmentId: "b1", wraps: 1 }]),
      null,
    ];
    const after = [before[0], row(12), row(null, false, [{ equipmentId: "b2", wraps: 1 }]), null];
    expect(guardrailRowKinds(before, after)).toEqual([null, "kg", "band", null]);
  });
  it("marks nothing when the rows are the same", () => {
    const rows = [row(20)];
    expect(guardrailRowKinds(rows, rows)).toEqual([null]);
  });
});

describe("undoLosses and undoConfirm", () => {
  const wes = [
    { id: "1", name: "Dips", guardrail: g({ actionIds: ["a"], added: true }), sets: 2 },
    { id: "2", name: "Rows", guardrail: g({ actionIds: ["a"], added: true }), sets: 0 },
    { id: "3", name: "Bench", guardrail: g({ actionIds: ["a"] }), sets: 4 },
    { id: "4", name: "Curl", guardrail: g({ actionIds: ["b"], added: true }), sets: 1 },
    {
      id: "5",
      name: "Fly",
      guardrail: g({ actionIds: ["a"], added: true, undone: true }),
      sets: 3,
    },
  ];

  it("lists added exercises with logged sets that Undo would remove", () => {
    expect(undoLosses(wes, { weId: "1" })).toEqual([{ name: "Dips", sets: 2 }]);
    expect(undoLosses(wes, { weId: "3" })).toEqual([]);
    expect(undoLosses(wes, { actionId: "a" })).toEqual([{ name: "Dips", sets: 2 }]);
  });

  it("keeps an exercise another add-back added out of an action's losses", () => {
    // Added by "add", later eased in by "ease": undoing the ease-in keeps it
    const eased = [
      {
        id: "1",
        name: "Dips",
        guardrail: g({ actionIds: ["add", "ease"], addedBy: "add", added: true, loadPct: 0.6 }),
        sets: 2,
      },
    ];
    expect(undoLosses(eased, { actionId: "ease" })).toEqual([]);
    expect(undoLosses(eased, { actionId: "add" })).toEqual([{ name: "Dips", sets: 2 }]);
    expect(undoLosses(eased, { weId: "1" })).toEqual([{ name: "Dips", sets: 2 }]);
  });

  it("keeps a spot drill out of the workout-wide losses: a drill with sets stays", () => {
    const drill = [
      { id: "d", name: "Neck circles", guardrail: g({ drill: true, added: true }), sets: 1 },
    ];
    expect(undoLosses(drill, { actionId: "a" })).toEqual([]);
    expect(undoLosses(drill, { weId: "d" })).toEqual([{ name: "Neck circles", sets: 1 }]);
  });

  it("asks like Remove exercise does", () => {
    expect(undoConfirm([])).toBeNull();
    expect(undoConfirm([{ name: "Dips", sets: 1 }])).toEqual({
      title: "Remove Dips?",
      message: "Its 1 logged set is deleted too.",
    });
    expect(
      undoConfirm([
        { name: "Dips", sets: 2 },
        { name: "Curl", sets: 1 },
      ])
    ).toEqual({
      title: "Remove Dips and Curl?",
      message: "Their 3 logged sets are deleted too.",
    });
  });
});
