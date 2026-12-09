import { describe, expect, it } from "@jest/globals";
import { bodyLogRows, goneUpdate, logLines, switchKind, type BodyLogDraft } from "../bodyLog";

const ids = () => {
  let n = 0;
  return () => `id${++n}`;
};
const neck = { kind: "joint", part: "lower_back", side: null, score: 5 } as const;
const wrist = { kind: "joint", part: "wrist", side: "right", score: 3 } as const;
const draft = (extra: Partial<BodyLogDraft> = {}): BodyLogDraft => ({
  date: "2026-12-09",
  kind: "pain",
  spots: [neck],
  cause: "joint_crack",
  note: "",
  status: "ongoing",
  lasted: null,
  ...extra,
});

describe("bodyLogRows", () => {
  it("makes one log row and one pain row per spot, linked by logId", () => {
    const { log, pain } = bodyLogRows(draft({ spots: [neck, wrist] }), ids());
    expect(log).toEqual({
      id: "id1",
      date: "2026-12-09",
      kind: "pain",
      cause: "joint_crack",
      note: null,
      status: "ongoing",
      lasted: null,
      goneOn: null,
    });
    expect(pain.map(p => [p.part, p.score, p.reason, p.logId, p.setId, p.workoutId])).toEqual([
      ["lower_back", 5, "pain", "id1", null, null],
      ["wrist", 3, "pain", "id1", null, null],
    ]);
  });
  it("stores a feels-off log's spots with reason off and score 0", () => {
    const { pain } = bodyLogRows(draft({ kind: "off" }), ids());
    expect(pain.map(p => [p.reason, p.score])).toEqual([["off", 0]]);
  });
  it("keeps the id of a log being edited", () => {
    expect(bodyLogRows(draft(), ids(), "old").log.id).toBe("old");
  });
  it("keeps lasted only when gone, and trims the note", () => {
    expect(bodyLogRows(draft({ lasted: "hours" }), ids()).log.lasted).toBeNull();
    const { log } = bodyLogRows(draft({ status: "gone", lasted: "hours", note: " sore " }), ids());
    expect([log.lasted, log.note]).toEqual(["hours", "sore"]);
  });
});

describe("switchKind", () => {
  it("keeps spots, drops scores to 0 for off and gives 3 back for pain", () => {
    const off = switchKind([neck], "off");
    expect(off).toEqual([{ ...neck, score: 0 }]);
    expect(switchKind(off, "pain")).toEqual([{ ...neck, score: 3 }]);
  });
});

describe("goneUpdate", () => {
  it("marks gone today with the duration", () => {
    expect(goneUpdate("hours", new Date(2026, 11, 10, 12))).toEqual({
      status: "gone",
      lasted: "hours",
      goneOn: "2026-12-10",
    });
  });
});

describe("logLines", () => {
  const log = bodyLogRows(draft({ spots: [neck, wrist] }), ids()).log;
  it("names spots with scores and the cause, and says since when", () => {
    expect(logLines(log, [neck, wrist], new Date(2026, 11, 10, 12))).toEqual({
      title: "🤕 Lower back 5, Right wrist 3 · Cracked a joint",
      sub: "Since yesterday",
    });
  });
  it("says how long a gone log lasted", () => {
    const gone = { ...log, status: "gone", lasted: "hours" };
    expect(logLines(gone, [neck], new Date(2026, 11, 10, 12)).sub).toBe("Lasted hours · gone");
  });
  it("has no scores for feels off, and a date for older logs", () => {
    const off = { ...log, kind: "off", cause: null };
    expect(logLines(off, [{ ...neck, score: 0 }], new Date(2026, 11, 20, 12))).toEqual({
      title: "〰️ Lower back",
      sub: "Since 9 Dec",
    });
  });
  it("says since today on the day it started", () => {
    expect(logLines(log, [neck], new Date(2026, 11, 9, 12)).sub).toBe("Since today");
  });
});
