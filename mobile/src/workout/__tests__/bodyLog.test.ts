import { describe, expect, it } from "@jest/globals";
import {
  bodyLogRows,
  bodyLogTitle,
  goneUpdate,
  logLines,
  sinceDate,
  sinceLabels,
  sinceOf,
  type BodyLogDraft,
} from "../bodyLog";
import { groupSpots } from "../massage";
import type { PainEntry } from "../pain";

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
      massageType: null,
      intensity: null,
      severity: null,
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
  it("keeps a picked end day only for gone pain or feels off that lasted days", () => {
    const gone = { status: "gone" as const, goneOn: "2026-09-08" };
    expect(bodyLogRows(draft({ ...gone, lasted: "days" }), ids()).log.goneOn).toBe("2026-09-08");
    expect(bodyLogRows(draft({ ...gone, kind: "off", lasted: "days" }), ids()).log.goneOn).toBe(
      "2026-09-08"
    );
    expect(bodyLogRows(draft({ ...gone, lasted: "hours" }), ids()).log.goneOn).toBeNull();
    expect(
      bodyLogRows(draft({ goneOn: "2026-09-08", lasted: "days" }), ids()).log.goneOn
    ).toBeNull();
    expect(
      bodyLogRows(draft({ ...gone, kind: "massage", lasted: "days" }), ids()).log.goneOn
    ).toBeNull();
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

describe("bodyLogRows for a massage", () => {
  const massage = draft({
    kind: "massage",
    spots: [{ kind: "muscle", part: "traps", side: null, score: 0 }],
    cause: "lifting",
    status: "ongoing",
    lasted: "hours",
    massageType: "deep_tissue",
    intensity: 4,
  });
  it("stores type and intensity, and is never ongoing, caused or lasting", () => {
    const { log } = bodyLogRows(massage, ids());
    expect(log).toMatchObject({
      kind: "massage",
      massageType: "deep_tissue",
      intensity: 4,
      cause: null,
      status: "gone",
      lasted: null,
    });
  });
  it("stores the areas as pain rows with reason massage and score 0", () => {
    const { pain } = bodyLogRows({ ...massage, spots: [{ ...massage.spots[0], score: 5 }] }, ids());
    expect(pain.map(p => [p.part, p.reason, p.score, p.logId])).toEqual([
      ["traps", "massage", 0, "id1"],
    ]);
  });
  it("drops type and intensity from a pain log", () => {
    const { log } = bodyLogRows(draft({ massageType: "sports", intensity: 2 }), ids());
    expect([log.massageType, log.intensity]).toEqual([null, null]);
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
      icon: "pain",
      title: "Lower back 5, Right wrist 3 · Cracked a joint",
      sub: "Since yesterday",
    });
  });
  it("says how long a gone log lasted", () => {
    const gone = { ...log, status: "gone", lasted: "hours" };
    expect(logLines(gone, [neck], new Date(2026, 11, 10, 12)).sub).toBe("Lasted hours · gone");
  });
  it("counts the days from the day it went", () => {
    const gone = { ...log, status: "gone", lasted: "days", goneOn: "2026-12-19" };
    expect(logLines(gone, [neck], new Date(2026, 11, 20, 12)).sub).toBe("Lasted 10 days · gone");
    const day = { ...gone, lasted: "day", goneOn: "2026-12-10" };
    expect(logLines(day, [neck], new Date(2026, 11, 20, 12)).sub).toBe("Lasted a day · gone");
    // Gone before it went down to the day, or picked with no day: the label
    expect(logLines({ ...gone, goneOn: null }, [neck], new Date(2026, 11, 20)).sub).toBe(
      "Lasted days · gone"
    );
  });
  it("has no scores for feels off, and a date for older logs", () => {
    const off = { ...log, kind: "off", cause: null };
    expect(logLines(off, [{ ...neck, score: 0 }], new Date(2026, 11, 20, 12))).toEqual({
      icon: "off",
      title: "Lower back",
      sub: "Since 9 Dec",
    });
  });
  it("names a massage's areas, type and intensity", () => {
    const m = {
      ...log,
      kind: "massage",
      cause: null,
      status: "gone",
      massageType: "deep_tissue",
      intensity: 4,
    };
    const traps = { kind: "muscle", part: "traps", side: null, score: 0 } as const;
    expect(logLines(m, [traps, { ...neck, score: 0 }], new Date(2026, 11, 10, 12))).toEqual({
      icon: "massage",
      title: "Massage · Traps, Lower back",
      sub: "Deep tissue · intensity 4",
    });
    expect(logLines({ ...m, massageType: null, intensity: null }, [traps], new Date()).sub).toBe(
      "Massage"
    );
  });
  it("counts a massage's areas past two, both sides as one", () => {
    const m = { ...log, kind: "massage", massageType: "deep_tissue", intensity: 4 };
    const spot = (part: string, side: "left" | "right" | null = null) =>
      ({ kind: "muscle", part, side, score: 0 }) as PainEntry;
    const both = [spot("traps", "left"), spot("traps", "right")];
    expect(logLines(m, both, new Date()).title).toBe("Massage · Traps");
    expect(logLines(m, [...both, spot("lats"), spot("glutes")], new Date()).title).toBe(
      "Massage · 3 areas"
    );
  });
  it("calls a massage of every muscle full body", () => {
    const m = { ...log, kind: "massage", massageType: "relaxing", intensity: 2 };
    expect(logLines(m, groupSpots("full_body"), new Date()).title).toBe("Massage · Full body");
  });
  it("says since today on the day it started", () => {
    expect(logLines(log, [neck], new Date(2026, 11, 9, 12)).sub).toBe("Since today");
  });
});

