import { describe, expect, it } from "@jest/globals";
import { droppedOutWarnings } from "../droppedOut";
import { set } from "../../../test/guardrailSets";
import type { ProgressExercise } from "../../progress/types";
import type { GuardrailInput } from "../types";

const ex = (id: string, name: string, pattern: string, archived = false): ProgressExercise => ({
  id,
  name,
  pattern,
  kind: "reps",
  perSide: false,
  loadStyle: "bodyweight",
  archived,
});
const exercises = new Map([
  ["pull", ex("pull", "Pull-up", "vertical_pull")],
  ["chin", ex("chin", "Chin-up", "vertical_pull")],
  ["dip", ex("dip", "Dip", "vertical_push")],
  ["hspu", ex("hspu", "Wall HSPU", "vertical_push")],
  ["row", ex("row", "Row", "horizontal_pull")],
  ["ringRow", ex("ringRow", "Ring row", "horizontal_pull")],
  ["stretch", ex("stretch", "Stretch", "mobility")],
  ["yoga", ex("yoga", "Yoga flow", "mobility")],
  ["run", ex("run", "Run", "cardio")],
]);
const inp = (sets: GuardrailInput["sets"], now: Date, ex = exercises): GuardrailInput => ({
  sets,
  exercises: ex,
  outcomes: [],
  pain: [],
  now,
});
/** One session (its own workout) of `k` sets on a day in November */
const nov = (exerciseId: string, d: number, k = 1) =>
  Array.from({ length: k }, () => set(`${exerciseId}-n${d}`, exerciseId, 2025, 11, d));
const recent = (exerciseId: string) => [set(`${exerciseId}-recent`, exerciseId, 2025, 12, 10)];

// Pull-up 4 sessions, the last on Mon 24 Nov at noon; 21 days later is 15 Dec
const pullUps = [...nov("pull", 3), ...nov("pull", 10), ...nov("pull", 17), ...nov("pull", 24)];
const DAY21 = new Date(2025, 11, 15, 18);
const DAY20 = new Date(2025, 11, 14, 18);

