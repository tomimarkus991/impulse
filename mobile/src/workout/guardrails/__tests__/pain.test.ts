import { describe, expect, it } from "@jest/globals";
import { painWarnings } from "../pain";
import type { GuardrailInput, PainRow } from "../types";

const NOW = new Date(2025, 11, 10, 18); // Wed 10 Dec
const inp = (pain: PainRow[]): GuardrailInput => ({
  sets: [],
  exercises: new Map(),
  outcomes: [],
  pain,
  now: NOW,
});
const row = (
  date: string,
  score: number,
  workoutId: string | null,
  exerciseId: string | null,
  extra: Partial<PainRow> = {}
): PainRow => ({
  date,
  kind: "joint",
  part: "elbow",
  side: "left",
  score,
  reason: null,
  workoutId,
  exerciseId,
  ...extra,
});
const SPOT = { kind: "joint", part: "elbow", side: "left" };

describe("painWarnings", () => {
  it("fires when the last 3 sessions rise, skipping the exercises they hurt on", () => {
    const [w, ...rest] = painWarnings(
      inp([
        row("2025-10-20", 1, "w0", "old"), // over 28 days ago: not skipped
        row("2025-12-01", 3, "w1", "pull"),
        row("2025-12-04", 2, "w2", "row"),
        row("2025-12-04", 4, "w2", "pull"),
        row("2025-12-08", 6, "w3", "pull"),
      ])
    );
    expect(rest).toEqual([]);
    expect(w).toEqual({
      rule: "pain",
      key: "pain:joint:elbow:left",
      severity: "red",
      subject: "Left elbow",
      title: "Left elbow pain rising",
      reason: "3 → 4 → 6 over your last 3 workouts",
      level: 6,
      fix: { kind: "skip", exerciseIds: ["pull", "row"], spot: SPOT },
    });
  });

  it("is quiet when the scores don't each rise", () => {
    expect(
      painWarnings(
        inp([
          row("2025-12-01", 3, "w1", "pull"),
          row("2025-12-04", 4, "w2", "pull"),
          row("2025-12-08", 4, "w3", "pull"),
        ])
      )
    ).toEqual([]);
  });

  it("fires when the latest rising session is exactly 14 days ago", () => {
    expect(
      painWarnings(
        inp([
          row("2025-11-20", 3, "w1", "pull"),
          row("2025-11-23", 4, "w2", "pull"),
          row("2025-11-26", 5, "w3", "pull"),
        ])
      )
    ).toMatchObject([{ title: "Left elbow pain rising", level: 5 }]);
  });

  it("says sessions, not workouts, when a rising session has no workout", () => {
    const [w] = painWarnings(
      inp([
        row("2025-12-01", 3, "w1", "pull"),
        row("2025-12-04", 4, null, null),
        row("2025-12-08", 5, "w3", "pull"),
      ])
    );
    expect(w.reason).toBe("3 → 4 → 5 over your last 3 sessions");
  });

  it("is quiet when the latest rising session is over 14 days ago", () => {
    expect(
      painWarnings(
        inp([
          row("2025-11-15", 3, "w1", "pull"),
          row("2025-11-20", 4, "w2", "pull"),
          row("2025-11-25", 5, "w3", "pull"),
        ])
      )
    ).toEqual([]);
  });

  it("fires on a single 6 in the last 7 days", () => {
    const [w] = painWarnings(inp([row("2025-12-05", 6, "w1", "pull")]));
    expect(w).toMatchObject({
      title: "Left elbow pain at 6",
      reason: "Scored 6 on 5 Dec",
      level: 6,
      fix: { kind: "skip", exerciseIds: ["pull"], spot: SPOT },
    });
  });

  it("fires on a 6 exactly 7 days ago", () => {
    expect(painWarnings(inp([row("2025-12-03", 6, "w1", "pull")]))).toMatchObject([
      { title: "Left elbow pain at 6", reason: "Scored 6 on 3 Dec" },
    ]);
  });

  it("is quiet on a 5 in the last 7 days", () => {
    expect(painWarnings(inp([row("2025-12-09", 5, "w1", "pull")]))).toEqual([]);
  });

  it("shows an unknown part as stored, even one named like an object property", () => {
    const subject = (extra: Partial<PainRow>) =>
      painWarnings(inp([row("2025-12-09", 7, "w1", "pull", extra)]))[0].subject;
    expect(subject({ part: "kneecap", side: null })).toBe("Kneecap");
    expect(subject({ part: "toString" })).toBe("Left toString");
  });

  it("is quiet on a 6 eight days ago", () => {
    expect(painWarnings(inp([row("2025-12-02", 6, "w1", "pull")]))).toEqual([]);
  });

  it("ignores protect rows", () => {
    expect(painWarnings(inp([row("2025-12-09", 8, "w1", "pull", { reason: "protect" })]))).toEqual(
      []
    );
  });

  it("has no fix when no exercise is known for the spot", () => {
    const [w] = painWarnings(
      inp([row("2025-12-09", 7, null, null, { kind: "muscle", part: "biceps", side: null })])
    );
    expect(w).toMatchObject({
      key: "pain:muscle:biceps:none",
      subject: "Biceps",
      title: "Biceps pain at 7",
      fix: null,
    });
  });
});

