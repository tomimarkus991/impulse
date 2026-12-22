import { describe, expect, it } from "@jest/globals";
import {
  cleanSession,
  offerFor,
  painDays,
  planRegions,
  planStatus,
  stepUp,
  type LoadPlan,
  type PlanSession,
} from "../loadPlan";
import type { PainRow } from "../guardrails/types";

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
const session = (date: string, p: Partial<PlanSession> = {}): PlanSession => ({
  workoutId: `w-${date}`,
  date,
  rpe: 6,
  targetMin: 10,
  sets: [
    { loadKg: 8, reached: 10, tags: [] },
    { loadKg: 8, reached: 10, tags: [] },
  ],
  ...p,
});
const pain = (date: string, p: Partial<PainRow> = {}): PainRow => ({
  date,
  kind: "joint",
  part: "elbow",
  side: "left",
  score: 4,
  reason: null,
  workoutId: null,
  exerciseId: null,
  ...p,
});
const regions = ["elbow", "shoulder"];
// 6 sessions, one every 5 days from Dec 2
const six = ["2026-12-02", "2026-12-07", "2026-12-12", "2026-12-17", "2026-12-22", "2026-12-27"].map(d => session(d));

describe("planRegions", () => {
  it("uses joints and primary muscles only", () => {
    expect(
      planRegions({ areas: ["elbow"], muscles: { primary: ["shoulders"], secondary: ["abs"] } }).sort()
    ).toEqual(["elbow", "shoulder"]);
  });
});

describe("cleanSession", () => {
  it("passes a clean session", () => expect(cleanSession(session("2026-12-02"), 8)).toBe(true));
  it("fails when a set at the load missed its reps", () =>
    expect(cleanSession(session("2026-12-02", { sets: [{ loadKg: 8, reached: 9, tags: [] }] }), 8)).toBe(false));
  it("fails on a pain, badForm or failed tag", () => {
    for (const t of ["pain:elbow", "badForm", "failed"])
      expect(cleanSession(session("2026-12-02", { sets: [{ loadKg: 8, reached: 10, tags: [t] }] }), 8)).toBe(false);
  });
  it("ignores easy and hard tags", () =>
    expect(cleanSession(session("2026-12-02", { sets: [{ loadKg: 8, reached: 10, tags: ["hard"] }] }), 8)).toBe(true));
  it("fails above RPE 7 and passes an unrated workout", () => {
    expect(cleanSession(session("2026-12-02", { rpe: 8 }), 8)).toBe(false);
    expect(cleanSession(session("2026-12-02", { rpe: null }), 8)).toBe(true);
  });
  it("needs a set at the load", () =>
    expect(cleanSession(session("2026-12-02", { sets: [{ loadKg: 7, reached: 10, tags: [] }] }), 8)).toBe(false));
  it("skips the reps check without a targetMin", () =>
    expect(cleanSession(session("2026-12-02", { targetMin: null, sets: [{ loadKg: 8, reached: 3, tags: [] }] }), 8)).toBe(true));
});

describe("painDays", () => {
  const today = "2027-01-20";
  it("keeps matching pain spots by region", () => {
    expect(painDays([pain("2027-01-05"), pain("2027-01-06", { part: "knee" })], regions, today)).toEqual(["2027-01-05"]);
  });
  it("drops protect / massage rows and zero scores", () => {
    expect(painDays([pain("2027-01-05", { reason: "massage", score: 0 }), pain("2027-01-06", { score: 0 })], regions, today)).toEqual([]);
  });
  it("uses goneOn for a gone log and today for an ongoing one", () => {
    expect(painDays([pain("2027-01-01", { gone: true, goneOn: "2027-01-12" })], regions, today)).toEqual(["2027-01-12"]);
    expect(painDays([pain("2027-01-01", { ongoing: true })], regions, today)).toEqual([today]);
  });
});

