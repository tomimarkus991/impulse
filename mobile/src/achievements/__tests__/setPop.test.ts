import { describe, expect, it } from "@jest/globals";
import type { SelectExercise } from "../../db/types";
import type { ProgressSet } from "../../workout/progress/types";
import type { SegmentDraft } from "../../workout/types";
import { buildCatalogue, LIB } from "../catalogue";
import { evaluate } from "../evaluate";
import { badgesOf, popText, sessionSets, unlockedBySet } from "../setPop";

const seg = (p: Partial<SegmentDraft>): SegmentDraft => ({
  kind: "full",
  side: "both",
  reps: null,
  seconds: null,
  loadKg: null,
  bands: [],
  ...p,
});
const pull = {
  id: LIB.pullUp,
  name: "Pull-up",
  pattern: "vertical_pull",
  archived: false,
  progressions: null,
  level: null,
} as unknown as SelectExercise;
const dip = { ...pull, id: LIB.dip, name: "Dip" } as SelectExercise;
const exercises = [pull, dip];
const history: ProgressSet[] = [
  {
    setId: "old",
    workoutId: "w-old",
    exerciseId: LIB.pullUp,
    startedAt: new Date(2026, 10, 20, 12).toISOString(),
    source: "app",
    segments: [seg({ reps: 3, loadKg: 12 })],
  },
];
const now = new Date(2026, 11, 1, 12).toISOString();
const card = (sets: { id: string; kg: number; warmup?: boolean; skipped?: boolean }[]) => ({
  workoutId: "w-now",
  exerciseId: LIB.pullUp,
  section: "main",
  sets: sets.map(s => ({
    id: s.id,
    warmup: s.warmup ?? false,
    skipped: s.skipped ?? false,
    segments: [seg({ reps: 1, loadKg: s.kg })],
  })),
});
const statesWith = (session: ProgressSet[]) =>
  evaluate({
    badges: badgesOf(buildCatalogue(exercises), LIB.pullUp),
    sets: [...history, ...session],
    bands: new Map(),
    exercises,
    workouts: [],
    planned: [],
    illness: [],
    now: new Date(now),
  });

describe("setPop", () => {
  it("keeps only the exercise's skill and track badges", () => {
    const ids = badgesOf(buildCatalogue(exercises), LIB.pullUp).map(b => b.id);
    expect(ids).toContain("pull-up-kg-20");
    expect(ids.some(id => id.startsWith("dip"))).toBe(false);
    expect(ids.some(id => id.startsWith("workouts"))).toBe(false);
  });
  it("turns logged working sets into Progress sets, leaving warm-ups and skips out", () => {
    const out = sessionSets(
      card([
        { id: "a", kg: 0, warmup: true },
        { id: "b", kg: 20 },
        { id: "c", kg: 0, skipped: true },
      ]),
      now
    );
    expect(out.map(s => s.setId)).toEqual(["b"]);
    expect(out[0]).toMatchObject({ workoutId: "w-now", startedAt: now, source: "app" });
    expect(sessionSets({ ...card([{ id: "b", kg: 20 }]), section: "warmup" }, now)).toEqual([]);
  });
  it("finds the step a set just reached", () => {
    const states = statesWith(sessionSets(card([{ id: "b", kg: 20 }]), now));
    const got = unlockedBySet(states, "b");
    expect(got.map(s => s.badge.id)).toEqual(["pull-up-kg-20"]);
    expect(popText(got, "b")).toEqual({ icon: "trophy", text: "Pull-up +20 kg" });
  });
  it("finds nothing for a number already reached", () => {
    const states = statesWith(sessionSets(card([{ id: "b", kg: 10 }]), now));
    expect(unlockedBySet(states, "b")).toEqual([]);
    expect(popText([], "b")).toBeNull();
  });
  it("says how many when a set unlocks several", () => {
    const states = statesWith(sessionSets(card([{ id: "b", kg: 30 }]), now));
    const got = unlockedBySet(states, "b");
    expect(got).toHaveLength(2);
    expect(popText(got, "b")).toEqual({ icon: "trophy", text: "2 achievements" });
  });
  it("stars a Shiny", () => {
    const s = statesWith([])[0];
    const shiny = { ...s, unlockedAt: "x", shinyBy: { workoutId: "w", setId: "b" } };
    expect(popText([shiny], "b")).toEqual({ icon: "star", text: s.badge.name });
  });
});
