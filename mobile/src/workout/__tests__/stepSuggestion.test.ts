import { describe, expect, it } from "@jest/globals";
import { type PlannedLoad, stepSuggestion } from "../progression";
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
  segments: [{ kind: "full", side: "both", reps: null, seconds: null, loadKg: null, bands: [], ...p }],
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
    const out = stepSuggestion({ ...base, all: [pike, archivedWall, hspu], history: history(hit(), hit()) });
    expect(out).toMatchObject({ kind: "step", steps: [hspu] });
  });

  it("gives one step per ladder", () => {
    const pushUp = ex("push-up", [["hspu", 1], ["one-arm", 1]]);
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
    const top = { ...base, exercise: { ...hspu, kind: "reps" as const }, history: history(hit(), hit()) };
    expect(stepSuggestion(top)).toMatchObject({ kind: "weight", kg: 1 });
    expect(stepSuggestion({ ...top, loadStepKg: 2.5 })).toMatchObject({ kind: "weight", kg: 2.5 });
    expect(stepSuggestion({ ...top, exercise: { ...lone, kind: "reps" }, all: [lone] })?.kind).toBe("weight");
  });

  it("a hold with a harder step gets it; with none, nothing", () => {
    const hold = (s: number) => [row({ seconds: s }), row({ seconds: s }), row({ seconds: s })];
    const h = { ...base, history: history(hold(30), hold(30)) };
    day = 30;
    const holdHistory = [entry(hold(30), { targetMax: 30 }), entry(hold(30), { targetMax: 30 })];
    expect(stepSuggestion({ ...h, history: holdHistory, exercise: { ...pike, kind: "time" } })?.kind).toBe("step");
    expect(stepSuggestion({ ...h, history: holdHistory, exercise: { ...hspu, kind: "time" } })).toBeNull();
  });

  it("is never for runs or durations", () => {
    expect(
      stepSuggestion({ ...base, exercise: { ...pike, kind: "duration" }, history: history(hit(), hit()) })
    ).toBeNull();
  });

  it("is gone once the plan has kg or a band (Use on add weight was pressed)", () => {
    const h = history(hit(), hit());
    const plan = (p: Partial<PlannedLoad>) => ({ ...base, history: h, planned: { ...base.planned, ...p } });
    expect(stepSuggestion(plan({ loadKg: 1 }))).toBeNull();
    expect(stepSuggestion(plan({ setLoadsKg: "[null,2.5]" }))).toBeNull();
    expect(stepSuggestion(plan({ bands: '[["red"]]' }))).toBeNull();
    // A zero kg and empty band lists still suggest
    expect(stepSuggestion(plan({ loadKg: 0, setLoadsKg: "[null]", bands: "[[]]" }))?.kind).toBe("step");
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
