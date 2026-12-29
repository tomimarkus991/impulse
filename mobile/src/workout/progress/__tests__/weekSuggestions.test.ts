import { describe, expect, it } from "@jest/globals";
import type { ProgressExercise, ProgressSet } from "../types";
import type { PatternRow } from "../weeklyVolume";
import {
  actionText,
  addText,
  routineText,
  swapText,
  weekSuggestions,
  weeksCaption,
  whyParts,
  type Suggestion,
  type SuggestionRoutine,
} from "../weekSuggestions";

const ex = (
  id: string,
  pattern: string,
  extra: Partial<ProgressExercise> = {}
): ProgressExercise => ({
  id,
  name: id,
  pattern,
  kind: "reps",
  perSide: false,
  loadStyle: "bodyweight",
  ...extra,
});
const set = (exerciseId: string, startedAt: string, source = "app"): ProgressSet =>
  ({
    setId: `${exerciseId}${startedAt}`,
    workoutId: "w",
    exerciseId,
    startedAt,
    source,
    segments: [],
  }) as ProgressSet;
const row = (pattern: string, thisWeek: number, avg = 0, weeks = [0, 0, 0, 0]): PatternRow => ({
  pattern,
  thisWeek,
  avg,
  weeks,
});
const routine = (
  id: number,
  title: string,
  rows: SuggestionRoutine["rows"] = [],
  trainedAt: string | null = null
): SuggestionRoutine => ({ id, title, color: "#fff", trainedAt, rows });
const r = (exerciseId: string, sets: number, section = "main", groupId: string | null = null) => ({
  exerciseId,
  section,
  sets,
  groupId,
});

const exercises = new Map(
  [
    ex("ringrow", "horizontal_pull"),
    ex("oldrow", "horizontal_pull"),
    ex("pullup", "vertical_pull"),
    ex("pushup", "horizontal_push"),
    ex("hollow", "core"),
    ex("squat", "legs"),
    ex("gone", "core", { archived: true }),
  ].map(e => [e.id, e])
);
const seedOrder = new Map([
  ["hollow", 0],
  ["gone", 1],
]);
const base = { push: 0, pull: 0, exercises, seedOrder, picked: new Map<string, number>() };
const cards = (items: ReturnType<typeof weekSuggestions>) =>
  items.flatMap(i => (i.kind === "card" ? [i.card] : []));

