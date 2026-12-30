import { describe, expect, it } from "@jest/globals";
import { set } from "../../../test/guardrailSets";
import {
  anywayLabel,
  cardWhy,
  EASE_INSTEAD,
  fixButton,
  fixChips,
  fixLabel,
  headline,
  illBreak,
  insteadLabel,
  keepLabel,
  LIGHTER_WEEK_EFFECT,
  noPastLine,
  numbers,
  painSource,
  pastLine,
  stateLabel,
  why,
} from "../copy";
import { emptyWarnings } from "../empty";
import type { Watched } from "../index";
import { painWarnings } from "../pain";
import { rampUpWarnings } from "../rampUp";
import type { GuardrailAction, GuardrailInput, PainRow, Warning } from "../types";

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
  // 16 sets this week, average 11: ceil(11 × 1.1) − 16
  fix: { kind: "cap", pattern: "vertical_pull", maxSets: -3, weekEnd: "2025-12-15T00:00:00Z" },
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
  subject: "Lighter week",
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
  reason: "Tired, Wrecked, Tired over your last 3 workouts",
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
    expect(headline(empty)).toBe("Tired, Wrecked, Tired");
  });

  it("falls back to the run length when readiness and RPE are mixed", () => {
    const mixed = { ...empty, reason: "Low readiness or very hard RPE in your last 3 workouts" };
    expect(headline(mixed)).toBe("3 low workouts in a row");
  });
});

describe("numbers", () => {
  it("leaves out what the headline already says", () => {
    expect(numbers(dropped)).toBe("Done 6× in the 8 weeks before");
  });

  it("keeps a reason the headline doesn't repeat", () => {
    expect(numbers(volume)).toBe(volume.reason);
  });
});

