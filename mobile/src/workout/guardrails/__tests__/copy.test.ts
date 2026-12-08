import { describe, expect, it } from "@jest/globals";
import {
  anywayLabel,
  fixLabel,
  headline,
  insteadLabel,
  keepLabel,
  noPastLine,
  pastLine,
  stateLabel,
  why,
} from "../copy";
import type { Watched } from "../index";
import type { GuardrailAction } from "../types";

const watched = (extra: Partial<Watched>): Watched => ({
  rule: "volume",
  key: "k",
  severity: "amber",
  subject: "",
  title: "",
  reason: "",
  level: 0,
  fix: null,
  state: "open",
  action: null,
  ...extra,
});

const volume = watched({
  rule: "volume",
  key: "volume:vertical_pull",
  subject: "Vertical pull",
  title: "Vertical pull up 45%",
  reason: "16 sets this week, average 11",
  level: 45,
  fix: { kind: "cap", pattern: "vertical_pull", maxSets: 12, weekEnd: "2025-12-15T00:00:00Z" },
});
const painRising = watched({
  rule: "pain",
  key: "pain:joint:elbow:left",
  severity: "red",
  subject: "Left elbow",
  title: "Left elbow pain rising",
  reason: "3 → 4 → 6 over your last 3 workouts",
  level: 6,
  fix: {
    kind: "skip",
    exerciseIds: ["dip"],
    spot: { kind: "joint", part: "elbow", side: "left" },
  },
});
const painHigh = watched({
  ...painRising,
  title: "Left elbow pain at 7",
  reason: "Scored 7 on 3 Dec",
  level: 7,
});
const rampUp = watched({
  rule: "rampUp",
  key: "rampUp:w1",
  subject: "Comeback",
  title: "Back after 12 days off",
  reason: "Ease in over 3 workouts",
  level: 12,
  fix: { kind: "easeIn", step: 0 },
});
const rampUpSick = watched({ ...rampUp, title: "Back after being sick", level: 3 });
const dropped = watched({
  rule: "droppedOut",
  key: "droppedOut:ex:dip",
  severity: "blue",
  subject: "Weighted dip",
  title: "Weighted dip dropped out",
  reason: "Last done 24 days ago, 6× in the 8 weeks before",
  level: 24,
  fix: { kind: "addBack", exerciseId: "dip" },
});
const deload = watched({
  rule: "deload",
  key: "deload",
  subject: "Deload",
  title: "Time for a lighter week",
  reason: "5 weeks in a row with no lighter week",
  level: 5,
  fix: { kind: "deload", until: "2025-12-17T12:00:00Z" },
});
const empty = watched({
  rule: "empty",
  key: "empty:w9",
  subject: "Readiness",
  title: "Running on empty",
  reason: "Readiness 2, 1, 2 over your last 3 workouts",
  level: 3,
  fix: { kind: "lighter" },
});
const names = new Map([["dip", "Weighted dip"]]);

describe("headline", () => {
  it("says each rule's numbers", () => {
    expect(headline(volume)).toBe("Up 45% this week");
    expect(headline(painRising)).toBe("Pain rising: 3 → 4 → 6");
    expect(headline(painHigh)).toBe("Pain at 7");
    expect(headline(rampUp)).toBe("12 days off");
    expect(headline(rampUpSick)).toBe("Sick since your last workout");
    expect(headline(dropped)).toBe("Last done 24 days ago");
    expect(headline(deload)).toBe("5 weeks without a lighter week");
    expect(headline(empty)).toBe("Readiness 2, 1, 2");
  });

  it("falls back to the run length when readiness and RPE are mixed", () => {
    const mixed = { ...empty, reason: "Low readiness or very hard RPE in your last 3 workouts" };
    expect(headline(mixed)).toBe("3 low workouts in a row");
  });
});

describe("why", () => {
  it("has a sentence per rule", () => {
    expect(why(volume)).toMatch(/^A jump over 30% in one week/);
    expect(why(painRising)).toMatch(/^Pain that climbs each session/);
    expect(why(rampUp)).toMatch(/^After time off/);
    expect(why(dropped)).toBe("Exercises that drop out of the plan rarely come back on their own.");
    expect(why(deload)).toMatch(/^A lighter week every 4–6 weeks/);
    expect(why(empty)).toMatch(/^Three hard or flat workouts/);
  });
});

