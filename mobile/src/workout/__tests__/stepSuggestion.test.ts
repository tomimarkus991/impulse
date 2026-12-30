import { describe, expect, it } from "@jest/globals";
import { type PlannedLoad, stepSuggestion } from "../progression";
import { stepReason } from "../stepText";
import type { HistoryEntry, SegmentDraft, SetDraft } from "../types";

const ex = (id: string, links: [string, number][] | null = null, archived = false) => ({
  id,
  archived,
  progressions: JSON.stringify((links ?? []).map(([of, step]) => ({ of, step }))),
});
const pike = ex("pike", [["hspu", 1]]);
const wall = ex("wall-hspu", [["hspu", 2]]);
const hspu = ex("hspu");
const all = [pike, wall, hspu];
const lone = ex("lone");

const row = (p: Partial<SegmentDraft>): SetDraft => ({
  warmup: false,
  segments: [
    { kind: "full", side: "both", reps: null, seconds: null, loadKg: null, bands: [], ...p },
  ],
});
const hit = (n = 12) => [row({ reps: n }), row({ reps: n }), row({ reps: n })];
let day = 30;
const entry = (sets: SetDraft[], p: Partial<HistoryEntry> = {}): HistoryEntry => ({
  workoutExerciseId: `we-${day}`,
  presetId: 1,
  startedAt: `2026-11-${String(day--).padStart(2, "0")}T08:00:00.000Z`,
  sets,
  targetMax: 12,
  plannedSets: 3,
  source: "app",
  ...p,
});
/** Newest first, as loadHistory gives them */
const history = (...list: SetDraft[][]) => {
  day = 30;
  return list.map(s => entry(s));
};
const base = {
  exercise: { ...pike, kind: "reps" as const },
  all,
  presetId: 1,
  loadStepKg: null,
  stepSeenAt: null,
  blocked: false,
  planned: { loadKg: null, setLoadsKg: null, bands: null } as PlannedLoad,
};