describe("an Unwell log", () => {
  const unwell = draft({ kind: "unwell", severity: "coming_down", status: "ongoing" });

  it("stores its severity and no spots or cause", () => {
    const { log, pain } = bodyLogRows(unwell, ids());
    expect([log.kind, log.severity, log.cause, pain]).toEqual(["unwell", "coming_down", null, []]);
  });

  it("drops a severity from every other kind", () => {
    expect(bodyLogRows(draft({ severity: "sick" }), ids()).log.severity).toBeNull();
  });

  it("lists as Unwell with how bad, without spots", () => {
    const { log } = bodyLogRows(unwell, ids());
    expect(logLines(log, [], new Date(2026, 11, 10, 12))).toEqual({
      icon: "unwell",
      title: "Unwell · Coming down with something",
      sub: "Since yesterday",
    });
    expect(logLines({ ...log, severity: null }, [], new Date(2026, 11, 10, 12)).title).toBe(
      "Unwell"
    );
  });
});

describe("since", () => {
  const today = "2026-12-12";
  it("turns a chip into a day, keeping Earlier's picked day", () => {
    expect(sinceDate("today", today, "x")).toBe("2026-12-12");
    expect(sinceDate("yesterday", today, "x")).toBe("2026-12-11");
    expect(sinceDate("two_days", today, "x")).toBe("2026-12-10");
    expect(sinceDate("earlier", today, "2026-12-01")).toBe("2026-12-01");
  });
  it("counts from a past day picked on the calendar", () => {
    expect(sinceDate("today", "2026-12-08", "x")).toBe("2026-12-08");
    expect(sinceDate("yesterday", "2026-12-08", "x")).toBe("2026-12-07");
    expect(sinceDate("two_days", "2026-12-08", "x")).toBe("2026-12-06");
  });
  it("turns a day back into its chip", () => {
    expect(
      ["2026-12-12", "2026-12-11", "2026-12-10", "2026-12-01"].map(d => sinceOf(d, today))
    ).toEqual(["today", "yesterday", "two_days", "earlier"]);
    expect(sinceOf("2026-12-07", "2026-12-08")).toBe("yesterday");
  });
  it("labels a future day's chips by date", () => {
    expect(sinceLabels("2026-12-15", new Date(2026, 11, 12, 9))).toEqual({
      today: "Tue 15 Dec",
      yesterday: "Mon 14",
      two_days: "Sun 13",
      earlier: "Earlier…",
    });
  });
  it("labels the chips relative to today, or by date for a past day", () => {
    const now = new Date(2026, 11, 12, 9);
    expect(sinceLabels("2026-12-12", now)).toEqual({
      today: "Today",
      yesterday: "Yesterday",
      two_days: "2 days ago",
      earlier: "Earlier…",
    });
    expect(sinceLabels("2026-12-08", now)).toEqual({
      today: "Tue 8 Dec",
      yesterday: "Mon 7",
      two_days: "Sun 6",
      earlier: "Earlier…",
    });
  });
});

describe("bodyLogTitle", () => {
  const now = new Date(2026, 11, 10, 9);
  it("names the kind and the day, Today and Yesterday for those", () => {
    expect(bodyLogTitle("pain", "2026-12-10", now)).toBe("Pain · Today");
    expect(bodyLogTitle("off", "2026-12-09", now)).toBe("Feels off · Yesterday");
    expect(bodyLogTitle("unwell", "2026-12-08", now)).toBe("Unwell · Tue 8 Dec");
    expect(bodyLogTitle("massage", "2026-12-11", now)).toBe("Massage · Fri 11 Dec");
  });
});
