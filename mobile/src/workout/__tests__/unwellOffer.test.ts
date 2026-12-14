import { describe, expect, it } from "@jest/globals";
import {
  inSpans,
  mergeOffers,
  unwellLines,
  unwellOffer,
  unwellDays,
  unwellSpan,
  type UnwellLog,
} from "../unwellOffer";

const today = new Date(2026, 11, 12, 9, 0);
const log = (extra: Partial<UnwellLog> = {}): UnwellLog => ({
  id: "u1",
  date: "2026-12-11",
  status: "gone",
  goneOn: null,
  severity: "a_bit_off",
  ...extra,
});
const offer = (logs: UnwellLog[], extra: { sickDays?: string[]; workoutDays?: string[] } = {}) =>
  unwellOffer({ logs, sickDays: [], workoutDays: [], today, ...extra });

describe("unwellLines", () => {
  it("suggests Lighter when it is mostly gone and wasn't Sick", () => {
    expect(unwellLines(log(), today)).toEqual({
      title: "You felt a bit off yesterday. Go easier?",
      sub: "Mostly gone, so Lighter fits. Back to full when you feel normal.",
      offered: ["lighter", "minimum"],
    });
  });

  it("suggests Minimum while it is still there", () => {
    const o = unwellLines(log({ status: "ongoing", severity: "coming_down" }), today);
    expect(o.title).toBe("You've felt something coming on since yesterday. Go easier?");
    expect(o.sub).toBe("Still feeling it, so Minimum fits. Back to full when you feel normal.");
    expect(o.offered).toEqual(["minimum", "lighter"]);
  });

  it("suggests Minimum after being Sick, even when it is gone", () => {
    const o = unwellLines(log({ severity: "sick", date: "2026-12-10" }), today);
    expect(o.title).toBe("You were sick 2 days ago. Go easier?");
    expect(o.offered[0]).toBe("minimum");
  });

  it("says today and older days in words", () => {
    expect(unwellLines(log({ status: "ongoing", date: "2026-12-12" }), today).title).toBe(
      "You've felt a bit off today. Go easier?"
    );
    expect(
      unwellLines(log({ status: "ongoing", date: "2026-12-03", severity: "sick" }), today).title
    ).toBe("You've been sick since 3 Dec. Go easier?");
    expect(unwellLines(log({ date: "2026-12-03", severity: null }), today).title).toBe(
      "You felt unwell on 3 Dec. Go easier?"
    );
  });
});

describe("unwellOffer", () => {
  it("offers while a log is still there, however old", () => {
    expect(offer([log({ status: "ongoing", date: "2026-11-20" })])?.offered[0]).toBe("minimum");
  });

  it("offers for a log from the last 2 days, even after a workout", () => {
    expect(offer([log({ date: "2026-12-10" })], { workoutDays: ["2026-12-11"] })).not.toBeNull();
  });

  it("ramps back on exactly one workout after the log went", () => {
    const gone = log({ date: "2026-12-01", goneOn: "2026-12-05" });
    expect(offer([gone], { workoutDays: ["2026-12-03"] })).not.toBeNull();
    expect(offer([gone], { workoutDays: ["2026-12-03", "2026-12-06"] })).toBeNull();
  });

  it("ramps back from the start day of a log saved as gone", () => {
    const saved = log({ date: "2026-12-01" });
    expect(offer([saved])).not.toBeNull();
    expect(offer([saved], { workoutDays: ["2026-12-01"] })).toBeNull();
  });

  it("prefers the ongoing log, then the newest", () => {
    const old = log({ id: "a", date: "2026-11-01", status: "ongoing", severity: "sick" });
    const recent = log({ id: "b", date: "2026-12-11" });
    expect(offer([recent, old])?.title).toBe("You've been sick since 1 Nov. Go easier?");
    const newer = log({ id: "c", date: "2026-12-12", severity: "coming_down" });
    expect(offer([recent, newer])?.title).toBe("You felt something coming on today. Go easier?");
  });

  it("ignores a log that starts after today", () => {
    expect(offer([log({ date: "2026-12-13", status: "ongoing" })])).toBeNull();
  });

  it("offers Minimum after a calendar day marked Sick in the previous 2 days", () => {
    expect(offer([], { sickDays: ["2026-12-10"] })).toEqual({
      title: "You were sick 2 days ago. Go easier?",
      sub: "A sick day, so Minimum fits. Back to full when you feel normal.",
      offered: ["minimum", "lighter"],
    });
    expect(offer([], { sickDays: ["2026-12-09", "2026-12-12"] })).toBeNull();
  });

  it("lets a log win over a Sick day", () => {
    expect(offer([log()], { sickDays: ["2026-12-11"] })?.offered[0]).toBe("lighter");
  });

  it("offers nothing without a log or a Sick day", () => {
    expect(offer([])).toBeNull();
  });
});

describe("mergeOffers", () => {
  const lighter = unwellLines(log(), today);

  it("keeps either offer alone", () => {
    expect(mergeOffers(lighter, null)).toBe(lighter);
    expect(mergeOffers(null, ["lighter"])).toEqual({ offered: ["lighter"] });
    expect(mergeOffers(null, null)).toBeNull();
  });

  it("keeps Unwell's words when readiness agrees", () => {
    expect(mergeOffers(lighter, ["lighter"])).toEqual(lighter);
  });

  it("moves to Minimum after a Wrecked answer, saying why", () => {
    expect(mergeOffers(lighter, ["minimum", "lighter"])).toEqual({
      title: lighter.title,
      sub: "A rough day today too, so Minimum fits. Back to full when you feel normal.",
      offered: ["minimum", "lighter"],
    });
  });
});

describe("unwellSpan", () => {
  it("runs from the start to today while it is still there", () => {
    expect(unwellSpan(log({ status: "ongoing", date: "2026-12-09" }), today)).toEqual({
      from: "2026-12-09",
      to: "2026-12-12",
    });
  });

  it("runs to the day it went, or covers only its start when saved as gone", () => {
    expect(unwellSpan(log({ date: "2026-12-05", goneOn: "2026-12-08" }), today).to).toBe(
      "2026-12-08"
    );
    expect(unwellSpan(log({ date: "2026-12-05" }), today)).toEqual({
      from: "2026-12-05",
      to: "2026-12-05",
    });
  });

  it("finds a day inside any span", () => {
    const spans = [{ from: "2026-12-01", to: "2026-12-03" }];
    expect(inSpans(spans, "2026-12-02")).toBe(true);
    expect(inSpans(spans, "2026-12-04")).toBe(false);
  });
});

describe("unwellDays", () => {
  it("lists the covered days inside the range only", () => {
    const logs = [
      log({ date: "2026-11-29", status: "gone", goneOn: "2026-12-02" }),
      log({ date: "2026-12-10", status: "ongoing" }),
    ];
    expect([...unwellDays(logs, "2026-12-01", "2026-12-31", today)]).toEqual([
      "2026-12-01",
      "2026-12-02",
      "2026-12-10",
      "2026-12-11",
      "2026-12-12",
    ]);
  });
});
