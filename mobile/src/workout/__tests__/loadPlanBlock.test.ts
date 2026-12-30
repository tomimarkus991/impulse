import { describe, expect, it } from "@jest/globals";
import {
  canPlanLoad,
  lastWorkoutKg,
  planBlockText,
  planEventText,
  planHistory,
  planProgress,
  type LoadPlan,
  type PlanStatus,
} from "../loadPlan";

const plan = (p: Partial<LoadPlan> = {}): LoadPlan => ({
  id: "p1",
  exerciseId: "sar",
  loadKg: 8,
  targetKg: 10,
  stepKg: 1,
  weeksPerStep: 4,
  loadSince: "2026-12-01",
  ...p,
});
const status = (p: Partial<PlanStatus> = {}): PlanStatus => ({
  kind: "waiting",
  weeksDone: 2,
  cleanSessions: 4,
  countFrom: "2026-12-01",
  ...p,
});
const today = "2026-12-22";

describe("planProgress", () => {
  it("takes the smaller of the weeks part and the sessions part", () => {
    expect(planProgress(plan(), status({ weeksDone: 2, cleanSessions: 6 }))).toBe(0.5);
    expect(planProgress(plan(), status({ weeksDone: 4, cleanSessions: 3 }))).toBe(0.5);
    expect(planProgress(plan(), status({ weeksDone: 1, cleanSessions: 3 }))).toBe(0.25);
  });
  it("caps the sessions at 6 and the whole at 1", () =>
    expect(planProgress(plan(), status({ weeksDone: 4, cleanSessions: 9 }))).toBe(1));
  it("is empty at the start", () =>
    expect(planProgress(plan(), status({ weeksDone: 0, cleanSessions: 0 }))).toBe(0));
});

describe("planBlockText", () => {
  it("shows load, target, pace and the next step", () =>
    expect(planBlockText(plan(), status(), today)).toEqual({
      range: "8 kg → 10 kg",
      pace: "step every 4 wk",
      next: "Next step 9 kg: week 2 of 4 · 4 of 6 clean sessions",
    }));
  it("caps the clean sessions at 6 and the next step at the target", () =>
    expect(
      planBlockText(plan({ loadKg: 9.5 }), status({ kind: "due", weeksDone: 4, cleanSessions: 8 }), today)
        .next
    ).toBe("Next step 10 kg: week 4 of 4 · 6 of 6 clean sessions"));
  it("shows the held reason in place of the next step", () =>
    expect(
      planBlockText(plan(), status({ kind: "held", reason: "Left elbow pain logged on 20 Dec" }), today)
        .next
    ).toBe("Left elbow pain logged on 20 Dec"));
  it("writes added weight on a bodyweight exercise with a +, as the plan sheet does", () =>
    expect(planBlockText(plan({ loadKg: 10, targetKg: 25, stepKg: 2.5 }), status(), today, "bodyweight")).toEqual({
      range: "+10 kg → +25 kg",
      pace: "step every 4 wk",
      next: "Next step +12.5 kg: week 2 of 4 · 4 of 6 clean sessions",
    }));
  it("says a reached added-weight target with a +", () =>
    expect(
      planBlockText(plan({ loadKg: 25, targetKg: 25 }), status({ kind: "done" }), today, "bodyweight").next
    ).toBe("Target reached: +25 kg"));
  it("keeps half kilos without float noise", () =>
    expect(planBlockText(plan({ loadKg: 2.5, targetKg: 5, stepKg: 1.25 }), status(), today)).toMatchObject({
      range: "2.5 kg → 5 kg",
      next: "Next step 3.75 kg: week 2 of 4 · 4 of 6 clean sessions",
    }));
});

describe("planEventText and planHistory", () => {
  it("words each event kind", () => {
    expect(planEventText({ kind: "started", loadKg: 8 })).toBe("Started at 8 kg");
    expect(planEventText({ kind: "restarted", loadKg: 7 })).toBe("Restarted at 7 kg");
    expect(planEventText({ kind: "stepped", loadKg: 9 })).toBe("Stepped to 9 kg");
    expect(planEventText({ kind: "reached", loadKg: 10 })).toBe("Reached 10 kg");
    expect(planEventText({ kind: "stopped", loadKg: null })).toBe("Stopped");
    expect(planEventText({ kind: "offer_dismissed", loadKg: null })).toBeNull();
  });
  it("writes added weight with a +", () => {
    expect(planEventText({ kind: "started", loadKg: 10 }, "bodyweight")).toBe("Started at +10 kg");
    expect(
      planHistory([{ id: "e1", date: "2026-12-26", kind: "started", loadKg: 10 }], "bodyweight")
    ).toEqual([{ id: "e1", date: "26 Dec 2026", text: "Started at +10 kg" }]);
  });
  it("leaves dismissed offers out and dates each line", () =>
    expect(
      planHistory([
        { id: "e3", date: "2027-01-19", kind: "stepped", loadKg: 9 },
        { id: "e2", date: "2026-12-10", kind: "offer_dismissed", loadKg: null },
        { id: "e1", date: "2026-12-01", kind: "started", loadKg: 8 },
      ])
    ).toEqual([
      { id: "e3", date: "19 Jan 2027", text: "Stepped to 9 kg" },
      { id: "e1", date: "1 Dec 2026", text: "Started at 8 kg" },
    ]));
});

describe("canPlanLoad", () => {
  const set = (loadKg: number | null) => ({ segments: [{ loadKg }] });
  it("takes an external load", () => expect(canPlanLoad("external", [])).toBe(true));
  it("takes a bodyweight exercise with kg in its history", () =>
    expect(canPlanLoad("bodyweight", [set(null), set(5)])).toBe(true));
  it("leaves out a bodyweight exercise without kg", () =>
    expect(canPlanLoad("bodyweight", [set(null), set(0)])).toBe(false));
});

describe("lastWorkoutKg", () => {
  const set = (workoutId: string, loadKg: number | null) => ({ workoutId, segments: [{ loadKg }] });
  it("takes the heaviest kg of the last workout only", () =>
    expect(lastWorkoutKg([set("w1", 12), set("w2", 7), set("w2", 8), set("w2", null)])).toBe(8));
  it("is 0 without sets", () => expect(lastWorkoutKg([])).toBe(0));
});