describe("droppedOutWarnings", () => {
  it("is quiet for an exercise moved to the warm-up and still done there", () => {
    const warmupLast = new Map([["pull", new Date(2025, 11, 10, 12).getTime()]]);
    // Row is the training workout; without Pull-up's warm-up the pattern would drop out too
    const input = { ...inp([...pullUps, ...recent("row")], DAY21), warmupLast };
    expect(droppedOutWarnings(input)).toEqual([]);
  });

  it("still fires when the warm-up sets are older than 21 days", () => {
    const warmupLast = new Map([["pull", new Date(2025, 10, 20, 12).getTime()]]);
    const input = { ...inp([...pullUps, ...recent("chin")], DAY21), warmupLast };
    expect(droppedOutWarnings(input).map(w => w.key)).toEqual(["droppedOut:ex:pull"]);
  });

  it("offers no add-back for an exercise still in a template", () => {
    const input = {
      ...inp([...pullUps, ...recent("chin")], DAY21),
      inTemplates: new Set(["pull"]),
    };
    expect(droppedOutWarnings(input).map(w => [w.key, w.fix])).toEqual([
      ["droppedOut:ex:pull", null],
    ]);
  });

  it("fires for an exercise gone 21 days after 4 sessions in the 8 weeks before", () => {
    // Chin-up keeps the pattern alive and is the training workout in the last 21 days
    expect(droppedOutWarnings(inp([...pullUps, ...recent("chin")], DAY21))).toEqual([
      {
        rule: "droppedOut",
        key: "droppedOut:ex:pull",
        severity: "blue",
        subject: "Pull-up",
        title: "Pull-up dropped out",
        reason: "Last done 21 days ago, 4× in the 8 weeks before",
        level: 21,
        fix: { kind: "addBack", exerciseId: "pull" },
      },
    ]);
  });

  it("is quiet at 20 days", () => {
    expect(droppedOutWarnings(inp([...pullUps, ...recent("chin")], DAY20))).toEqual([]);
  });

  it("needs 4 sessions in the 8 weeks before", () => {
    expect(droppedOutWarnings(inp([...pullUps.slice(1), ...recent("chin")], DAY21))).toEqual([]);
  });

  it("doesn't count log results as sessions", () => {
    const sets = [
      ...pullUps.slice(1),
      set("log", "pull", 2025, 11, 5, { source: "log" }),
      ...recent("chin"),
    ];
    expect(droppedOutWarnings(inp(sets, DAY21))).toEqual([]);
  });

  it("cuts by calendar day: day 21 fires in the morning, day 20 is quiet late at night", () => {
    const sets = [...pullUps, ...recent("chin")];
    expect(droppedOutWarnings(inp(sets, new Date(2025, 11, 15, 9)))).toMatchObject([
      { key: "droppedOut:ex:pull", level: 21 },
    ]);
    expect(droppedOutWarnings(inp(sets, new Date(2025, 11, 14, 23, 30)))).toEqual([]);
  });

  it("counts sessions back to day 76 and not day 77", () => {
    const three = pullUps.slice(1);
    const day = (d: number) => set(`pull-s${d}`, "pull", 2025, 9, d);
    // 15 Dec less 76 days is 30 Sep, less 77 days is 29 Sep
    expect(droppedOutWarnings(inp([day(29), ...three, ...recent("chin")], DAY21))).toEqual([]);
    expect(droppedOutWarnings(inp([day(30), ...three, ...recent("chin")], DAY21))).toHaveLength(1);
  });

  describe("a dropped pattern", () => {
    const run = (sets: GuardrailInput["sets"], ex = exercises) =>
      droppedOutWarnings(inp([...sets, ...recent("dip")], DAY21, ex));
    const chin = (days: number[], k = 1) => days.flatMap(d => nov("chin", d, k));

    it("shows instead of its exercises and adds back the one with the most sessions", () => {
      // Chin-up has more sets (15) but fewer sessions (3) than Pull-up (4)
      const ws = run([...pullUps, ...chin([4, 11, 18], 5)]);
      expect(ws).toHaveLength(1);
      expect(ws[0]).toMatchObject({
        key: "droppedOut:pattern:vertical_pull",
        subject: "Vertical pull",
        title: "Vertical pull dropped out",
        reason: "Last done 21 days ago, 7× in the 8 weeks before",
        level: 21,
        fix: { kind: "addBack", exerciseId: "pull" },
      });
    });

    it("breaks a tie in sessions by sets", () => {
      expect(run([...pullUps, ...chin([4, 11, 18, 22], 3)])[0].fix).toEqual({
        kind: "addBack",
        exerciseId: "chin",
      });
    });

    it("breaks a tie in sessions and sets by the most recent", () => {
      const pull = [3, 10, 17, 22].flatMap(d => nov("pull", d));
      expect(run([...pull, ...chin([2, 9, 16, 24])])[0].fix).toEqual({
        kind: "addBack",
        exerciseId: "chin",
      });
    });

    it("skips archived exercises when adding back", () => {
      const ex2 = new Map(exercises).set("pull", ex("pull", "Pull-up", "vertical_pull", true));
      expect(run([...pullUps, ...chin([4, 11, 18], 5)], ex2)[0].fix).toEqual({
        kind: "addBack",
        exerciseId: "chin",
      });
    });

    it("keeps the warning without a fix when all its exercises are archived", () => {
      const ex2 = new Map(exercises)
        .set("pull", ex("pull", "Pull-up", "vertical_pull", true))
        .set("chin", ex("chin", "Chin-up", "vertical_pull", true));
      expect(run([...pullUps, ...chin([4, 11, 18], 5)], ex2)).toMatchObject([
        { key: "droppedOut:pattern:vertical_pull", fix: null },
      ]);
    });
  });

  it("never warns for mobility or cardio, as a pattern or an exercise", () => {
    const four = (id: string) => [3, 10, 17, 24].flatMap(d => nov(id, d));
    // Yoga keeps mobility alive, so Stretch would show as an exercise
    const sets = [...four("stretch"), ...four("run"), ...recent("chin"), ...recent("yoga")];
    expect(droppedOutWarnings(inp(sets, DAY21))).toEqual([]);
    expect(droppedOutWarnings(inp([...four("stretch"), ...recent("chin")], DAY21))).toEqual([]);
  });

  describe("a program switch", () => {
    // Day 21 of each: Pull-up Mon 15 Dec, Wall HSPU Wed 17 Dec, Row Fri 19 Dec, all one week
    const hspu = [5, 12, 19, 26].flatMap(d => nov("hspu", d));
    const row = [7, 14, 21, 28].flatMap(d => nov("row", d));
    // Day 21 Mon 22 Dec, the week after
    const rowLater = [
      ...[10, 17, 24].flatMap(d => nov("row", d)),
      set("row-d1", "row", 2025, 12, 1),
    ];
    const alive = [...recent("chin"), ...recent("dip"), ...recent("ringRow")];
    const at = (d: number) => new Date(2025, 11, d, 18);
    const keys = (sets: GuardrailInput["sets"], d: number) =>
      droppedOutWarnings(inp([...sets, ...alive], at(d))).map(w => w.key);

    it("hides 3 exercises whose day 21 falls in one week, from the first one's day 21", () => {
      const sets = [...pullUps, ...hspu, ...row];
      for (const d of [15, 17, 19, 21]) expect(keys(sets, d)).toEqual([]);
    });

    it("keeps them hidden when one of them is done again", () => {
      const again = set("row-again", "row", 2025, 12, 20);
      expect(keys([...pullUps, ...hspu, ...row, again], 21)).toEqual([]);
    });

    it("shows 2 in one week", () => {
      expect(keys([...pullUps, ...hspu], 15)).toEqual(["droppedOut:ex:pull"]);
      expect(keys([...pullUps, ...hspu], 17)).toEqual(["droppedOut:ex:pull", "droppedOut:ex:hspu"]);
    });

    it("shows 3 spread over two weeks", () => {
      expect(keys([...pullUps, ...hspu, ...rowLater], 22)).toEqual([
        "droppedOut:ex:pull",
        "droppedOut:ex:hspu",
        "droppedOut:ex:row",
      ]);
    });

    it("hides a dropped pattern too, whose exercises count toward the 3", () => {
      // No Chin-up: vertical pull drops with Pull-up, in the switch's week
      const sets = [...pullUps, ...hspu, ...row, ...recent("dip"), ...recent("ringRow")];
      expect(droppedOutWarnings(inp(sets, at(19))).map(w => w.key)).toEqual([]);
    });

    it("shows a dropped pattern outside a switch week", () => {
      const sets = [...pullUps, ...recent("dip"), ...recent("ringRow")];
      expect(droppedOutWarnings(inp(sets, at(15))).map(w => w.key)).toEqual([
        "droppedOut:pattern:vertical_pull",
      ]);
    });

    it("leaves mobility and cardio out of the count", () => {
      const four = (id: string) => [6, 13, 20, 27].flatMap(d => nov(id, d));
      const sets = [...pullUps, ...hspu, ...four("stretch"), ...four("run"), ...recent("yoga")];
      expect(keys(sets, 17)).toEqual(["droppedOut:ex:pull", "droppedOut:ex:hspu"]);
    });
  });

  describe("after a break", () => {
    // Pull-up last on 24 Nov, then nothing at all until Chin-up on Sat 20 Dec: 26 days off
    const back = [set("chin-back", "chin", 2025, 12, 20), set("chin-jan", "chin", 2026, 1, 5)];

    it("counts the 21 days from the return, not from the last set", () => {
      expect(droppedOutWarnings(inp([...pullUps, ...back], new Date(2025, 11, 22, 18)))).toEqual(
        []
      );
      expect(
        droppedOutWarnings(inp([...pullUps, ...back], new Date(2026, 0, 9, 18))).map(w => w.key)
      ).toEqual([]);
      expect(
        droppedOutWarnings(inp([...pullUps, ...back], new Date(2026, 0, 10, 18))).map(w => [
          w.key,
          w.reason,
        ])
      ).toEqual([["droppedOut:ex:pull", "Last done 47 days ago, 4× in the 8 weeks before"]]);
    });

    it("counts from the last set when training went on before day 21", () => {
      const soon = [set("chin-soon", "chin", 2025, 11, 30), ...recent("chin")];
      expect(droppedOutWarnings(inp([...pullUps, ...soon], DAY21)).map(w => w.key)).toEqual([
        "droppedOut:ex:pull",
      ]);
    });
  });

  it("is quiet without a training workout in the last 21 days (a break, not a drop)", () => {
    expect(droppedOutWarnings(inp(pullUps, DAY21))).toEqual([]);
  });

  it("leaves archived exercises out", () => {
    const archived = new Map(exercises).set("pull", ex("pull", "Pull-up", "vertical_pull", true));
    expect(droppedOutWarnings(inp([...pullUps, ...recent("chin")], DAY21, archived))).toEqual([]);
  });
});
