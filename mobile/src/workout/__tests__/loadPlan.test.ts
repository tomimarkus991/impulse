import { describe, expect, it } from "@jest/globals";
import {
  cleanSession,
  offerFor,
  painDays,
  planNextTime,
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
  it("ignores the workout's RPE: only the exercise's own sets count", () => {
    expect(cleanSession(session("2026-12-02", { rpe: 9 }), 8)).toBe(true);
    expect(cleanSession(session("2026-12-02", { rpe: null }), 8)).toBe(true);
  });
  it("needs a set at the load", () =>
    expect(cleanSession(session("2026-12-02", { sets: [{ loadKg: 7, reached: 10, tags: [] }] }), 8)).toBe(false));
  it("fails a session with a set answered 0 more, at or below the load", () => {
    const at = [{ loadKg: 8, reached: 10, tags: [], reserve: 0 }];
    const below = [
      { loadKg: 8, reached: 10, tags: [], reserve: 2 },
      { loadKg: 6, reached: 10, tags: [], reserve: 0 },
    ];
    expect(cleanSession(session("2026-12-02", { sets: at }), 8)).toBe(false);
    expect(cleanSession(session("2026-12-02", { sets: below }), 8)).toBe(false);
  });
  it("passes unanswered sets and answers above 0", () => {
    const sets = [
      { loadKg: 8, reached: 10, tags: [], reserve: null },
      { loadKg: 8, reached: 10, tags: [], reserve: 1 },
    ];
    expect(cleanSession(session("2026-12-02", { sets }), 8)).toBe(true);
  });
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
    const mixed = [...six.slice(0, 3), session("2026-12-14", { sets: [{ loadKg: 8, reached: 10, tags: ["failed"] }] }), ...six.slice(3)];
    expect(planStatus(plan(), mixed, [], regions, "2026-12-29")).toMatchObject({ kind: "due", cleanSessions: 6 });
  });
  it("ignores sessions only below the load", () => {
    const light = six.map(s => ({ ...s, sets: [{ loadKg: 6, reached: 10, tags: [] }] }));
    expect(planStatus(plan(), light, [], regions, "2026-12-29").cleanSessions).toBe(0);
  });
  it("holds and restarts the count on matching pain", () => {
    const s = planStatus(plan(), six, [pain("2026-12-20")], regions, "2026-12-29");
    expect(s).toMatchObject({ kind: "held", countFrom: "2026-12-21", cleanSessions: 2 });
    expect(s.reason).toBe("Left elbow pain logged on 20 Dec");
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

describe("planNextTime", () => {
  const today = "2026-12-15";
  const next = (p: LoadPlan, sessions: PlanSession[], pain: PainRow[] = [], workoutId = "w-2026-12-15") =>
    planNextTime(p, planStatus(p, sessions, pain, regions, today), sessions, workoutId, today);

  it("waits, saying the workout was clean", () => {
    expect(next(plan(), [session("2026-12-10"), session("2026-12-15")])).toEqual({
      tone: "waiting",
      change: "stays at 8 kg",
      reason: "Plan · this workout was clean · step to 9 kg: week 2 of 4, 2 of 6 clean sessions",
    });
  });
  it("says when this workout didn't count", () => {
    const bad = session("2026-12-15", { sets: [{ loadKg: 8, reached: 10, tags: ["failed"] }] });
    expect(next(plan(), [bad]).reason).toBe(
      "Plan · this workout didn't count · step to 9 kg: week 2 of 4, 0 of 6 clean sessions"
    );
  });
  it("leaves the workout out on the day the load changed", () => {
    expect(next(plan({ loadSince: today }), [session(today)]).reason).toBe(
      "Plan · step to 9 kg: week 0 of 4, 1 of 6 clean sessions"
    );
  });
  it("names a past workout on a page reopened later", () => {
    expect(next(plan(), [session("2026-12-14")], [], "w-2026-12-14").reason).toBe(
      "Plan · this workout was clean · step to 9 kg: week 2 of 4, 1 of 6 clean sessions"
    );
  });
  it("is ready once due", () => {
    const sessions = ["11-05", "11-10", "11-15", "11-20", "11-25", "12-15"].map(d => session(`2026-${d}`));
    expect(next(plan({ loadSince: "2026-11-01" }), sessions)).toEqual({
      tone: "due",
      change: "ready for 9 kg",
      reason: "Plan · 8 kg clean for 4 weeks. Step up on its card next workout",
    });
  });
  it("holds on recent pain", () => {
    expect(next(plan(), [session(today)], [pain("2026-12-07")])).toEqual({
      tone: "held",
      change: "stays at 8 kg",
      reason: "Plan · Left elbow pain logged on 7 Dec. Counting starts again once it's clean",
    });
  });
  it("says a reached target brings normal progression back", () => {
    expect(next(plan({ loadKg: 10 }), [])).toEqual({
      tone: "done",
      change: "target reached",
      reason: "Plan done at 10 kg · normal progression from next time",
    });
  });
  it("writes added weight on a bodyweight exercise with a +, as the set line does", () => {
    const added = (p: LoadPlan, sessions: PlanSession[], pain: PainRow[] = []) =>
      planNextTime(p, planStatus(p, sessions, pain, regions, today), sessions, "w-2026-12-15", today, "bodyweight");
    expect(added(plan(), [session(today)], [pain("2026-12-07")])).toMatchObject({
      change: "stays at +8 kg",
    });
    expect(added(plan(), [session("2026-12-15")]).reason).toBe(
      "Plan · this workout was clean · step to +9 kg: week 2 of 4, 1 of 6 clean sessions"
    );
    const sessions = ["11-05", "11-10", "11-15", "11-20", "11-25", "12-15"].map(d => session(`2026-${d}`));
    expect(added(plan({ loadSince: "2026-11-01" }), sessions)).toMatchObject({
      change: "ready for +9 kg",
      reason: "Plan · +8 kg clean for 4 weeks. Step up on its card next workout",
    });
    expect(added(plan({ loadKg: 10 }), []).reason).toBe(
      "Plan done at +10 kg · normal progression from next time"
    );
  });
});