describe("ongoing body logs", () => {
  const log = (date: string, score: number, cause: string | null = "lifting") =>
    row(date, score, null, null, { ongoing: true, cause });

  it("warns every day while still there, with since and cause", () => {
    const [w] = painWarnings(inp([log("2025-11-25", 6)]));
    expect([w.title, w.reason, w.level]).toEqual([
      "Left elbow pain at 6",
      "Still there since 25 Nov · lifting",
      6,
    ]);
  });
  it("leaves the cause out when there is none", () => {
    expect(painWarnings(inp([log("2025-11-25", 6, null)]))[0].reason).toBe(
      "Still there since 25 Nov"
    );
  });
  it("is quiet under 6", () => {
    expect(painWarnings(inp([log("2025-11-25", 5)]))).toEqual([]);
  });
  it("keeps the workout's line when workout pain scored higher", () => {
    const [w] = painWarnings(inp([log("2025-11-25", 6), row("2025-12-08", 7, "w3", "pull")]));
    expect(w.reason).toBe("Scored 7 on 8 Dec");
  });
  it("doesn't make a rising trend out of the carried score", () => {
    // Sessions by date: 5 (2 Dec, the log), 2, 4. Carrying the 5 to today as a session would
    // read 2 → 4 → 5 and fire "rising"
    const ws = painWarnings(
      inp([
        log("2025-12-02", 5),
        row("2025-12-04", 2, "w1", "pull"),
        row("2025-12-06", 4, "w2", "pull"),
      ])
    );
    expect(ws).toEqual([]);
  });
  it("doesn't carry a log dated after today", () => {
    expect(painWarnings(inp([log("2025-12-12", 7)]))).toEqual([]);
  });
  it("names the log that set the carried score", () => {
    const [w] = painWarnings(inp([log("2025-11-20", 4, "chores"), log("2025-11-25", 7, "sport")]));
    expect([w.title, w.reason]).toEqual([
      "Left elbow pain at 7",
      "Still there since 25 Nov · sport",
    ]);
  });
  it("never warns for an ongoing feels-off log", () => {
    expect(painWarnings(inp([{ ...log("2025-12-09", 8), reason: "off" }]))).toEqual([]);
  });
  it("never warns for a gone log", () => {
    expect(painWarnings(inp([row("2025-12-09", 7, null, null, { gone: true })]))).toEqual([]);
  });
  it("only counts on its own date without carryOngoing", () => {
    expect(painWarnings(inp([log("2025-11-25", 6)]), { carryOngoing: false })).toEqual([]);
  });
});