describe("headline over the rules' own warnings", () => {
  const NOW = new Date(2025, 11, 10, 12);
  const open = (w: Warning): Watched => ({ ...w, state: "open", action: null });
  const input = (extra: Partial<GuardrailInput>): GuardrailInput => ({
    sets: [],
    exercises: new Map(),
    outcomes: [],
    pain: [],
    now: NOW,
    ...extra,
  });
  const pain = (workoutId: string, date: string, score: number): PainRow => ({
    date,
    kind: "joint",
    part: "elbow",
    side: "left",
    score,
    reason: "pain",
    workoutId,
    exerciseId: "dip",
  });

  it("reads the pain, empty and ramp-up rules' wording", () => {
    const [p] = painWarnings(
      input({
        pain: [
          pain("w1", "2025-12-02", 3),
          pain("w2", "2025-12-05", 4),
          pain("w3", "2025-12-08", 6),
        ],
      })
    );
    expect(headline(open(p))).toBe("Pain rising: 3 → 4 → 6");

    const [e] = emptyWarnings(
      input({
        sets: [
          set("w1", "pull", 2025, 12, 4, { readiness: 2 }),
          set("w2", "pull", 2025, 12, 6, { readiness: 1 }),
          set("w3", "pull", 2025, 12, 8, { readiness: 2 }),
        ],
      })
    );
    expect(headline(open(e))).toBe("Tired, Wrecked, Tired");

    const [r] = rampUpWarnings(input({ sets: [set("w1", "pull", 2025, 11, 28)] }));
    expect(headline(open(r))).toBe("12 days off");
    expect(illBreak(r)).toBeNull();

    const [sick] = rampUpWarnings(
      input({
        sets: [set("w1", "pull", 2025, 12, 7)],
        outcomes: [{ status: "sick", startedAt: new Date(2025, 11, 8, 12).toISOString() }],
      })
    );
    expect(headline(open(sick))).toBe("Sick since your last workout");
    expect(illBreak(sick)).toBe("sick");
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

  it("explains a sore spot and an old one without calling them high", () => {
    const sore = { ...painHigh, severity: "amber" as const };
    expect(why(sore)).toMatch(/^A spot that is still sore/);
    expect(why({ ...sore, startOnly: true })).toMatch(/^A spot that hurt in the last few months/);
  });

  it("explains one high pain score without calling it a climb", () => {
    expect(why(painHigh)).toMatch(/^A score of 6 or more means the spot hurts/);
  });
});

describe("fixLabel", () => {
  it("says what a lighter week does on the start card", () => {
    expect(fixButton(deload, names)).toEqual({
      label: "Make this a lighter week",
      effect: LIGHTER_WEEK_EFFECT,
    });
    expect(LIGHTER_WEEK_EFFECT).toBe("About half the sets for 7 days, same exercises");
  });

  it("names each fix", () => {
    expect(fixLabel(volume, names)).toBe("Cut next vertical pull day to 1 set per exercise");
    expect(fixLabel(painRising, names)).toBe("Skip elbow exercises next workout");
    expect(fixLabel(rampUp, names)).toBe("Ease in next workout");
    expect(fixLabel(dropped, names)).toBe("Add Weighted dip to next workout");
    expect(fixLabel(deload, names)).toBe("Make this a lighter week");
    expect(fixLabel(empty, names)).toBe("Make next workout lighter");
  });

  it("caps at the sets left when the week still has room", () => {
    const cap = (maxSets: number) => ({ ...volume, fix: { ...volume.fix!, maxSets } }) as Watched;
    expect(fixLabel(cap(3), names)).toBe("Cap next vertical pull day at 3 sets");
    expect(fixLabel(cap(1), names)).toBe("Cap next vertical pull day at 1 set");
    expect(fixLabel(cap(0), names)).toBe("Cut next vertical pull day to 1 set per exercise");
  });

  it("says this workout on a workout-start card", () => {
    expect(fixLabel(volume, names, true)).toBe("Cut this vertical pull day to 1 set per exercise");
    expect(fixLabel(painRising, names, true)).toBe("Skip elbow exercises this workout");
    expect(fixLabel(rampUp, names, true)).toBe("Ease in this workout");
    expect(fixLabel(dropped, names, true)).toBe("Add Weighted dip to this workout");
    expect(fixLabel(deload, names, true)).toBe("Make this a lighter week");
    expect(fixLabel(empty, names, true)).toBe("Make this workout lighter");
  });

  it("names the planned day the fix lands on", () => {
    expect(fixLabel(volume, names, false, "Tuesday")).toBe(
      "Cut vertical pull on Tuesday to 1 set per exercise"
    );
    expect(fixLabel(painRising, names, false, "Tuesday")).toBe("Skip elbow exercises on Tuesday");
    expect(fixLabel(painRising, names, false, "today")).toBe("Skip elbow exercises today");
    expect(fixLabel(rampUp, names, false, "tomorrow")).toBe("Ease in tomorrow");
    expect(fixLabel(dropped, names, false, "22 Dec")).toBe("Add Weighted dip on 22 Dec");
    expect(fixLabel(deload, names, false, "Tuesday")).toBe("Make this a lighter week");
    expect(fixLabel(empty, names, false, "Tuesday")).toBe("Go lighter on Tuesday");
  });

  it("keeps this workout on a start card even with a day", () => {
    expect(fixLabel(painRising, names, true, "Tuesday")).toBe("Skip elbow exercises this workout");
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
    // A pain card's chips pick what to fix: Keep leaves all of them
    expect([painRising, dropped].map(keepLabel)).toEqual(["Keep all", "Keep"]);
  });

  it("offers the fix instead, or 100% anyway on a comeback", () => {
    expect(insteadLabel(rampUp)).toBe("Ease in instead");
    expect(insteadLabel(volume)).toBe("Cap sets instead");
    expect(insteadLabel(painRising)).toBe("Skip them instead");
    expect(insteadLabel(deload)).toBe("Lighter week instead");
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
    ).toBe("Lighter week");
    expect(stateLabel({ ...empty, state: "active", action: action({ kind: "lighter" }) })).toBe(
      "Lighter"
    );
  });
});

describe("massage copy", () => {
  const traps = { kind: "muscle" as const, part: "traps", side: null };
  const massage = watched({
    rule: "massage",
    key: "massage:m1",
    title: "Deep-tissue massage yesterday · traps, upper back",
    reason: "Deep tissue · intensity 4",
    level: 4,
    spot: traps,
    regions: ["traps", "upper_back"],
    fix: { kind: "skip", exerciseIds: ["shrug", "row"], spot: traps },
    startOnly: true,
  });
  const names = new Map([
    ["shrug", "Shrug"],
    ["row", "Barbell row"],
    ["face", "Face pull"],
  ]);

  it("names the exercises that load the massaged areas on its card", () => {
    expect(cardWhy(massage, names)).toBe(
      "Shrug and Barbell row load these areas. Give them a day."
    );
    const one = { ...massage, fix: { ...massage.fix!, exerciseIds: ["row"] } } as Watched;
    expect(cardWhy(one, names)).toBe("Barbell row loads these areas. Give them a day.");
    const three = {
      ...massage,
      fix: { ...massage.fix!, exerciseIds: ["shrug", "row", "face"] },
    } as Watched;
    expect(cardWhy(three, names)).toBe(
      "Shrug, Barbell row and Face pull load these areas. Give them a day."
    );
  });

  it("keeps the first sentence of why for other rules' cards", () => {
    expect(cardWhy(volume, names)).toBe(
      "A jump over 30% in one week gives tendons little time to adapt."
    );
  });

  it("skips them, keeps, and fills the override sheet", () => {
    expect(fixLabel(massage, names, true)).toBe("Skip them this workout");
    expect(keepLabel(massage)).toBe("Keep");
    expect(insteadLabel(massage)).toBe("Skip them instead");
    expect(anywayLabel(massage)).toBe("Keep anyway");
    expect(headline(massage)).toBe("Deep-tissue massage yesterday · traps, upper back");
    expect(why(massage)).toMatch(/massage/i);
    expect(noPastLine(massage)).toBe(
      "You have no workouts right after a hard massage of your own yet to compare with."
    );
  });
});

describe("easing a spot back in", () => {
  const traps = { kind: "muscle" as const, part: "traps", side: "right" as const };
  const ease = watched({
    rule: "pain",
    key: "pain:traps",
    severity: "red",
    subject: "Right traps",
    title: "Right traps pain at 6",
    reason: "Scored 6 on 3 Dec",
    level: 6,
    spot: traps,
    painFix: "easeSpot",
    fix: { kind: "easeSpot", exerciseIds: ["dip", "shrug", "row"], spot: traps, step: 1 },
    here: ["dip", "shrug"],
    source: { exerciseIds: ["shrug", "dip"], log: null },
  });
  const names = new Map([
    ["dip", "Dip"],
    ["bench_dip", "Bench dip"],
    ["shrug", "Shoulder shrug"],
  ]);

  it("names the fix and the sheet's button", () => {
    expect(fixLabel(ease, names, true)).toBe("Ease traps exercises back in this workout");
    expect(fixLabel(ease, names)).toBe("Ease traps exercises back in next workout");
    expect(insteadLabel(ease)).toBe("Ease back in instead");
    expect(EASE_INSTEAD).toBe("Ease them back in instead");
  });

  it("explains easing back in, not skipping, for a high score", () => {
    expect(why(ease)).toMatch(/^A score of 6 or more/);
    expect(why(ease)).not.toMatch(/Skipping/);
    expect(cardWhy(ease, names)).toBe(
      "A score of 6 or more means the spot hurts more than training should."
    );
  });

  it("names every exercise the fix touches here, with what it becomes", () => {
    const text = (w: Watched, easier: Map<string, string>) =>
      fixChips(w, names, easier).map(c => c.text);
    expect(text(ease, new Map([["dip", "bench_dip"]]))).toEqual([
      "Dip → Bench dip",
      "Shoulder shrug · 60%",
    ]);
    // Unticked, a chip shows only the name
    expect(fixChips(ease, names, new Map()).map(c => [c.id, c.name])).toEqual([
      ["dip", "Dip"],
      ["shrug", "Shoulder shrug"],
    ]);
    const skip = { ...ease, fix: { kind: "skip", exerciseIds: ["dip"], spot: traps } } as Watched;
    expect(text(skip, new Map())).toEqual(["Dip", "Shoulder shrug"]);
    expect(fixChips({ ...ease, here: undefined }, names, new Map())).toEqual([]);
  });

  it("says where the score came from", () => {
    expect(painSource(ease, names)).toBe("on Shoulder shrug, Dip");
    const log = {
      ...ease,
      source: { exerciseIds: [], log: { cause: "slept", since: "2025-12-12" } },
    };
    expect(painSource(log, names)).toBe("Slept wrong · still there since 12 Dec");
    const noCause = {
      ...ease,
      source: { exerciseIds: [], log: { cause: null, since: "2025-12-12" } },
    };
    expect(painSource(noCause, names)).toBe("Still there since 12 Dec");
    expect(painSource({ ...ease, source: { exerciseIds: ["gone"], log: null } }, names)).toBeNull();
    expect(painSource({ ...ease, source: undefined }, names)).toBeNull();
  });

  it("names the running climb on the Watch out row", () => {
    const action: GuardrailAction = {
      id: "a",
      key: "pain:traps",
      kind: "fix",
      fix: ease.fix,
      level: 6,
      createdAt: "",
      until: null,
      appliedWorkoutId: "w",
      undoneAt: null,
    };
    expect(stateLabel({ ...ease, state: "active", action })).toBe("Easing back in");
  });
});