describe("weekSuggestions", () => {
  const routines = [routine(1, "Pull", [r("pullup", 6)]), routine(2, "Push", [r("pushup", 9)])];

  it("names the most recently logged exercise of the pattern and the best-fitting routine", () => {
    const sets = [set("oldrow", "2026-12-01T10:00:00Z"), set("ringrow", "2026-12-12T10:00:00Z")];
    const [card] = cards(
      weekSuggestions({ ...base, rows: [row("horizontal_pull", 2, 8)], sets, routines })
    );
    expect(card).toMatchObject({
      pattern: "horizontal_pull",
      sets: 2,
      gap: 4,
      n: 4,
      avg: 8,
      exercise: { id: "ringrow", name: "ringrow", lastDone: "2026-12-12T10:00:00Z" },
      routine: { id: 1, title: "Pull", color: "#fff", day: null },
      inRoutine: false,
      mode: "normal",
    });
  });

  it("ignores log results when finding the recent exercise", () => {
    const sets = [
      set("oldrow", "2026-12-01T10:00:00Z"),
      set("ringrow", "2026-12-12T10:00:00Z", "log"),
    ];
    const [card] = cards(
      weekSuggestions({ ...base, rows: [row("horizontal_pull", 2)], sets, routines })
    );
    expect(card.exercise?.id).toBe("oldrow");
  });

  it("falls back to the first non-archived library exercise in seed order, with no date", () => {
    const [card] = cards(weekSuggestions({ ...base, rows: [row("core", 0)], sets: [], routines }));
    expect(card.exercise).toEqual({ id: "hollow", name: "hollow", lastDone: null });
  });

  it("has no exercise when the pattern has none at all", () => {
    const [card] = cards(
      weekSuggestions({ ...base, rows: [row("wrist_forearm", 0)], sets: [], routines })
    );
    expect(card.exercise).toBeNull();
  });

  it("caps the sets at 4 and gives at least 1", () => {
    const [a] = cards(weekSuggestions({ ...base, rows: [row("legs", 0)], sets: [], routines }));
    expect([a.gap, a.n]).toEqual([8, 4]);
    const [b] = cards(weekSuggestions({ ...base, rows: [row("legs", 7.5)], sets: [], routines }));
    expect([b.gap, b.n]).toEqual([1, 1]);
  });

  it("keeps weekAdvice's order and limit, with over lines as text", () => {
    const rows = [
      row("vertical_pull", 3),
      row("core", 0),
      row("legs", 20),
      row("horizontal_push", 1),
    ];
    const items = weekSuggestions({ ...base, rows, sets: [], routines });
    expect(items.map(i => (i.kind === "card" ? i.card.pattern : "line"))).toEqual([
      "core",
      "horizontal_push",
      "vertical_pull",
    ]);
    const withOver = weekSuggestions({
      ...base,
      rows: [row("core", 0), row("legs", 20)],
      sets: [],
      routines,
    });
    expect(withOver[1]).toEqual({ kind: "line", text: expect.stringContaining("above 15") });
  });

  it("counts the weeks before that were under the minimum", () => {
    const [card] = cards(
      weekSuggestions({ ...base, rows: [row("core", 1, 2, [0, 5, 2, 3])], sets: [], routines })
    );
    expect(card.offWeeks).toBe(3);
  });

  it("keeps the 4 weeks before, oldest first, for the mini chart", () => {
    const [card] = cards(
      weekSuggestions({ ...base, rows: [row("core", 1, 2.5, [0, 5, 2, 3])], sets: [], routines })
    );
    expect(card.weeks).toEqual([0, 5, 2, 3]);
  });

  it("measures the gap and the weeks before against the mode's range", () => {
    const [card] = cards(
      weekSuggestions({
        ...base,
        rows: [row("horizontal_push", 0, 2, [0, 3, 1, 5])],
        sets: [],
        routines,
        modes: { horizontal_push: "maintain" },
      })
    );
    expect(card).toMatchObject({ gap: 2, n: 2, range: "2–4", mode: "maintain", offWeeks: 2 });
  });

  it("drops a pattern that the mode's range already covers", () => {
    const rows = [row("horizontal_push", 3)];
    expect(cards(weekSuggestions({ ...base, rows, sets: [], routines }))).toHaveLength(1);
    expect(
      weekSuggestions({
        ...base,
        rows,
        sets: [],
        routines,
        modes: { horizontal_push: "maintain" },
      })
    ).toEqual([]);
  });

  describe("this week's plan", () => {
    it("counts the planned sets, so a plan that reaches the range gets no card", () => {
      const items = weekSuggestions({
        ...base,
        rows: [row("vertical_pull", 3)],
        sets: [],
        routines,
        planned: new Map([["vertical_pull", 3]]),
      });
      expect(cards(items)).toEqual([]);
    });

    it("asks only for what the plan still misses, and keeps done and planned apart", () => {
      const [card] = cards(
        weekSuggestions({
          ...base,
          rows: [row("core", 1)],
          sets: [],
          routines,
          planned: new Map([["core", 1]]),
        })
      );
      expect(card).toMatchObject({ sets: 1, planned: 1, gap: 2, n: 2 });
    });

    const climbing = routine(3, "Ronimine", [r("pullup", 3)]);
    const day = "2026-12-25T22:00:00.000Z";

    it("prefers a routine still on the calendar this week that trains the family, with its day", () => {
      const [card] = cards(
        weekSuggestions({
          ...base,
          rows: [row("vertical_pull", 0)],
          sets: [],
          routines: [...routines, climbing],
          upcoming: new Map([[3, day]]),
        })
      );
      expect(card.routine).toEqual({ id: 3, title: "Ronimine", color: "#fff", day });
    });

    it("skips a routine on the calendar that doesn't train the family", () => {
      const [card] = cards(
        weekSuggestions({
          ...base,
          rows: [row("horizontal_push", 0)],
          sets: [],
          routines: [...routines, climbing],
          upcoming: new Map([[3, day]]),
        })
      );
      expect(card.routine).toMatchObject({ id: 2, day: null });
    });

    it("has no day for a routine not on the calendar this week", () => {
      const [card] = cards(
        weekSuggestions({ ...base, rows: [row("vertical_pull", 0)], sets: [], routines })
      );
      expect(card.routine).toMatchObject({ id: 1, day: null });
    });
  });

  describe("remove cards", () => {
    const day = "2026-12-25T22:00:00.000Z";
    const over = (extra: Partial<Parameters<typeof weekSuggestions>[0]> = {}) =>
      weekSuggestions({
        ...base,
        rows: [row("vertical_pull", 2, 12, [12, 11, 8, 12])],
        sets: [],
        routines,
        planned: new Map([["vertical_pull", 12]]),
        upcoming: new Map([[1, day]]),
        ...extra,
      });

    it("takes the sets over the range off the biggest row of a routine still to come", () => {
      const [card] = cards(over());
      expect(card).toMatchObject({
        kind: "remove",
        sets: 2,
        planned: 12,
        gap: 4,
        n: 4,
        offWeeks: 3,
        exercise: { id: "pullup", name: "pullup", lastDone: null },
        routine: { id: 1, title: "Pull", day },
        inRoutine: true,
      });
    });

    it("keeps at least 1 set on the row", () => {
      const small = [routine(1, "Pull", [r("pullup", 2)])];
      expect(cards(over({ routines: small }))[0].n).toBe(1);
    });

    it("stays a line when no routine on the calendar this week has a row to give back", () => {
      const items = over({ upcoming: new Map() });
      expect(cards(items)).toEqual([]);
      expect(items[0]).toMatchObject({ kind: "line" });
      const grouped = [routine(1, "Pull", [r("pullup", 6, "main", "g1")])];
      expect(cards(over({ routines: grouped }))).toEqual([]);
    });

    it("uses the routine the user picked", () => {
      const both = [...routines, routine(3, "Ronimine", [r("pullup", 3)])];
      const [card] = cards(over({ routines: both, picked: new Map([["vertical_pull", 3]]) }));
      expect(card.routine).toMatchObject({ id: 3, day: null });
      expect(card.n).toBe(2);
    });
  });

  describe("a skipped routine day", () => {
    const legs = [...routines, routine(4, "Legs", [r("squat", 20)])];
    const skipped = (sets: number) =>
      new Map([["legs", { sets, days: ["Legs on Mon"], routines: [4] }]]);

    it("counts the day's plan, so a routine with too many sets asks to remove, not to add", () => {
      const items = weekSuggestions({
        ...base,
        rows: [row("legs", 0)],
        sets: [],
        routines: legs,
        skipped: skipped(20),
      });
      expect(cards(items)).toEqual([
        expect.objectContaining({
          kind: "remove",
          pattern: "legs",
          sets: 0,
          planned: 0,
          skipped: 20,
          gap: 5,
          n: 4,
          routine: expect.objectContaining({ id: 4, title: "Legs", day: null }),
        }),
      ]);
    });

    it("says the day was skipped instead of asking for more when the plan is in range", () => {
      const items = weekSuggestions({
        ...base,
        rows: [row("legs", 0)],
        sets: [],
        routines: legs,
        skipped: skipped(10),
      });
      expect(items).toEqual([
        { kind: "line", text: "Legs: Legs on Mon was skipped, so 0 sets this week" },
      ]);
    });

    it("still asks to add when even the full plan falls short, by what the plan misses", () => {
      const [card] = cards(
        weekSuggestions({
          ...base,
          rows: [row("legs", 2)],
          sets: [],
          routines: legs,
          skipped: skipped(3),
        })
      );
      expect(card).toMatchObject({
        kind: "add",
        pattern: "legs",
        sets: 2,
        planned: 0,
        skipped: 3,
        gap: 3,
      });
    });

    it("keeps the line when three other patterns are short", () => {
      const items = weekSuggestions({
        ...base,
        rows: [row("legs", 0), row("core", 0), row("vertical_pull", 0), row("horizontal_pull", 0)],
        sets: [],
        routines: legs,
        skipped: skipped(10),
      });
      expect(items).toHaveLength(3);
      expect(items[0]).toEqual({
        kind: "line",
        text: "Legs: Legs on Mon was skipped, so 0 sets this week",
      });
    });

    it("on a tie takes sets off a routine still to come over the skipped one", () => {
      const both = [...legs, routine(5, "Full body", [r("squat", 20)])];
      const [card] = cards(
        weekSuggestions({
          ...base,
          rows: [row("legs", 0)],
          sets: [],
          routines: both,
          skipped: skipped(20),
          upcoming: new Map([[5, "2026-12-24T17:00:00.000Z"]]),
        })
      );
      expect(card.routine).toMatchObject({ id: 5 });
    });
  });

  describe("routine", () => {
    it("picks the routine with the most sets of the pattern's family, warm-up rows left out", () => {
      const list = [
        routine(1, "Upper", [r("pullup", 3), r("ringrow", 10, "warmup")]),
        routine(2, "Back", [r("oldrow", 4)]),
      ];
      const [card] = cards(
        weekSuggestions({ ...base, rows: [row("horizontal_pull", 0)], sets: [], routines: list })
      );
      expect(card.routine?.id).toBe(2);
    });

    it("breaks a tie by a matching title, then by the latest training, then by the lowest id", () => {
      const tie = [routine(5, "Monday"), routine(3, "Core")];
      const [a] = cards(
        weekSuggestions({ ...base, rows: [row("core", 0)], sets: [], routines: tie })
      );
      expect(a.routine?.id).toBe(3);
      const recent = [routine(5, "A", [], "2026-12-01"), routine(3, "B", [], "2026-12-10")];
      const [b] = cards(
        weekSuggestions({ ...base, rows: [row("core", 0)], sets: [], routines: recent })
      );
      expect(b.routine?.id).toBe(3);
      const none = [routine(5, "A"), routine(3, "B")];
      const [c] = cards(
        weekSuggestions({ ...base, rows: [row("core", 0)], sets: [], routines: none })
      );
      expect(c.routine?.id).toBe(3);
    });

    it("uses the routine the user picked for that pattern", () => {
      const [card] = cards(
        weekSuggestions({
          ...base,
          picked: new Map([["horizontal_pull", 2]]),
          rows: [row("horizontal_pull", 0)],
          sets: [],
          routines,
        })
      );
      expect(card.routine?.id).toBe(2);
    });

    it("has no routine when there are no candidates", () => {
      const [card] = cards(
        weekSuggestions({ ...base, rows: [row("core", 0)], sets: [], routines: [] })
      );
      expect(card.routine).toBeNull();
    });

    it("counts only a plain, non-warm-up row as in the routine", () => {
      const sets = [set("ringrow", "2026-12-12T10:00:00Z")];
      const at = (rows: SuggestionRoutine["rows"]) =>
        cards(
          weekSuggestions({
            ...base,
            rows: [row("horizontal_pull", 2)],
            sets,
            routines: [routine(1, "Pull", rows)],
          })
        )[0].inRoutine;
      expect(at([r("ringrow", 3)])).toBe(true);
      expect(at([r("ringrow", 3, "warmup")])).toBe(false);
      expect(at([r("ringrow", 3, "main", "g1")])).toBe(false);
    });
  });
});

