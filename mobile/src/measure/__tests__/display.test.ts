import { describe, expect, it } from "@jest/globals";
import {
  cardRows,
  changeColor,
  changeSince,
  dayAndTime,
  dueLabel,
  historyChanges,
  lastMeasured,
  parseKg,
  relativeDay,
  sidedValue,
  signed,
  siteHistory,
  sparkPoints,
  stepKg,
  trendSummary,
  GAIN,
  LOSS,
  SAME,
} from "../display";
import type { SiteEntry } from "../rules";

const local = (d: number, h = 8, m = 0) => new Date(2026, 11, d, h, m).toISOString();
const now = new Date(2026, 11, 14, 20, 0);

describe("relativeDay and dayAndTime", () => {
  it("today", () => expect(dayAndTime(local(14, 8, 12), now)).toBe("today 08:12"));
  it("yesterday", () => expect(relativeDay(local(13), now)).toBe("yesterday"));
  it("older days by name", () => expect(relativeDay(local(12), now)).toBe("Sat 12 Dec"));
  it("adds the year outside this one", () =>
    expect(relativeDay(new Date(2022, 1, 8, 8), now)).toBe("Tue 8 Feb 2022"));
});

describe("signed", () => {
  it("plus", () => expect(signed(0.5)).toBe("+0.5"));
  it("minus sign", () => expect(signed(-0.2)).toBe("−0.2"));
  it("zero", () => expect(signed(0.04)).toBe("±0"));
});

describe("changeColor", () => {
  it("green, amber, grey", () => {
    expect(changeColor(0.3)).toBe(GAIN);
    expect(changeColor(-0.3)).toBe(LOSS);
    expect(changeColor(0)).toBe(SAME);
  });
});

describe("changeSince", () => {
  it("names the weekday within a week", () =>
    expect(changeSince(78.2, { kg: 78.4, at: local(12) }, now)).toBe("−0.2 since Sat"));
  it("yesterday", () =>
    expect(changeSince(78.5, { kg: 78.4, at: local(13) }, now)).toBe("+0.1 since yesterday"));
  it("a date when older", () =>
    expect(changeSince(78.4, { kg: 78.4, at: local(1) }, now)).toBe("±0 since 1 Dec"));
  it("the time for earlier today", () =>
    expect(changeSince(78, { kg: 78.4, at: local(14, 7, 30) }, now)).toBe("−0.4 since 07:30"));
});

describe("trendSummary", () => {
  it("both parts", () =>
    expect(trendSummary({ average: 78.4, weekly: -0.3 })).toBe("7-day avg 78.4 · −0.3/week"));
  it("only the average", () =>
    expect(trendSummary({ average: 78, weekly: null })).toBe("7-day avg 78.0"));
  it("nothing", () => expect(trendSummary({ average: null, weekly: null })).toBeNull());
});

describe("sidedValue", () => {
  it("left / right", () => expect(sidedValue(36.5, 36.6)).toBe("36.5 / 36.6"));
  it("a dash for a missing side", () => expect(sidedValue(36, null)).toBe("36.0 / –"));
});

describe("cardRows", () => {
  const e = (
    d: number,
    site: SiteEntry["site"],
    side: SiteEntry["side"],
    cm: number,
    pumped = false
  ) => ({ at: local(d), site, side, cm, cm2: null, pumped }) as SiteEntry;

  it("one row per measured site, top to bottom, latest non-pumped value", () => {
    const rows = cardRows([
      e(1, "waist", "none", 84),
      e(10, "waist", "none", 83.5),
      e(12, "waist", "none", 85, true),
      e(10, "forearm", "left", 30.1),
      e(10, "forearm", "right", 30.4),
    ]);
    expect(rows).toEqual([
      { key: "forearm", label: "Forearm", value: "30.1 / 30.4", change: null },
      { key: "waist", label: "Waist", value: "83.5", change: -0.5 },
    ]);
  });
  it("a site measured once has no change", () =>
    expect(cardRows([e(10, "chest", "none", 100)])[0].change).toBeNull());
  it("a site measured only pumped still shows its value", () =>
    expect(cardRows([e(10, "chest", "none", 101, true)])[0].value).toBe("101.0"));
});

describe("footer labels", () => {
  it("last measured", () => expect(lastMeasured(local(14))).toBe("Last measured 14 Dec"));
  it("due in whole weeks", () =>
    expect(dueLabel(new Date(2026, 10, 14, 8).toISOString(), now)).toBe(
      "Measure · 4 weeks since last"
    ));
});