describe("planStatus", () => {
  it("is due after 4 weeks and 6 clean sessions", () => {
    const s = planStatus(plan(), six, [], regions, "2026-12-29");
    expect(s.kind).toBe("due");
    expect(s.cleanSessions).toBe(6);
  });
  it("waits with counts before 4 weeks", () => {
    const s = planStatus(plan(), six.slice(0, 3), [], regions, "2026-12-15");
    expect(s).toMatchObject({ kind: "waiting", weeksDone: 2, cleanSessions: 3 });
  });
  it("waits when 4 weeks passed but sessions are short", () => {
    expect(planStatus(plan(), six.slice(0, 5), [], regions, "2026-12-29").kind).toBe("waiting");
  });
  it("does not count unclean sessions and does not reset on them", () => {
    const mixed = [...six.slice(0, 3), session("2026-12-14", { rpe: 9 }), ...six.slice(3)];
    expect(planStatus(plan(), mixed, [], regions, "2026-12-29")).toMatchObject({ kind: "due", cleanSessions: 6 });
  });
  it("ignores sessions only below the load", () => {
    const light = six.map(s => ({ ...s, sets: [{ loadKg: 6, reached: 10, tags: [] }] }));
    expect(planStatus(plan(), light, [], regions, "2026-12-29").cleanSessions).toBe(0);
  });
  it("holds and restarts the count on matching pain", () => {
    const s = planStatus(plan(), six, [pain("2026-12-20")], regions, "2026-12-29");
    expect(s).toMatchObject({ kind: "held", countFrom: "2026-12-21", cleanSessions: 2 });
    expect(s.reason).toBe("Left elbow pain logged on Dec 20");
  });
  it("holds while a matching body log is ongoing", () => {
    const s = planStatus(plan(), six, [pain("2026-12-10", { ongoing: true })], regions, "2026-12-29");
    expect(s.kind).toBe("held");
    expect(s.reason).toBe("Left elbow pain is ongoing");
  });
  it("ignores pain elsewhere", () => {
    expect(planStatus(plan(), six, [pain("2026-12-20", { part: "knee" })], regions, "2026-12-29").kind).toBe("due");
  });
  it("is done at the target", () => {
    expect(planStatus(plan({ loadKg: 10 }), [], [], regions, "2026-12-29").kind).toBe("done");
  });
});

describe("stepUp", () => {
  it("adds a step and caps at the target", () => {
    expect(stepUp(plan(), "2027-01-01")).toEqual({ ...plan(), loadKg: 9, loadSince: "2027-01-01" });
    expect(stepUp(plan({ loadKg: 9.5 }), "2027-01-01").loadKg).toBe(10);
  });
});

describe("offerFor", () => {
  const base = {
    tendonHeavy: false,
    regions,
    pain: [] as PainRow[],
    hasPlan: false,
    dismissed: [] as { offer: "flag" | "pain"; date: string }[],
    today: "2027-01-20",
  };
  it("offers on the library flag", () => expect(offerFor({ ...base, tendonHeavy: true })?.kind).toBe("flag"));
  it("offers after pain has cleared for 7 days, within 120 days", () => {
    const o = offerFor({ ...base, pain: [pain("2027-01-10")] });
    expect(o).toEqual({ kind: "pain", spot: "left elbow" });
  });
  it("names shoulder muscle pain by its joint", () => {
    const o = offerFor({ ...base, pain: [pain("2027-01-10", { kind: "muscle", part: "shoulders" })] });
    expect(o).toEqual({ kind: "pain", spot: "left shoulder" });
  });
  it("waits while pain is under 7 days old or ongoing", () => {
    expect(offerFor({ ...base, pain: [pain("2027-01-15")] })).toBeNull();
    expect(offerFor({ ...base, pain: [pain("2027-01-01", { ongoing: true })] })).toBeNull();
  });
  it("forgets pain older than 120 days", () =>
    expect(offerFor({ ...base, pain: [pain("2026-09-01")] })).toBeNull());
  it("prefers the pain offer over the flag", () =>
    expect(offerFor({ ...base, tendonHeavy: true, pain: [pain("2027-01-10")] })?.kind).toBe("pain"));
  it("falls back to the flag offer while pain is too recent", () =>
    expect(offerFor({ ...base, tendonHeavy: true, pain: [pain("2027-01-15")] })?.kind).toBe("flag"));
  it("never offers with a plan", () => expect(offerFor({ ...base, tendonHeavy: true, hasPlan: true })).toBeNull());
  it("keeps a flag dismissal for good", () =>
    expect(offerFor({ ...base, tendonHeavy: true, dismissed: [{ offer: "flag", date: "2026-01-01" }] })).toBeNull());
  it("brings the pain offer back after new pain", () => {
    const dismissed = [{ offer: "pain" as const, date: "2027-01-02" }];
    expect(offerFor({ ...base, pain: [pain("2027-01-01")], dismissed })).toBeNull();
    expect(offerFor({ ...base, pain: [pain("2027-01-01"), pain("2027-01-10")], dismissed })?.kind).toBe("pain");
  });
});
