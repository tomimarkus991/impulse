import { describe, expect, it } from "@jest/globals";
import { painWarnings } from "../pain";
import { pastTimes } from "../pastTimes";
import { set } from "../../../test/guardrailSets";
import type { Outcome } from "../../progress/chart";
import type { ProgressExercise, ProgressSet } from "../../progress/types";
import type { GuardrailInput, PainRow } from "../types";

const exercises = new Map<string, ProgressExercise>([
  [
    "pull",
    {
      id: "pull",
      name: "Chin-up",
      pattern: "vertical_pull",
      kind: "reps",
      perSide: false,
      loadStyle: "bodyweight",
    },
  ],
]);
const inp = (sets: ProgressSet[], now: Date, extra: Partial<GuardrailInput> = {}) => ({
  sets,
  exercises,
  outcomes: [],
  pain: [],
  now,
  ...extra,
});
const ill = (y: number, m: number, d: number, status: "sick" | "injured"): Outcome => ({
  startedAt: new Date(y, m - 1, d, 12).toISOString(),
  status,
  note: null,
  finishedAt: null,
});
/** k working sets of "pull" in workout `id` */
const work = (id: string, m: number, d: number, k = 10, extra: Partial<ProgressSet> = {}) =>
  Array.from({ length: k }, () => set(id, "pull", 2025, m, d, extra));
const painRow = (date: string, score: number, workoutId: string): PainRow => ({
  date,
  kind: "joint",
  part: "elbow",
  side: "left",
  score,
  reason: null,
  workoutId,
  exerciseId: "pull",
});

