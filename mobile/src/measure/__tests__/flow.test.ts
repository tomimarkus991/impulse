import { describe, expect, it } from "@jest/globals";
import {
  biggestChange,
  draftValues,
  flowReducer,
  initialFlow,
  keyPhrase,
  jumpLimit,
  lastCalm,
  nextCheck,
  stepNumber,
  summaryRows,
  trainedAgo,
  weightAndWaist,
  type FlowAction,
  type FlowState,
} from "../flow";
import type { SiteEntry } from "../rules";
import { SITES } from "../sites";

const run = (state: FlowState, ...actions: FlowAction[]) => actions.reduce(flowReducer, state);
const next: FlowAction = { type: "next" };
const back: FlowAction = { type: "back" };

// chest is single, upperArmFlexed is sided: sites 0 and 1
const start = () => initialFlow(["chest", "upperArmFlexed"], null);
const atSites = () => run(start(), next, next, next);

describe("flowReducer: moving through the steps", () => {
  it("goes pick → pump → weight → first site", () => {
    const s = start();
    expect(s.step).toBe("pick");
    expect(run(s, next).step).toBe("pump");
    expect(run(s, next, next).step).toBe("weight");
    expect(run(s, next, next, next).step).toEqual({ site: 0, pass: 1 });
  });

  it("stays on pick with nothing picked", () => {
    const s = run(
      start(),
      { type: "toggle", site: "chest" },
      { type: "toggle", site: "upperArmFlexed" }
    );
    expect(run(s, next).step).toBe("pick");
  });

  it("keeps the picks in top-to-bottom order when toggling", () => {
    const s = run(initialFlow(["waist"], null), { type: "toggle", site: "neck" });
    expect(s.picked).toEqual(["neck", "waist"]);
  });

  it("is not pumped when Next leaves the pump step", () => {
    expect(run(start(), next, next).pumped).toBe(false);
  });

  it("sets pumped on Measure anyway and goes to weight", () => {
    const s = run(start(), next, { type: "measureAnyway" });
    expect(s.step).toBe("weight");
    expect(s.pumped).toBe(true);
  });

  it("goes from the last site to the summary", () => {
    expect(run(atSites(), next, next).step).toBe("summary");
  });

  it("steps back one at a time, and from site 0 to weight", () => {
    const s = run(atSites(), next);
    expect(run(s, back).step).toEqual({ site: 0, pass: 1 });
    expect(run(s, back, back).step).toBe("weight");
    expect(run(s, back, back, back).step).toBe("pump");
    expect(run(s, back, back, back, back).step).toBe("pick");
  });

  it("goes back from the summary to the last site", () => {
    expect(run(atSites(), next, next, back).step).toEqual({ site: 1, pass: 1 });
  });

  it("numbers the steps 1 to 5, every site being step 4", () => {
    expect(stepNumber("pick")).toBe(1);
    expect(stepNumber("pump")).toBe(2);
    expect(stepNumber("weight")).toBe(3);
    expect(stepNumber({ site: 3, pass: 2 })).toBe(4);
    expect(stepNumber("summary")).toBe(5);
  });
});