describe("stepSuggestion", () => {
  it("suggests the next harder step after 2 workouts in a row at the top", () => {
    const out = stepSuggestion({ ...base, history: history(hit(), hit()) });
    expect(out).toEqual({
      kind: "step",
      steps: [wall],
      targetMax: 12,
      seenAt: "2026-11-30T08:00:00.000Z",
    });
  });

  it("needs 2 in a row: one good workout isn't enough", () => {
    expect(stepSuggestion({ ...base, history: history(hit()) })).toBeNull();
  });

  it("a miss in the last 2 resets it", () => {
    const missed = [...hit().slice(0, 2), row({ reps: 11 })];
    expect(stepSuggestion({ ...base, history: history(hit(), missed, hit()) })).toBeNull();
  });

  it("needs at least the planned count of work sets", () => {
    expect(stepSuggestion({ ...base, history: history(hit(), hit().slice(0, 2)) })).toBeNull();
  });

  it("a kg or band set in between resets it", () => {
    const kg = [row({ reps: 12, loadKg: 5 }), ...hit().slice(1)];
    const band = [row({ reps: 12, bands: [{ equipmentId: "b", wraps: 1 }] }), ...hit().slice(1)];
    expect(stepSuggestion({ ...base, history: history(hit(), kg, hit()) })).toBeNull();
    expect(stepSuggestion({ ...base, history: history(hit(), band, hit()) })).toBeNull();
  });

  it("a skipped card neither counts nor resets", () => {
    const h = history(hit(), [], hit());
    expect(stepSuggestion({ ...base, history: h })?.kind).toBe("step");
  });

  it("only counts app workouts of the same routine", () => {
    day = 30;
    const notion = [entry(hit()), entry(hit(), { source: "notion" }), entry(hit())];
    expect(stepSuggestion({ ...base, history: notion })?.kind).toBe("step");
    day = 30;
    const other = [entry(hit()), entry(hit(), { presetId: 2 })];
    expect(stepSuggestion({ ...base, history: other })).toBeNull();
  });

  it("is only for workouts started from a routine", () => {
    expect(stepSuggestion({ ...base, presetId: null, history: history(hit(), hit()) })).toBeNull();
  });

  it("skips archived steps", () => {
    const archivedWall = ex("wall-hspu", [["hspu", 2]], true);
    const out = stepSuggestion({
      ...base,
      all: [pike, archivedWall, hspu],
      history: history(hit(), hit()),
    });
    expect(out).toMatchObject({ kind: "step", steps: [hspu] });
  });

  it("gives one step per ladder", () => {
    const pushUp = ex("push-up", [
      ["hspu", 1],
      ["one-arm", 1],
    ]);
    const archer = ex("archer", [["one-arm", 2]]);
    const oneArm = ex("one-arm");
    const list = [pushUp, ex("pike", [["hspu", 2]]), hspu, archer, oneArm];
    const out = stepSuggestion({
      ...base,
      exercise: { ...pushUp, kind: "reps" },
      all: list,
      history: history(hit(), hit()),
    });
    expect(out?.kind === "step" && out.steps.map(s => s.id)).toEqual(["pike", "archer"]);
  });

  it("a harder step beats add weight; with none, reps get + the kg step", () => {
    const top = {
      ...base,
      exercise: { ...hspu, kind: "reps" as const },
      history: history(hit(), hit()),
    };
    expect(stepSuggestion(top)).toMatchObject({ kind: "weight", kg: 1 });
    expect(stepSuggestion({ ...top, loadStepKg: 2.5 })).toMatchObject({ kind: "weight", kg: 2.5 });
    expect(stepSuggestion({ ...top, exercise: { ...lone, kind: "reps" }, all: [lone] })?.kind).toBe(
      "weight"
    );
  });

  it("a hold with a harder step gets it; with none, nothing", () => {
    const hold = (s: number) => [row({ seconds: s }), row({ seconds: s }), row({ seconds: s })];
    const h = { ...base, history: history(hold(30), hold(30)) };
    day = 30;
    const holdHistory = [entry(hold(30), { targetMax: 30 }), entry(hold(30), { targetMax: 30 })];
    expect(
      stepSuggestion({ ...h, history: holdHistory, exercise: { ...pike, kind: "time" } })?.kind
    ).toBe("step");
    expect(
      stepSuggestion({ ...h, history: holdHistory, exercise: { ...hspu, kind: "time" } })
    ).toBeNull();
  });

  it("is never for runs or durations", () => {
    expect(
      stepSuggestion({
        ...base,
        exercise: { ...pike, kind: "duration" },
        history: history(hit(), hit()),
      })
    ).toBeNull();
  });

  it("is gone once the plan has kg or a band (Use on add weight was pressed)", () => {
    const h = history(hit(), hit());
    const plan = (p: Partial<PlannedLoad>) => ({
      ...base,
      history: h,
      planned: { ...base.planned, ...p },
    });
    expect(stepSuggestion(plan({ loadKg: 1 }))).toBeNull();
    expect(stepSuggestion(plan({ setLoadsKg: "[null,2.5]" }))).toBeNull();
    expect(stepSuggestion(plan({ bands: '[["red"]]' }))).toBeNull();
    // A zero kg and empty band lists still suggest
    expect(stepSuggestion(plan({ loadKg: 0, setLoadsKg: "[null]", bands: "[[]]" }))?.kind).toBe(
      "step"
    );
  });

  it("is blocked by the same guardrail check that blocks the bump", () => {
    expect(stepSuggestion({ ...base, blocked: true, history: history(hit(), hit()) })).toBeNull();
  });

  it("Not yet hides it until 2 newer qualifying workouts", () => {
    const h = history(hit(), hit(), hit());
    // Not yet pressed on the suggestion from the 2 oldest
    const seen = h[1].startedAt;
    expect(stepSuggestion({ ...base, stepSeenAt: seen, history: h.slice(1) })).toBeNull();
    // One newer qualifying workout isn't enough
    expect(stepSuggestion({ ...base, stepSeenAt: seen, history: h })).toBeNull();
    day = 27;
    const newer = [entry(hit(), { startedAt: "2026-12-01T08:00:00.000Z" }), ...h];
    expect(stepSuggestion({ ...base, stepSeenAt: seen, history: newer })).toMatchObject({
      seenAt: "2026-12-01T08:00:00.000Z",
    });
  });
});

describe("stepSuggestion: one workout clearly past the top", () => {
  it("one workout with every set at targetMax + 2 is enough", () => {
    const out = stepSuggestion({ ...base, history: history(hit(14)) });
    expect(out).toEqual({
      kind: "step",
      steps: [wall],
      targetMax: 12,
      seenAt: "2026-11-30T08:00:00.000Z",
      once: "past",
    });
  });

  it("targetMax + 1, or one set under the margin, still needs a second", () => {
    expect(stepSuggestion({ ...base, history: history(hit(13)) })).toBeNull();
    const mixed = [row({ reps: 15 }), row({ reps: 15 }), row({ reps: 13 })];
    expect(stepSuggestion({ ...base, history: history(mixed) })).toBeNull();
  });

  it("2 at the top don't say once", () => {
    expect(stepSuggestion({ ...base, history: history(hit(14), hit()) })?.once).toBeUndefined();
  });

  it("needs the planned count", () => {
    expect(stepSuggestion({ ...base, history: history(hit(15).slice(0, 2)) })).toBeNull();
  });
});