describe("pastTimes", () => {
  it("rampUp: lists the full comebacks that went wrong", () => {
    const sets = [
      ...work("a", 11, 1),
      ...work("b", 11, 3),
      ...work("c", 11, 5),
      ...work("d", 11, 15), // 10 days off, full; pain 6 five days later
      ...work("e", 11, 17),
      ...work("f", 12, 5), // 18 days off, full, nothing after
    ];
    const pain = [painRow("2025-11-20", 6, "x")];
    expect(pastTimes("rampUp", "rampUp:f", inp(sets, new Date(2025, 11, 20), { pain }))).toEqual({
      count: 2,
      wrong: [
        {
          date: "2025-11-15",
          before: "10 days off, back at 100%",
          outcome: "Pain 6 in left elbow 5 days later",
          tone: "red",
        },
      ],
    });
  });

  it("rampUp: a sick comeback that got sick again", () => {
    const sets = [...work("a", 11, 1), ...work("b", 11, 4)];
    const outcomes = [ill(2025, 11, 2, "sick"), ill(2025, 11, 10, "sick")];
    expect(
      pastTimes("rampUp", "rampUp:b", inp(sets, new Date(2025, 11, 20), { outcomes })).wrong
    ).toEqual([
      {
        date: "2025-11-04",
        before: "Sick, back at 100%",
        outcome: "Sick again 6 days later 🤒",
        tone: "amber",
      },
    ]);
  });

  it("volume: lists the past jump weeks of this pattern that went wrong", () => {
    const sets = [
      ...work("o6", 10, 6),
      ...work("o13", 10, 13),
      ...work("o20", 10, 20),
      ...work("o27", 10, 27),
      ...work("n3", 11, 3, 14), // fires, nothing after
      ...work("n10", 11, 10),
      ...work("n17", 11, 17),
      ...work("n24", 11, 24),
      ...work("d1", 12, 1, 15), // fires (avg 11), injured 3 days after Sunday 7 Dec
    ];
    const outcomes = [ill(2025, 12, 10, "injured")];
    expect(
      pastTimes("volume", "volume:vertical_pull", inp(sets, new Date(2025, 11, 24), { outcomes }))
    ).toEqual({
      count: 2,
      wrong: [
        {
          date: "2025-12-07",
          before: "Vertical pull up 36%",
          outcome: "Injured 3 days later 🤕",
          tone: "red",
        },
      ],
    });
  });

  it("volume: ignores another pattern's key", () => {
    const sets = [...work("o6", 10, 6), ...work("n3", 11, 3, 40)];
    expect(pastTimes("volume", "volume:squat", inp(sets, new Date(2025, 11, 20))).count).toBe(0);
  });

  it("pain: lists times the spot fired and its exercises were trained anyway", () => {
    const sets = [
      ...work("w1", 11, 1),
      ...work("w2", 11, 3),
      ...work("w3", 11, 5),
      ...work("t1", 11, 7), // trained after 2 → 3 → 4; 6 three days later
      ...work("w4", 11, 10),
      ...work("t2", 11, 12), // trained after a 6; nothing higher after
    ];
    const pain = [
      painRow("2025-11-01", 2, "w1"),
      painRow("2025-11-03", 3, "w2"),
      painRow("2025-11-05", 4, "w3"),
      painRow("2025-11-10", 6, "w4"),
    ];
    expect(
      pastTimes("pain", "pain:joint:elbow:left", inp(sets, new Date(2025, 11, 20), { pain }))
    ).toEqual({
      count: 2,
      wrong: [
        {
          date: "2025-11-07",
          before: "Left elbow at 4, trained Chin-up",
          outcome: "Left elbow at 6 3 days later",
          tone: "red",
        },
      ],
    });
  });

  it("pain: an ongoing log doesn't carry into the replay of a later session", () => {
    const sets = [...work("w1", 11, 20), ...work("t1", 11, 22)]; // trained 2 days after a 2
    const pain = [
      { ...painRow("2025-11-10", 6, "x"), workoutId: null, ongoing: true, cause: "lifting" },
      painRow("2025-11-20", 2, "w1"),
    ];
    const now = new Date(2025, 11, 20);
    expect(painWarnings(inp(sets, new Date(2025, 10, 20), { pain })).map(w => w.key)).toEqual([
      "pain:joint:elbow:left",
    ]);
    expect(pastTimes("pain", "pain:joint:elbow:left", inp(sets, now, { pain }))).toEqual({
      count: 0,
      wrong: [],
    });
  });

  it("deload: lists runs of 5+ weeks without a lighter week that went wrong", () => {
    // n weeks of 10 sets from day d of month m (days past the month's end roll over)
    const weeks = (id: string, m: number, d: number, n: number) =>
      Array.from({ length: n }, (_, i) => work(`${id}${i}`, m, d + i * 7)).flat();
    const sets = [
      ...weeks("a", 9, 1, 6), // 1 Sep – 12 Oct: 6 full weeks, sick 4 days after Sunday 12 Oct
      ...work("light", 10, 13, 5), // the lighter week of 13 Oct
      ...weeks("b", 10, 20, 5), // 20 Oct – 23 Nov: 5 full weeks, then an empty week
    ];
    const outcomes = [ill(2025, 10, 16, "sick")];
    expect(pastTimes("deload", "deload", inp(sets, new Date(2025, 11, 10), { outcomes }))).toEqual({
      count: 2,
      wrong: [
        {
          date: "2025-10-12",
          before: "6 weeks without a lighter week",
          outcome: "Sick 4 days later 🤒",
          tone: "amber",
        },
      ],
    });
  });

  it("empty: lists runs of 3 low workouts trained at full volume next", () => {
    const low = { readiness: 2 };
    const ok = { readiness: 4 };
    const sets = [
      ...work("a", 11, 1, 10, low),
      ...work("b", 11, 2, 10, low),
      ...work("c", 11, 3, 10, low),
      ...work("d", 11, 4, 10, ok), // full; sick 3 days later
      ...work("e", 11, 20, 10, low),
      ...work("f", 11, 21, 10, low),
      ...work("g", 11, 22, 10, low),
      ...work("h", 11, 23, 9, ok), // 90%: full; nothing after
    ];
    const outcomes = [ill(2025, 11, 7, "sick")];
    expect(pastTimes("empty", "empty:h", inp(sets, new Date(2025, 11, 10), { outcomes }))).toEqual({
      count: 2,
      wrong: [
        {
          date: "2025-11-04",
          before: "3 low workouts, then full volume",
          outcome: "Sick 3 days later 🤒",
          tone: "amber",
        },
      ],
    });
  });

  it("empty: a lighter next workout isn't a past time", () => {
    const low = { readiness: 2 };
    const sets = [
      ...work("a", 11, 1, 10, low),
      ...work("b", 11, 2, 10, low),
      ...work("c", 11, 3, 10, low),
      ...work("d", 11, 4, 8, { readiness: 4 }),
    ];
    expect(pastTimes("empty", "empty:d", inp(sets, new Date(2025, 11, 10))).count).toBe(0);
  });

  it("droppedOut: has no past times", () => {
    expect(
      pastTimes("droppedOut", "droppedOut:ex:pull", inp(work("a", 11, 1), new Date()))
    ).toEqual({ count: 0, wrong: [] });
  });
  it("doesn't count a past time before its went-wrong window has passed", () => {
    const low = { readiness: 2 };
    const sets = [
      ...work("a", 11, 1, 10, low),
      ...work("b", 11, 2, 10, low),
      ...work("c", 11, 3, 10, low),
      ...work("d", 11, 4, 10, { readiness: 4 }),
    ];
    // 7 days after 4 Nov noon: open on 11 Nov at 11:00, closed at noon
    expect(pastTimes("empty", "empty:d", inp(sets, new Date(2025, 10, 11, 11))).count).toBe(0);
    expect(pastTimes("empty", "empty:d", inp(sets, new Date(2025, 10, 11, 12))).count).toBe(1);
    // A full comeback on 15 Nov counts from 29 Nov
    const back = [...work("x", 11, 1), ...work("y", 11, 15)];
    expect(pastTimes("rampUp", "rampUp:y", inp(back, new Date(2025, 10, 28))).count).toBe(0);
    expect(pastTimes("rampUp", "rampUp:y", inp(back, new Date(2025, 10, 29, 12))).count).toBe(1);
  });
});