describe("sparkPoints", () => {
  it("needs two points", () =>
    expect(sparkPoints([{ day: now, average: 78 }], 96, 34, 3)).toEqual([]));
  it("spreads by day, higher kg higher up", () => {
    const pts = sparkPoints(
      [
        { day: new Date(2026, 11, 1), average: 79 },
        { day: new Date(2026, 11, 2), average: 78 },
        { day: new Date(2026, 11, 3), average: 78.5 },
      ],
      96,
      34,
      3
    );
    expect(pts).toEqual([
      { x: 3, y: 3 },
      { x: 48, y: 31 },
      { x: 93, y: 17 },
    ]);
  });
  it("a flat line sits in the middle", () => {
    const pts = sparkPoints(
      [
        { day: new Date(2026, 11, 1), average: 78 },
        { day: new Date(2026, 11, 5), average: 78 },
      ],
      96,
      34,
      3
    );
    expect(pts.map(p => p.y)).toEqual([17, 17]);
  });
});

describe("parseKg and stepKg", () => {
  it("accepts a comma", () => expect(parseKg("78,25")).toBe(78.3));
  it("empty and out of range are null", () => {
    expect(parseKg("")).toBeNull();
    expect(parseKg("19.9")).toBeNull();
    expect(parseKg("301")).toBeNull();
    expect(parseKg("abc")).toBeNull();
  });
  it("steps 0.1 within the range", () => {
    expect(stepKg(78.2, -0.1)).toBe(78.1);
    expect(stepKg(null, 0.1)).toBe(70.1);
    expect(stepKg(300, 0.1)).toBe(300);
    expect(stepKg(20, -0.1)).toBe(20);
  });
});

describe("historyChanges", () => {
  const entry = (d: number, cm: number, pumped = false): SiteEntry => ({
    at: local(d),
    site: "waist",
    side: "none",
    cm,
    cm2: null,
    pumped,
  });
  const sessions = [
    { at: local(14), pumped: true },
    { at: local(10), pumped: false },
    { at: local(1), pumped: false },
  ];
  // Newest first, as loadWeighIns returns them
  const weighIns = [
    { at: local(12), kg: 77 },
    { at: local(10), kg: 78.0 },
    { at: local(1), kg: 79.2 },
  ];

  it("weight and waist between the last two non-pumped sessions", () =>
    expect(
      historyChanges(weighIns, sessions, [entry(1, 84), entry(10, 82), entry(14, 85, true)])
    ).toEqual({ weight: -1.2, waist: -2 }));

  it("nulls with fewer than two non-pumped sessions", () =>
    expect(historyChanges(weighIns, sessions.slice(0, 2), [entry(10, 82)])).toEqual({
      weight: null,
      waist: null,
    }));

  it("no weight change when a session has no weigh-in at or before it", () =>
    expect(
      historyChanges(weighIns.slice(0, 2), sessions, [entry(1, 84), entry(10, 82)]).weight
    ).toBeNull());

  it("no waist change when one of the two sessions skipped waist", () => {
    const three = [{ at: local(12), pumped: false }, ...sessions.slice(1)];
    expect(historyChanges(weighIns, three, [entry(1, 84), entry(10, 82)]).waist).toBeNull();
  });
});

describe("siteHistory", () => {
  const e = (
    d: number,
    side: SiteEntry["side"],
    cm: number,
    pumped = false,
    cm2: number | null = null
  ) => ({
    sessionId: `s${d}`,
    at: local(d),
    site: "upperArmFlexed" as const,
    side,
    cm,
    cm2,
    pumped,
  });

  it("one row per session, newest first, with left / right", () =>
    expect(
      siteHistory(
        [e(1, "left", 36, false, 36.4), e(1, "right", 36.1), e(5, "left", 37, true)],
        "upperArmFlexed"
      )
    ).toEqual([
      { sessionId: "s5", at: local(5), pumped: true, value: "37.0 / –" },
      { sessionId: "s1", at: local(1), pumped: false, value: "36.2 / 36.1" },
    ]));

  it("an unsided site shows one value and skips other sites", () =>
    expect(
      siteHistory([{ ...e(2, "none", 101), site: "chest" as const }, e(3, "left", 36)], "chest")
    ).toEqual([{ sessionId: "s2", at: local(2), pumped: false, value: "101.0" }]));
});