describe("fixLabel", () => {
  it("names each fix", () => {
    expect(fixLabel(volume, names)).toBe("Cap next vertical pull day at 12 sets");
    expect(fixLabel(painRising, names)).toBe("Skip elbow exercises next workout 🛡");
    expect(fixLabel(rampUp, names)).toBe("Ease in next workout");
    expect(fixLabel(dropped, names)).toBe("Add Weighted dip to next workout");
    expect(fixLabel(deload, names)).toBe("Make this week a deload");
    expect(fixLabel(empty, names)).toBe("Make next workout lighter");
  });

  it("caps at 1 set when the week is already over the line", () => {
    const over = { ...volume, fix: { ...volume.fix!, maxSets: -2 } } as Watched;
    expect(fixLabel(over, names)).toBe("Cap next vertical pull day at 1 set");
  });

  it("adds back without a name when the exercise is unknown", () => {
    expect(fixLabel(dropped, new Map())).toBe("Add to next workout");
  });

  it("is null without a fix", () => {
    expect(fixLabel({ ...painRising, fix: null }, names)).toBeNull();
  });
});

describe("keepLabel and the sheet's buttons", () => {
  it("trains as planned for load rules, keeps for pain and dropped out", () => {
    expect([volume, rampUp, deload, empty].map(keepLabel)).toEqual(
      Array(4).fill("Train as planned")
    );
    expect([painRising, dropped].map(keepLabel)).toEqual(["Keep", "Keep"]);
  });

  it("offers the fix instead, or 100% anyway on a comeback", () => {
    expect(insteadLabel(rampUp)).toBe("Ease in instead");
    expect(insteadLabel(volume)).toBe("Cap sets instead");
    expect(insteadLabel(painRising)).toBe("Skip them instead");
    expect(insteadLabel(deload)).toBe("Deload instead");
    expect(insteadLabel(empty)).toBe("Go lighter instead");
    expect(anywayLabel(rampUp)).toBe("Train at 100% anyway");
    expect(anywayLabel(volume)).toBe("Keep anyway");
  });
});

describe("pastLine and noPastLine", () => {
  const wrong = (n: number) =>
    Array.from({ length: n }, () => ({
      date: "2025-01-01",
      before: "",
      outcome: "",
      tone: "red" as const,
    }));

  it("says how many went wrong", () => {
    expect(pastLine(rampUp, { count: 2, wrong: wrong(2) })).toBe(
      "You've come back at full volume after a break 2 times. Both went wrong:"
    );
    expect(pastLine(rampUp, { count: 3, wrong: wrong(3) })).toBe(
      "You've come back at full volume after a break 3 times. All went wrong:"
    );
    expect(pastLine(rampUp, { count: 1, wrong: wrong(1) })).toBe(
      "You've come back at full volume after a break 1 time. It went wrong:"
    );
    expect(pastLine(volume, { count: 4, wrong: wrong(1) })).toBe(
      "You've jumped this pattern's volume like this 4 times. 1 went wrong:"
    );
  });

  it("says there is nothing to compare with yet", () => {
    expect(noPastLine(rampUp)).toBe("You have no comebacks of your own yet to compare with.");
    expect(noPastLine(empty)).toBe(
      "You have no runs of low workouts of your own yet to compare with."
    );
  });
});

describe("stateLabel", () => {
  const action = (fix: GuardrailAction["fix"]): GuardrailAction => ({
    id: "a",
    key: "k",
    kind: "fix",
    fix,
    level: 0,
    createdAt: "",
    until: null,
    appliedWorkoutId: "w",
    undoneAt: null,
  });

  it("names a queued or running fix", () => {
    expect(stateLabel(volume)).toBeNull();
    expect(stateLabel({ ...volume, state: "queued" })).toBe("Queued");
    expect(
      stateLabel({ ...rampUp, state: "active", action: action({ kind: "easeIn", step: 1 }) })
    ).toBe("Easing in");
    expect(
      stateLabel({ ...deload, state: "active", action: action({ kind: "deload", until: "" }) })
    ).toBe("Deload");
    expect(stateLabel({ ...empty, state: "active", action: action({ kind: "lighter" }) })).toBe(
      "Lighter"
    );
  });
});
