import { describe, expect, it } from "@jest/globals";
import {
  heaviestWorkKg,
  kgText,
  nudgePlan,
  planBanner,
  planBannerText,
  isLightTendonLift,
  planDefaults,
  tendonWork,
  planRuleLine,
  regionLabel,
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
const status = (p: Partial<PlanStatus>): PlanStatus => ({
  kind: "waiting",
  weeksDone: 2,
  cleanSessions: 3,
  countFrom: "2026-12-01",
  ...p,
});

describe("planBanner", () => {
  it("shows the next step when due, never past the target", () => {
    expect(
      planBanner(plan(), status({ kind: "due", weeksDone: 4, cleanSessions: 7 }), "2027-01-02")
    ).toEqual({
      kind: "due",
      loadKg: 8,
      nextKg: 9,
      weeksDone: 4,
      cleanSessions: 7,
    });
    const last = planBanner(plan({ loadKg: 9.5 }), status({ kind: "due" }), "2027-01-02");
    expect(last).toMatchObject({ nextKg: 10 });
  });

  it("holds with the reason", () => {
    expect(
      planBanner(
        plan(),
        status({ kind: "held", reason: "Left elbow pain logged on Jan 14", cleanSessions: 0 }),
        "2027-01-20"
      )
    ).toEqual({
      kind: "held",
      loadKg: 8,
      reason: "Left elbow pain logged on Jan 14",
      cleanSessions: 0,
    });
  });

  it("shows nothing while waiting or done", () => {
    expect(planBanner(plan(), status({ kind: "waiting" }), "2026-12-22")).toBeNull();
    expect(planBanner(plan(), status({ kind: "done" }), "2026-12-22")).toBeNull();
  });
});

describe("planBannerText", () => {
  it("words the flag offer, wrist work its own way", () => {
    expect(
      planBannerText({ kind: "offer", offer: { kind: "flag" }, work: "Straight arm" })
    ).toEqual({
      title: "Plan slow steps for this?",
      line: "Straight arm work loads tendons. They adapt slower than muscle, so add load about once a month.",
      use: "Set up plan",
      later: "Not now",
    });
    expect(planBannerText({ kind: "offer", offer: { kind: "flag" }, work: "Wrist" }).line).toBe(
      "Wrist work loads tendons. They adapt slower than muscle, so add load about once a month."
    );
  });

  it("words the pain offer", () => {
    expect(
      planBannerText({
        kind: "offer",
        offer: { kind: "pain", spot: "left elbow" },
        work: "Straight arm",
      })
    ).toEqual({
      title: "Your left elbow pain has cleared. Climb back slowly on this?",
      use: "Set up plan",
      later: "Not now",
    });
  });

  it("words a due step", () => {
    expect(
      planBannerText({ kind: "due", loadKg: 8, nextKg: 9, weeksDone: 4, cleanSessions: 7 })
    ).toEqual({
      title: "Step up to 9 kg?",
      line: "8 kg has been clean for 4 weeks, 7 sessions.",
      use: "Use 9 kg",
      later: "Not yet",
    });
    expect(
      planBannerText({ kind: "due", loadKg: 8.5, nextKg: 9, weeksDone: 1, cleanSessions: 6 }).line
    ).toBe("8.5 kg has been clean for 1 week, 6 sessions.");
  });

  it("words a hold, the count capped at 6", () => {
    const held = (cleanSessions: number) =>
      planBannerText({
        kind: "held",
        loadKg: 8,
        reason: "Left elbow pain logged on Jan 14",
        cleanSessions,
      });
    expect(held(0)).toEqual({
      title: "Staying at 8 kg",
      line: "Left elbow pain logged on Jan 14. Next step once 8 kg is clean again: 0 of 6 sessions so far.",
    });
    expect(held(9).line).toContain("6 of 6 sessions so far.");
  });

  it("words a reached target", () => {
    expect(planBannerText({ kind: "reached", targetKg: 10 })).toEqual({
      title: "Target reached: 10 kg",
    });
  });
});

describe("kgText", () => {
  it("drops float noise", () => {
    expect(kgText(8.1 + 0.2)).toBe("8.3");
    expect(kgText(9)).toBe("9");
  });
});

describe("heaviestWorkKg", () => {
  it("takes the heaviest kg of the work sets only", () => {
    expect(
      heaviestWorkKg([
        { warmup: true, skipped: false, segments: [{ loadKg: 12 }] },
        { warmup: false, skipped: true, segments: [{ loadKg: 11 }] },
        { warmup: false, skipped: false, segments: [{ loadKg: 8 }, { loadKg: null }] },
        { warmup: false, skipped: false, segments: [{ loadKg: 7.5 }] },
      ])
    ).toBe(8);
    expect(heaviestWorkKg([])).toBe(0);
  });
});

describe("the setup sheet's values", () => {
  it("prefills the target two steps up and 4 weeks", () => {
    expect(planDefaults(8, 1)).toEqual({ loadKg: 8, targetKg: 10, stepKg: 1, weeksPerStep: 4 });
    expect(planDefaults(0, 2.5)).toEqual({ loadKg: 0, targetKg: 5, stepKg: 2.5, weeksPerStep: 4 });
  });

  it("paces an exercise that isn't tendon-heavy at 2 weeks a step", () => {
    expect(planDefaults(20, 2.5, { tendon: false })).toEqual({
      loadKg: 20,
      targetKg: 25,
      stepKg: 2.5,
      weeksPerStep: 2,
    });
  });

  it("steps added weight on bodyweight by about 2.5% of all you lift, in 1.25 kg plates", () => {
    // 78 kg + 10 kg on the belt: 2.2 kg, so 2.5 kg
    expect(planDefaults(10, 1, { tendon: false, bodyweightKg: 78 })).toEqual({
      loadKg: 10,
      targetKg: 15,
      stepKg: 2.5,
      weeksPerStep: 2,
    });
    // Never under the exercise's own step
    expect(planDefaults(0, 5, { tendon: false, bodyweightKg: 60 }).stepKg).toBe(5);
    // 2.5% of 120 kg is 3 kg: 2.5 kg in 1.25 kg plates, above the exercise's 2 kg
    expect(planDefaults(20, 2, { tendon: false, bodyweightKg: 100 }).stepKg).toBe(2.5);
    // A tendon-heavy one keeps its small step whatever you weigh
    expect(planDefaults(8, 1, { tendon: true, bodyweightKg: 78 }).stepKg).toBe(1);
  });

  it("steps a light tendon-heavy lift by about 2.5% of its load, at least 0.5 kg", () => {
    expect(planDefaults(15, 2.5, { light: true })).toEqual({
      loadKg: 15,
      targetKg: 16,
      stepKg: 0.5,
      weeksPerStep: 4,
    });
    expect(planDefaults(40, 2.5, { light: true }).stepKg).toBe(1);
    expect(planDefaults(0, 0.5, { light: true }).stepKg).toBe(0.5);
  });

  it("names the work in the offer from the exercise's name", () => {
    expect(tendonWork("Wrist curl")).toBe("Wrist");
    expect(tendonWork("Finger Curls")).toBe("Finger");
    expect(tendonWork("False-grip hang")).toBe("Finger");
    expect(tendonWork("Pseudo planche push-up")).toBe("Planche");
    expect(tendonWork("Tuck front lever")).toBe("Straight arm");
  });

  it("calls wrist and finger lifts and cable straight-arm work light", () => {
    const ex = (pattern: string, equipment: string, loadStyle = "external") => ({
      pattern,
      equipment,
      loadStyle,
    });
    expect(isLightTendonLift(ex("wrist_forearm", "dumbbell"))).toBe(true);
    expect(isLightTendonLift(ex("straight_arm", "cable"))).toBe(true);
    expect(isLightTendonLift(ex("straight_arm", "dumbbell"))).toBe(false);
    expect(isLightTendonLift(ex("wrist_forearm", "body only", "bodyweight"))).toBe(false);
  });

  it("steps the load by the step, never below 0, pushing the target along", () => {
    const f = planDefaults(8, 1);
    expect(nudgePlan(f, "loadKg", 1)).toEqual({ ...f, loadKg: 9 });
    expect(nudgePlan({ ...f, loadKg: 9 }, "loadKg", 1)).toEqual({ ...f, loadKg: 10, targetKg: 11 });
    expect(nudgePlan({ ...f, loadKg: 0.5 }, "loadKg", -1).loadKg).toBe(0);
  });

  it("keeps the target at least a step above the load", () => {
    const f = planDefaults(8, 1);
    expect(nudgePlan(f, "targetKg", -1).targetKg).toBe(9);
    expect(nudgePlan({ ...f, targetKg: 9 }, "targetKg", -1).targetKg).toBe(9);
    expect(nudgePlan(f, "targetKg", 1).targetKg).toBe(11);
  });

  it("steps the step by 0.5 kg, at least 0.5", () => {
    const f = planDefaults(8, 1);
    expect(nudgePlan(f, "stepKg", 1)).toEqual({ ...f, stepKg: 1.5 });
    expect(nudgePlan({ ...f, stepKg: 0.5 }, "stepKg", -1).stepKg).toBe(0.5);
    expect(nudgePlan({ ...f, stepKg: 2 }, "stepKg", 1).targetKg).toBe(10.5);
  });

  it("keeps the weeks between 1 and 12", () => {
    const f = planDefaults(8, 1);
    expect(nudgePlan({ ...f, weeksPerStep: 1 }, "weeksPerStep", -1).weeksPerStep).toBe(1);
    expect(nudgePlan({ ...f, weeksPerStep: 12 }, "weeksPerStep", 1).weeksPerStep).toBe(12);
    expect(nudgePlan(f, "weeksPerStep", 1).weeksPerStep).toBe(5);
  });
});

describe("planRuleLine", () => {
  it("names the weeks, the regions and the rough target date", () => {
    expect(
      planRuleLine(planDefaults(8, 1), ["elbow", "shoulder", "lower_back"], "2026-12-22")
    ).toBe(
      "A step needs 4 weeks and 6 clean sessions: all reps done, no pain / bad form / failed tags, " +
        "no pain in elbow, shoulder or lower back. Stop 2–3 reps short: a set to failure doesn't count. " +
        "Target reached around February 2027."
    );
  });

  it("leaves the pain part out with no regions", () => {
    expect(planRuleLine({ ...planDefaults(8, 1), weeksPerStep: 1 }, [], "2026-12-22")).toBe(
      "A step needs 1 week and 6 clean sessions: all reps done, no pain / bad form / failed tags. " +
        "Stop 2–3 reps short: a set to failure doesn't count. Target reached around January 2027."
    );
  });

  it("leads with why when given", () => {
    expect(
      planRuleLine(
        { ...planDefaults(8, 1), weeksPerStep: 1 },
        [],
        "2026-12-22",
        "You've held 30 kg before, so the climb back is quicker."
      )
    ).toMatch(/^You've held 30 kg before, so the climb back is quicker\. A step needs 1 week/);
  });

  it("labels regions in lower case", () => {
    expect(regionLabel("trapezius_neck")).toBe("trapezius / neck");
    expect(regionLabel("front_delts")).toBe("front delts");
  });
});