describe("texts", () => {
  const card = (over: Partial<Suggestion>): Suggestion => ({
    kind: "add",
    pattern: "horizontal_pull",
    sets: 2,
    planned: 0,
    gap: 4,
    avg: 8,
    offWeeks: 0,
    weeks: [8, 8, 8, 8],
    range: "6–10",
    n: 4,
    exercise: { id: "ringrow", name: "Ring row", lastDone: null },
    routine: { id: 1, title: "Pull", color: "#fff", day: null },
    inRoutine: false,
    mode: "normal",
    ...over,
  });

  const text = (parts: { text: string }[]) => parts.map(p => p.text).join("");

  it("colours the gap and the range on a normal card", () => {
    expect(whyParts(card({}), "your goal")).toEqual([
      { text: "4 short", tone: "short" },
      { text: " of its ", tone: "plain" },
      { text: "6–10", tone: "range" },
      { text: " range", tone: "plain" },
    ]);
  });

  it("names the mode and the goals on a focus or maintain card", () => {
    const parts = whyParts(
      card({ mode: "maintain", range: "2–4", gap: 2 }),
      "Handstand push-up and Legs / running"
    );
    expect(parts).toEqual([
      { text: "2 short", tone: "short" },
      { text: " of its ", tone: "plain" },
      { text: "2–4", tone: "range" },
      { text: " maintain range for Handstand push-up and Legs / running", tone: "plain" },
    ]);
    expect(text(whyParts(card({ mode: "focus", range: "9–15", gap: 7 }), "your goal"))).toBe(
      "7 short of its 9–15 focus range for your goal"
    );
  });

  it("captions the weeks before with the usual and the weeks under", () => {
    expect(weeksCaption(card({ avg: 3.8, offWeeks: 4 }))).toEqual([
      { text: "Usually ", tone: "plain" },
      { text: "4", tone: "strong" },
      { text: ", under the range every week", tone: "plain" },
    ]);
    expect(weeksCaption(card({ avg: 3.4, offWeeks: 2 }))).toEqual([
      { text: "Usually ", tone: "plain" },
      { text: "3", tone: "strong" },
      { text: ", under it 2 of 4 weeks", tone: "plain" },
    ]);
    expect(text(weeksCaption(card({ avg: 8, offWeeks: 0 })))).toBe(
      "Usually 8, in the range the 4 weeks before"
    );
  });

  it("reads under 1 for a little above 0, and none for 0", () => {
    expect(text(weeksCaption(card({ avg: 0.25, offWeeks: 4 })))).toBe(
      "Usually under 1, under the range every week"
    );
    expect(weeksCaption(card({ avg: 0, offWeeks: 4 }))).toEqual([
      { text: "None the 4 weeks before", tone: "plain" },
    ]);
  });

  it("adds that a skipped day's plan is counted", () => {
    expect(text(whyParts(card({ planned: 3, skipped: 5 }), "your goal"))).toBe(
      "4 short of its 6–10 range, counting what's planned and the skipped day's plan"
    );
  });

  it("adds that the planned sets are counted when there are some", () => {
    expect(text(whyParts(card({ planned: 3 }), "your goal"))).toBe(
      "4 short of its 6–10 range, counting what's planned"
    );
  });

  it("words the action without the routine, and the pill with its day this week", () => {
    expect(addText(card({}))).toBe("Add 4 × Ring row");
    expect(addText(card({ inRoutine: true, n: 1 }))).toBe("Add 1 set to Ring row");
    expect(routineText(card({}))).toBe("to Pull");
    // Friday 25 Dec 2026, local
    const day = new Date(2026, 11, 25).toISOString();
    expect(
      routineText(card({ inRoutine: true, routine: { id: 1, title: "Pull", color: "#fff", day } }))
    ).toBe("in Pull · Fri");
  });

  it("words a remove card: over in its own tone, the recovery reason, from the routine", () => {
    const c = card({ kind: "remove", gap: 3, n: 3, inRoutine: true, offWeeks: 4, planned: 9 });
    expect(whyParts(c, "your goal")[0]).toEqual({ text: "3 over", tone: "over" });
    expect(text(whyParts(c, "your goal"))).toBe(
      "3 over its 6–10 range, counting what's planned. Extra sets here take recovery from the rest of the week"
    );
    expect(text(weeksCaption(c))).toBe("Usually 8, over the range every week");
    expect(text(weeksCaption({ ...c, offWeeks: 1 }))).toBe("Usually 8, over it 1 of 4 weeks");
    expect(addText(c)).toBe("Remove 3 sets of Ring row");
    expect(routineText(c)).toBe("from Pull");
    expect(actionText({ ...c, n: 1 })).toBe("Remove 1 set of Ring row from Pull");
  });

  it("words the action for a new row and for more sets", () => {
    expect(actionText(card({}))).toBe("Add 4 × Ring row to Pull");
    expect(actionText(card({ inRoutine: true }))).toBe("Add 4 sets to Ring row in Pull");
    expect(actionText(card({ inRoutine: true, n: 1 }))).toBe("Add 1 set to Ring row in Pull");
  });
});