describe("flowReducer: readings", () => {
  const set = (
    site: "chest" | "upperArmFlexed",
    side: "none" | "left" | "right",
    cm: number | null
  ): FlowAction => ({
    type: "setValue",
    site,
    side,
    cm,
  });

  it("writes cm on pass 1", () => {
    const s = run(atSites(), set("chest", "none", 100.5));
    expect(s.values["chest.none"]).toEqual({ cm: 100.5, cm2: null });
  });

  it("skipSite writes no value and moves on", () => {
    const s = run(atSites(), set("chest", "none", 100.5), { type: "skipSite" });
    expect(s.step).toEqual({ site: 1, pass: 1 });
    expect(draftValues(s)).toEqual([]);
  });

  it("is dirty once anything is entered", () => {
    expect(atSites().dirty).toBe(false);
    expect(run(atSites(), set("chest", "none", 100)).dirty).toBe(true);
    expect(run(start(), next, next, { type: "setWeight", kg: 78.2 }).dirty).toBe(true);
  });

  it("isn't dirty from a prefilled weight", () => {
    const s = initialFlow(["chest"], 78.2);
    expect(s.weighInKg).toBe(78.2);
    expect(s.dirty).toBe(false);
  });

  it("isn't dirty from skipping a prefilled weight", () => {
    const s = run(initialFlow(["chest"], 78.2), next, next, { type: "setWeight", kg: null });
    expect(s.weighInKg).toBeNull();
    expect(s.dirty).toBe(false);
  });

  it("measureAgain runs the sites on pass 2 and writes cm2", () => {
    const one = run(
      atSites(),
      set("chest", "none", 100),
      next,
      set("upperArmFlexed", "left", 36),
      next
    );
    expect(one.step).toBe("summary");
    const two = run(one, { type: "measureAgain" });
    expect(two.step).toEqual({ site: 0, pass: 2 });
    const done = run(two, set("chest", "none", 101), next, next);
    expect(done.step).toBe("summary");
    expect(done.values["chest.none"]).toEqual({ cm: 100, cm2: 101 });
    expect(done.pass2).toBe(true);
    // Once measured twice there is no third pass
    expect(run(done, { type: "measureAgain" }).step).toBe("summary");
  });

  it("goes back from pass 2's first site to the summary", () => {
    const s = run(atSites(), next, next, { type: "measureAgain" }, back);
    expect(s.step).toBe("summary");
    expect(s.pass2).toBe(false);
  });

  it("redo runs only that site on pass 2, then returns to the summary", () => {
    const twice = run(
      atSites(),
      set("chest", "none", 100),
      next,
      set("upperArmFlexed", "left", 36),
      next,
      { type: "measureAgain" },
      set("chest", "none", 101),
      next,
      set("upperArmFlexed", "left", 37.5),
      next
    );
    const redo = run(twice, { type: "redo", site: "upperArmFlexed" });
    expect(redo.step).toEqual({ site: 1, pass: 2 });
    expect(redo.redo).toBe("upperArmFlexed");
    expect(redo.values["upperArmFlexed.left"]).toEqual({ cm: 36, cm2: null });
    const done = run(redo, set("upperArmFlexed", "left", 36.3), next);
    expect(done.step).toBe("summary");
    expect(done.redo).toBeUndefined();
    expect(done.values["upperArmFlexed.left"]).toEqual({ cm: 36, cm2: 36.3 });
    expect(done.values["chest.none"]).toEqual({ cm: 100, cm2: 101 });
  });

  it("redo on a site measured once replaces that reading", () => {
    const once = run(atSites(), next, set("upperArmFlexed", "left", 25), next);
    const redo = run(once, { type: "redo", site: "upperArmFlexed" });
    expect(redo.step).toEqual({ site: 1, pass: 1 });
    expect(redo.values["upperArmFlexed.left"]).toEqual({ cm: null, cm2: null });
    const done = run(redo, set("upperArmFlexed", "left", 37), next);
    expect(done.step).toBe("summary");
    expect(done.values["upperArmFlexed.left"]).toEqual({ cm: 37, cm2: null });
    // Left alone, the old reading comes back
    expect(run(redo, back).values["upperArmFlexed.left"]).toEqual({ cm: 25, cm2: null });
  });

  it("keeps the old second reading when a redo is skipped or left", () => {
    const twice = run(
      atSites(),
      set("upperArmFlexed", "left", 36),
      next,
      next,
      { type: "measureAgain" },
      next,
      set("upperArmFlexed", "left", 37.5),
      next
    );
    for (const leave of [{ type: "skipSite" }, back] as FlowAction[]) {
      const s = run(
        twice,
        { type: "redo", site: "upperArmFlexed" },
        set("upperArmFlexed", "left", 40),
        leave
      );
      expect(s.step).toBe("summary");
      expect(s.values["upperArmFlexed.left"]).toEqual({ cm: 36, cm2: 37.5 });
    }
  });
});

describe("draftValues", () => {
  it("leaves out sites unpicked after entering them", () => {
    const s = run(
      atSites(),
      { type: "setValue", site: "chest", side: "none", cm: 100 },
      back,
      back,
      back,
      back,
      { type: "toggle", site: "chest" }
    );
    expect(draftValues(s)).toEqual([]);
  });

  it("uses the second reading alone when the first was skipped", () => {
    const s = run(
      atSites(),
      { type: "skipSite" },
      next,
      { type: "measureAgain" },
      { type: "setValue", site: "chest", side: "none", cm: 101 },
      next,
      next
    );
    expect(draftValues(s)).toEqual([{ site: "chest", side: "none", cm: 101, cm2: null }]);
  });
});

const NOW = new Date("2026-12-16T08:00:00Z");

const entry = (at: string, cm: number, over: Partial<SiteEntry> = {}): SiteEntry => ({
  at,
  site: "upperArmFlexed",
  side: "left",
  cm,
  cm2: null,
  pumped: false,
  ...over,
});

describe("lastCalm", () => {
  it("is the latest non-pumped value", () => {
    const list = [
      entry("2026-11-16T08:00:00Z", 36),
      entry("2026-12-01T08:00:00Z", 37, { pumped: true }),
    ];
    expect(lastCalm(list, "upperArmFlexed", "left")).toEqual({
      cm: 36,
      at: "2026-11-16T08:00:00Z",
    });
  });
  it("is null with no calm entry", () => {
    expect(
      lastCalm([entry("2026-12-01T08:00:00Z", 37, { pumped: true })], "upperArmFlexed", "left")
    ).toBeNull();
  });
});