describe("stepSuggestion: today's sets count", () => {
  const startedAt = "2026-12-10T08:00:00.000Z";
  const today = (
    sets: SetDraft[],
    p: { targetMax?: number | null; plannedSets?: number } = {}
  ) => ({
    startedAt,
    sets,
    targetMax: 12,
    plannedSets: 3,
    ...p,
  });

  it("today at the top and last time at the top suggest it right away", () => {
    const out = stepSuggestion({ ...base, history: history(hit()), today: today(hit()) });
    expect(out).toMatchObject({ kind: "step", targetMax: 12, seenAt: startedAt });
    expect(out?.once).toBeUndefined();
  });

  it("today alone at the top is enough; clearly past it says so", () => {
    expect(stepSuggestion({ ...base, history: [], today: today(hit()) })).toMatchObject({
      seenAt: startedAt,
      once: "today",
    });
    expect(stepSuggestion({ ...base, history: [], today: today(hit(14)) })).toMatchObject({
      seenAt: startedAt,
      once: "past",
    });
  });

  it("today at the top counts even after a short last time", () => {
    const short = [row({ reps: 9 }), row({ reps: 8 }), row({ reps: 8 })];
    expect(stepSuggestion({ ...base, history: history(short), today: today(hit()) })).toMatchObject(
      {
        kind: "step",
        once: "today",
      }
    );
  });

  it("waits for today's planned count", () => {
    expect(
      stepSuggestion({ ...base, history: history(hit()), today: today(hit().slice(0, 2)) })
    ).toBeNull();
  });

  it("a set under the top today hides what past workouts suggested", () => {
    const h = history(hit(), hit());
    expect(stepSuggestion({ ...base, history: h, today: today([]) })?.kind).toBe("step");
    const short = [row({ reps: 12 }), row({ reps: 11 })];
    expect(stepSuggestion({ ...base, history: h, today: today(short) })).toBeNull();
  });

  it("warm-ups don't count today; a kg set does block", () => {
    const warm = { ...row({ reps: 5 }), warmup: true };
    expect(
      stepSuggestion({ ...base, history: history(hit()), today: today([warm, ...hit()]) })?.kind
    ).toBe("step");
    const kg = [row({ reps: 12, loadKg: 5 }), ...hit().slice(1)];
    expect(stepSuggestion({ ...base, history: history(hit()), today: today(kg) })).toBeNull();
  });

  it("today's workout already in the history isn't counted twice", () => {
    day = 30;
    const same = [entry(hit(), { startedAt })];
    expect(stepSuggestion({ ...base, history: same, today: today(hit()) })?.once).toBe("today");
  });

  it("Not yet pressed today hides it for the rest of today", () => {
    expect(
      stepSuggestion({
        ...base,
        history: history(hit()),
        stepSeenAt: startedAt,
        today: today(hit()),
      })
    ).toBeNull();
  });

  it("the user's case: goal 8–12, last time 15 suggests before today's first set", () => {
    const out = stepSuggestion({ ...base, history: history(hit(15)), today: today([]) });
    expect(out).toMatchObject({ kind: "step", once: "past" });
  });
});

describe("stepSuggestion: reps in reserve (roadmap 35)", () => {
  const all3 = { reserves: [3, 3, 3] };

  it("one workout at the top with 3+ left on every set is enough", () => {
    day = 30;
    const out = stepSuggestion({ ...base, history: [entry(hit(), all3)] });
    expect(out).toMatchObject({ kind: "step", steps: [wall], once: "easy" });
  });

  it("an unanswered set still needs a second workout", () => {
    day = 30;
    const h = [entry(hit(), { reserves: [3, 3, null] })];
    expect(stepSuggestion({ ...base, history: h })).toBeNull();
  });

  it("3+ left under the top changes nothing", () => {
    day = 30;
    expect(stepSuggestion({ ...base, history: [entry(hit(11), all3)] })).toBeNull();
  });

  it("clearly past the top says past, not easy", () => {
    day = 30;
    expect(stepSuggestion({ ...base, history: [entry(hit(14), all3)] })?.once).toBe("past");
  });

  it("a set with 0 left in the newest workout holds it", () => {
    day = 30;
    const h = [entry(hit(), { reserves: [2, 1, 0] }), entry(hit())];
    expect(stepSuggestion({ ...base, history: h })).toBeNull();
  });

  it("a set with 0 left in the older workout breaks the run", () => {
    day = 30;
    const h = [entry(hit()), entry(hit(), { reserves: [0, 1, 1] })];
    expect(stepSuggestion({ ...base, history: h })).toBeNull();
  });

  it("1 or 2 left count as before", () => {
    day = 30;
    const h = [entry(hit(), { reserves: [1, 2, 1] }), entry(hit())];
    expect(stepSuggestion({ ...base, history: h })?.kind).toBe("step");
  });

  it("today with a 0 hides it; today with 3+ everywhere says easy", () => {
    const today = (reserves: (number | null)[]) => ({
      startedAt: "2026-12-10T08:00:00.000Z",
      sets: hit(),
      targetMax: 12,
      plannedSets: 3,
      reserves,
    });
    expect(
      stepSuggestion({ ...base, history: history(hit()), today: today([3, 3, 0]) })
    ).toBeNull();
    expect(stepSuggestion({ ...base, history: [], today: today([3, 3, 3]) })?.once).toBe("easy");
  });
});

describe("stepReason", () => {
  it("says 3+ left for one easy workout", () => {
    expect(stepReason("reps", 12, "easy")).toBe("Every set hit 12 with 3+ left");
    expect(stepReason("time", 45, "easy")).toBe("Every set hit 45 s with 3+ left");
  });
});
