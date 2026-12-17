import { describe, expect, it } from "@jest/globals";
import { lastPains, painWarnings } from "../pain";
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
/** The red warnings: a quiet red rule still leaves the softer amber card */
const red = (...args: Parameters<typeof painWarnings>) =>
  painWarnings(...args).filter(w => w.severity === "red");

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
      key: "pain:elbow",
      severity: "red",
      subject: "Left elbow",
      title: "Left elbow pain rising",
      reason: "3 → 4 → 6 over your last 3 workouts",
      level: 6,
      fix: { kind: "skip", exerciseIds: ["pull", "row"], spot: SPOT },
      spot: SPOT,
      painFix: "skip",
      source: { exerciseIds: ["pull", "row"], log: null },
      history: [
        { date: "2025-12-01", score: 3, exerciseId: "pull" },
        { date: "2025-12-04", score: 4, exerciseId: "pull" },
        { date: "2025-12-08", score: 6, exerciseId: "pull" },
      ],
    });
  });

  it("is quiet when the scores don't each rise", () => {
    expect(
      red(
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
      red(
        inp([
          row("2025-11-15", 3, "w1", "pull"),
          row("2025-11-20", 4, "w2", "pull"),
          row("2025-11-25", 5, "w3", "pull"),
        ])
      )
    ).toEqual([]);
  });

  it("eases back in after a single 6 in the last 7 days with nothing still there", () => {
    const [w] = painWarnings(inp([row("2025-12-05", 6, "w1", "pull")]));
    expect(w).toMatchObject({
      title: "Left elbow pain at 6",
      reason: "Scored 6 on 5 Dec",
      level: 6,
      fix: { kind: "easeSpot", exerciseIds: ["pull"], spot: SPOT, step: 1 },
      painFix: "easeSpot",
      source: { exerciseIds: ["pull"], log: null },
    });
  });

  it("fires on a 6 exactly 7 days ago", () => {
    expect(painWarnings(inp([row("2025-12-03", 6, "w1", "pull")]))).toMatchObject([
      { title: "Left elbow pain at 6", reason: "Scored 6 on 3 Dec" },
    ]);
  });

  it("is quiet on a 5 in the last 7 days", () => {
    expect(red(inp([row("2025-12-09", 5, "w1", "pull")]))).toEqual([]);
  });

  it("shows an unknown part as stored, even one named like an object property", () => {
    const subject = (extra: Partial<PainRow>) =>
      painWarnings(inp([row("2025-12-09", 7, "w1", "pull", extra)]))[0].subject;
    expect(subject({ part: "kneecap", side: null })).toBe("Kneecap");
    expect(subject({ part: "toString" })).toBe("Left toString");
  });

  it("is quiet on a 6 eight days ago", () => {
    expect(red(inp([row("2025-12-02", 6, "w1", "pull")]))).toEqual([]);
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
      key: "pain:biceps",
      subject: "Biceps",
      title: "Biceps pain at 7",
      fix: null,
      painFix: "easeSpot",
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
  it("skips while the log is still there, naming the log as the source", () => {
    const [w] = painWarnings(inp([log("2025-11-25", 6), row("2025-12-01", 3, "w1", "pull")]));
    expect(w).toMatchObject({
      painFix: "skip",
      fix: { kind: "skip", exerciseIds: ["pull"] },
      source: { exerciseIds: [], log: { cause: "lifting", since: "2025-11-25" } },
    });
  });
  it("skips when a log is still there though a workout scored higher", () => {
    const [w] = painWarnings(inp([log("2025-11-25", 3), row("2025-12-08", 7, "w3", "pull")]));
    expect(w).toMatchObject({
      painFix: "skip",
      source: { exerciseIds: ["pull"], log: null },
    });
  });
  it("leaves the cause out when there is none", () => {
    expect(painWarnings(inp([log("2025-11-25", 6, null)]))[0].reason).toBe(
      "Still there since 25 Nov"
    );
  });
  it("is quiet under 6", () => {
    expect(red(inp([log("2025-11-25", 5)]))).toEqual([]);
  });
  it("keeps the workout's line when workout pain scored higher", () => {
    const [w] = painWarnings(inp([log("2025-11-25", 6), row("2025-12-08", 7, "w3", "pull")]));
    expect(w.reason).toBe("Scored 7 on 8 Dec");
  });
  it("doesn't make a rising trend out of the carried score", () => {
    // Sessions by date: 5 (2 Dec, the log), 2, 4. Carrying the 5 to today as a session would
    // read 2 → 4 → 5 and fire "rising"
    const ws = red(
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
    expect(red(inp([row("2025-12-09", 7, null, null, { gone: true })]))).toEqual([]);
  });
  it("only counts on its own date without carryOngoing", () => {
    expect(red(inp([log("2025-11-25", 6)]), { carryOngoing: false })).toEqual([]);
  });
});

describe("regions", () => {
  it("joins left, right and no side of one spot for the thresholds", () => {
    const [w, ...rest] = painWarnings(
      inp([
        row("2025-12-01", 3, "w1", "pull", { side: "left" }),
        row("2025-12-04", 4, "w2", "pull", { side: "right" }),
        row("2025-12-08", 5, "w3", "row", { side: null }),
      ])
    );
    expect(rest).toEqual([]);
    expect(w).toMatchObject({
      key: "pain:elbow",
      severity: "red",
      title: "Elbow pain rising",
      spot: { kind: "joint", part: "elbow", side: null },
    });
  });

  it("joins a muscle and the joint of the same place", () => {
    const [w, ...rest] = painWarnings(
      inp([
        row("2025-12-01", 3, "w1", "shrug", { kind: "joint", part: "trapezius_neck", side: null }),
        row("2025-12-04", 4, "w2", "shrug", { kind: "muscle", part: "traps", side: "right" }),
        row("2025-12-08", 5, "w3", "shrug", { kind: "muscle", part: "traps", side: "right" }),
      ])
    );
    expect(rest).toEqual([]);
    expect(w).toMatchObject({ key: "pain:traps", severity: "red", subject: "Right traps" });
  });
});

describe("sore and old pain", () => {
  const traps = { kind: "muscle" as const, part: "traps", side: "right" as const };
  const log = (date: string, score: number, extra: Partial<PainRow> = {}) =>
    row(date, score, null, null, { ...traps, ongoing: true, cause: "slept", ...extra });

  it("warns amber for a log still there at any score, however old", () => {
    const [w, ...rest] = painWarnings(inp([log("2025-11-04", 3)]));
    expect(rest).toEqual([]);
    expect(w).toEqual({
      rule: "pain",
      key: "pain:traps",
      severity: "amber",
      subject: "Right traps",
      title: "Right traps sore since 4 Nov · take it slow",
      reason: "Logged at 3 · slept wrong",
      level: 3,
      fix: null,
      spot: traps,
      painFix: "skip",
      source: { exerciseIds: [], log: { cause: "slept", since: "2025-11-04" } },
      history: [{ date: "2025-11-04", score: 3, exerciseId: null }],
    });
  });

  it("dates a sore spot from its first log still there", () => {
    const [w] = painWarnings(inp([log("2025-11-04", 2), log("2025-11-20", 4, { cause: null })]));
    expect([w.title, w.reason, w.level]).toEqual([
      "Right traps sore since 4 Nov · take it slow",
      "Logged at 4 · slept wrong",
      4,
    ]);
  });

  it("stays red when the log still there is 6 or more", () => {
    expect(painWarnings(inp([log("2025-11-04", 6)]))).toMatchObject([
      { key: "pain:traps", severity: "red" },
    ]);
  });

  it("only counts a log still there with carryOngoing", () => {
    expect(
      painWarnings(inp([log("2025-11-04", 5)]), { carryOngoing: false }).map(w => w.title)
    ).toEqual(["You had right traps pain on 4 Nov · ease back in"]);
  });

  it("asks gently about pain in the last 120 days, even a gone log", () => {
    const [w, ...rest] = painWarnings(
      inp([
        row("2025-09-01", 5, "w0", "shrug", traps),
        row("2025-10-02", 4, null, null, { ...traps, gone: true }),
      ])
    );
    expect(rest).toEqual([]);
    expect(w).toEqual({
      rule: "pain",
      key: "pain:traps",
      severity: "amber",
      subject: "Right traps",
      title: "You had right traps pain on 2 Oct · ease back in",
      reason: "Scored 4",
      level: 4,
      fix: { kind: "easeSpot", exerciseIds: ["shrug"], spot: traps, step: 1 },
      spot: traps,
      startOnly: true,
      painFix: "easeSpot",
      source: { exerciseIds: ["shrug"], log: null },
      history: [
        { date: "2025-09-01", score: 5, exerciseId: "shrug" },
        { date: "2025-10-02", score: 4, exerciseId: null },
      ],
    });
  });

  it("only watches a single small pain (1–4): no card until it comes back", () => {
    expect(painWarnings(inp([row("2025-12-07", 4, "w1", "pull", traps)]))).toEqual([]);
  });

  it("asks once a small pain comes back to the spot within 30 days", () => {
    const titles = painWarnings(
      inp([row("2025-10-20", 2, "w0", "pull", traps), row("2025-11-18", 3, "w1", "row", traps)])
    ).map(w => w.title);
    expect(titles).toEqual(["You had right traps pain on 18 Nov · ease back in"]);
  });

  it("keeps watching when small pains are over 30 days apart", () => {
    expect(
      painWarnings(
        inp([row("2025-09-01", 3, "w0", "pull", traps), row("2025-11-01", 3, "w1", "row", traps)])
      )
    ).toEqual([]);
  });

  it("asks after a single pain over 4", () => {
    expect(painWarnings(inp([row("2025-11-01", 5, "w1", "pull", traps)]))).toMatchObject([
      { key: "pain:traps", severity: "amber", startOnly: true },
    ]);
  });

  it("forgets pain over 120 days ago, feels-off and protect rows", () => {
    expect(
      painWarnings(
        inp([
          row("2025-08-11", 5, "w0", "shrug", traps), // 121 days
          row("2025-12-01", 4, null, null, { reason: "off" }),
          row("2025-12-01", 4, "w1", "pull", { reason: "protect" }),
        ])
      )
    ).toEqual([]);
  });

  it("gives one warning per region, the worst", () => {
    const ws = painWarnings(
      inp([
        row("2025-11-01", 3, "w0", "shrug", { kind: "joint", part: "trapezius_neck", side: null }),
        log("2025-11-04", 3),
        row("2025-12-09", 7, "w1", "shrug", traps),
      ])
    );
    expect(ws.map(w => [w.key, w.severity])).toEqual([["pain:traps", "red"]]);
  });
});

describe("lastPains", () => {
  const p = (date: string, score: number, exerciseId: string | null) =>
    ({ date, score, exerciseId, kind: "muscle", part: "traps", side: null }) as PainRow;
  it("keeps the last 3 pain days up to today, each with its worst score", () => {
    expect(
      lastPains(
        [
          p("2025-12-01", 2, "a"),
          p("2025-12-03", 3, null),
          p("2025-12-03", 5, null),
          p("2025-12-03", 1, "b"),
          p("2025-12-05", 0, "c"),
          p("2025-12-06", 4, "c"),
          p("2025-12-08", 6, "d"),
          p("2025-12-20", 7, "e"),
        ],
        "2025-12-10"
      )
    ).toEqual([
      { date: "2025-12-03", score: 5, exerciseId: "b" },
      { date: "2025-12-06", score: 4, exerciseId: "c" },
      { date: "2025-12-08", score: 6, exerciseId: "d" },
    ]);
  });
});