describe("summaryRows", () => {
  it("shows the mean, the change since the last calm value, and readings apart", () => {
    const rows = summaryRows(
      [
        { site: "upperArmFlexed", side: "left", cm: 36, cm2: 37.4 },
        { site: "chest", side: "none", cm: 100, cm2: null },
      ],
      [entry("2026-11-16T08:00:00Z", 36.2)],
      NOW,
      false
    );
    expect(rows).toEqual([
      {
        site: "chest",
        side: "none",
        label: "Chest",
        cm: 100,
        change: null,
        apart: null,
        jumpSince: null,
      },
      {
        site: "upperArmFlexed",
        side: "left",
        label: "Upper arm (flexed) L",
        cm: 36.7,
        change: 0.5,
        apart: 1.4,
        jumpSince: null,
      },
    ]);
  });

  const arm = (cm: number) => [
    { site: "upperArmFlexed" as const, side: "left" as const, cm, cm2: null },
  ];

  it("flags a change past the limit with the last value's time", () => {
    const [row] = summaryRows(arm(38), [entry("2026-11-16T08:00:00Z", 36)], NOW, false);
    expect(row.jumpSince).toBe("2026-11-16T08:00:00Z");
  });

  it("lets the same change through after half a year", () => {
    const [row] = summaryRows(arm(38), [entry("2026-06-16T08:00:00Z", 36)], NOW, false);
    expect(row.jumpSince).toBeNull();
  });

  it("never flags a pumped session", () => {
    const [row] = summaryRows(arm(38), [entry("2026-11-16T08:00:00Z", 36)], NOW, true);
    expect(row.jumpSince).toBeNull();
  });
});

describe("jumpLimit", () => {
  it("is 5% within 4 weeks", () => {
    expect(jumpLimit(36, "2026-11-20T08:00:00Z", NOW)).toBeCloseTo(1.8);
  });
  it("grows 1.5% a month after that", () => {
    // 6 months back: 182 days, 154 past 4 weeks, about 5.06 months
    expect(jumpLimit(100, "2026-06-16T08:00:00Z", NOW)).toBeCloseTo(12.6, 1);
  });
  it("stops at 15%", () => {
    expect(jumpLimit(100, "2025-06-16T08:00:00Z", NOW)).toBeCloseTo(15);
  });
  it("is never under 1 cm", () => {
    expect(jumpLimit(10, "2026-12-01T08:00:00Z", NOW)).toBe(1);
  });
});

describe("weightAndWaist", () => {
  it("shows both when both changed", () => {
    expect(weightAndWaist(-1.2, -2)).toBe("Weight −1.2 kg · Waist −2.0 cm");
  });
  it("is null when either is missing or unchanged", () => {
    expect(weightAndWaist(null, -2)).toBeNull();
    expect(weightAndWaist(-1.2, 0)).toBeNull();
  });
});

describe("trainedAgo", () => {
  it("counts hours inside a day", () => expect(trainedAgo(3.2)).toBe("3 h ago"));
  it("says under an hour", () => expect(trainedAgo(0.4)).toBe("under an hour ago"));
  it("counts whole days after", () => {
    expect(trainedAgo(30)).toBe("1 day ago");
    expect(trainedAgo(50)).toBe("2 days ago");
  });
});

describe("keyPhrase", () => {
  it("picks out where the tape goes", () => {
    expect(keyPhrase("Breathe out normally, and put the tape at the navel.")).toEqual([
      "Breathe out normally, and put the tape ",
      "at the navel",
      ".",
    ]);
  });
  it("finds a phrase in every site's instruction", () => {
    for (const s of SITES) expect(keyPhrase(s.instruction)[1]).not.toBe("");
  });
});

describe("biggestChange", () => {
  const entries = [
    entry("2026-11-16T08:00:00Z", 36),
    entry("2026-11-16T08:00:00Z", 86, { site: "waist", side: "none" }),
  ];
  const values = [
    { site: "upperArmFlexed" as const, side: "left" as const, cm: 36.4, cm2: null },
    { site: "waist" as const, side: "none" as const, cm: 84, cm2: null },
  ];

  it("picks the spot that moved most, either way, with its last time", () => {
    const rows = summaryRows(values, entries, NOW, false);
    expect(biggestChange(rows, entries, false)).toEqual({
      label: "Waist",
      change: -2,
      since: "2026-11-16T08:00:00Z",
    });
  });

  it("is null for a pumped session or with nothing to compare", () => {
    expect(biggestChange(summaryRows(values, entries, NOW, true), entries, true)).toBeNull();
    expect(biggestChange(summaryRows(values, [], NOW, false), [], false)).toBeNull();
  });
});

describe("nextCheck", () => {
  it("is 28 days on", () => {
    expect(nextCheck(NOW).toISOString()).toBe("2027-01-13T08:00:00.000Z");
  });
});

describe("a past day", () => {
  it("skips the pump check both ways and starts from that day's weigh-in", () => {
    let s = flowReducer(initialFlow(["waist"], 80), { type: "setDay", past: true, kg: 78.5 });
    expect(s).toMatchObject({ past: true, weighInKg: 78.5, dirty: false });
    s = flowReducer(s, { type: "next" });
    expect(s.step).toBe("weight");
    expect(flowReducer(s, { type: "back" }).step).toBe("pick");
  });
  it("only changes on the first step", () => {
    const s = { ...initialFlow(["waist"], 80), step: "weight" as const };
    expect(flowReducer(s, { type: "setDay", past: true, kg: null })).toBe(s);
  });
});