describe("weekSuggestions' exercise pick", () => {
  const pick = new Map(
    [
      ex("pullup", "vertical_pull"),
      ex("chinup", "vertical_pull"),
      ex("compact", "core"),
      ex("hanging", "core"),
      ex("hollow", "core"),
    ].map(e => [e.id, e])
  );
  const primary: Record<string, string> = { compact: "hip_flexors", hanging: "abs", hollow: "abs" };
  const primaryOf = (id: string) => primary[id];
  const at = { ...base, exercises: pick, primaryOf, seedOrder: new Map([["hanging", 0]]) };

  it("picks another logged exercise when the last one already has 3 sets in the routine", () => {
    const sets = [set("chinup", "2026-12-01T10:00:00Z"), set("pullup", "2026-12-12T10:00:00Z")];
    const [card] = cards(
      weekSuggestions({
        ...at,
        rows: [row("vertical_pull", 3)],
        sets,
        routines: [routine(1, "Pull", [r("pullup", 3)])],
      })
    );
    expect(card.exercise?.id).toBe("chinup");
    expect(card.inRoutine).toBe(false);
    expect(card.swap).toEqual({ name: "pullup", sets: 3, routine: "Pull", hips: false });
  });

  it("goes to the library when the only logged exercise is full", () => {
    const sets = [set("pullup", "2026-12-12T10:00:00Z")];
    const [card] = cards(
      weekSuggestions({
        ...at,
        seedOrder: new Map([["chinup", 0]]),
        rows: [row("vertical_pull", 3)],
        sets,
        routines: [routine(1, "Pull", [r("pullup", 4)])],
      })
    );
    expect(card.exercise).toEqual({ id: "chinup", name: "chinup", lastDone: null });
  });

  it("puts an abs-first core exercise before a hip-flexor one, and says why", () => {
    const sets = [set("compact", "2026-12-12T10:00:00Z")];
    const [card] = cards(
      weekSuggestions({
        ...at,
        rows: [row("core", 3)],
        sets,
        routines: [routine(1, "Legs", [r("compact", 3)])],
      })
    );
    expect(card.exercise?.id).toBe("hanging");
    expect(card.swap).toEqual({ name: "compact", sets: 3, routine: "Legs", hips: true });
    expect(swapText(card)).toBe(
      "compact works mostly the hip flexors and already has 3 sets in Legs, so this adds hanging"
    );
  });

  it("prefers a logged abs exercise to a newer hip-flexor one with room", () => {
    const sets = [set("hollow", "2026-12-01T10:00:00Z"), set("compact", "2026-12-12T10:00:00Z")];
    const [card] = cards(
      weekSuggestions({
        ...at,
        rows: [row("core", 3)],
        sets,
        routines: [routine(1, "Legs", [r("compact", 1)])],
      })
    );
    expect(card.exercise?.id).toBe("hollow");
    expect(card.swap).toEqual({ name: "compact", sets: 0, routine: "Legs", hips: true });
    expect(swapText(card)).toBe("compact works mostly the hip flexors, so this adds hollow");
  });

  it("keeps the logged exercise with no swap when it has room", () => {
    const sets = [set("pullup", "2026-12-12T10:00:00Z")];
    const [card] = cards(
      weekSuggestions({
        ...at,
        rows: [row("vertical_pull", 4)],
        sets,
        routines: [routine(1, "Pull", [r("pullup", 2)])],
      })
    );
    expect(card.exercise?.id).toBe("pullup");
    expect(card.swap).toBeUndefined();
    // Raised to 4 at most
    expect(card.n).toBe(2);
  });

  it("raises a full row by 1 when nothing else trains the pattern", () => {
    const only = new Map([["pullup", ex("pullup", "vertical_pull")]]);
    const [card] = cards(
      weekSuggestions({
        ...at,
        exercises: only,
        seedOrder: new Map(),
        rows: [row("vertical_pull", 3)],
        sets: [set("pullup", "2026-12-12T10:00:00Z")],
        routines: [routine(1, "Pull", [r("pullup", 4)])],
      })
    );
    expect(card.exercise?.id).toBe("pullup");
    expect(card.n).toBe(1);
  });

  it("names the picked exercise, without a swap reason", () => {
    const sets = [set("pullup", "2026-12-12T10:00:00Z")];
    const [card] = cards(
      weekSuggestions({
        ...at,
        seedOrder: new Map([["chinup", 0]]),
        rows: [row("vertical_pull", 3)],
        sets,
        routines: [routine(1, "Pull", [r("pullup", 3)])],
        pickedExercise: new Map([["vertical_pull", "pullup"]]),
      })
    );
    expect(card.exercise?.id).toBe("pullup");
    expect(card.swap).toBeUndefined();
    expect(card.n).toBe(1);
  });

  it("puts a never-done exercise nearer the level first, after the logged ones", () => {
    const lv = new Map(
      [ex("hollow", "core"), ex("dragon", "core"), ex("hanging", "core")].map(e => [e.id, e])
    );
    const tags = { dragon: "expert", hanging: "intermediate" } as const;
    const [card] = cards(
      weekSuggestions({
        ...at,
        exercises: lv,
        seedOrder: new Map([
          ["dragon", 0],
          ["hanging", 1],
        ]),
        levelOf: id => tags[id as keyof typeof tags] ?? null,
        level: "some",
        rows: [row("core", 3)],
        sets: [set("hollow", "2026-12-01T10:00:00Z")],
        routines: [routine(1, "Legs", [r("hollow", 3)])],
      })
    );
    expect(card.exercise?.id).toBe("hanging");
    expect(card.options?.map(o => o.id)).toEqual(["hanging", "dragon", "hollow"]);
    expect(card.options?.[2]).toMatchObject({
      sets: 3,
      hips: false,
      lastDone: "2026-12-01T10:00:00Z",
    });
  });
});
