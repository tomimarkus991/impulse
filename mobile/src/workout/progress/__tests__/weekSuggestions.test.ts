import { describe, expect, it } from "@jest/globals";
import type { ProgressExercise, ProgressSet } from "../types";
import type { PatternRow } from "../weeklyVolume";
import {
  actionText,
  streakText,
  weekSuggestions,
  whyText,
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
      routine: { id: 1, title: "Pull" },
      inRoutine: false,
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
    expect(card.underWeeks).toBe(3);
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
    pattern: "horizontal_pull",
    sets: 2,
    gap: 4,
    avg: 8,
    underWeeks: 0,
    range: "6–10",
    n: 4,
    exercise: { id: "ringrow", name: "Ring row", lastDone: null },
    routine: { id: 1, title: "Pull" },
    inRoutine: false,
    ...over,
  });

  it("explains against the usual and the range", () => {
    expect(whyText(card({}))).toBe("Your usual is 8 a week (last 4 weeks) and the range is 6–10.");
    expect(whyText(card({ avg: 3.8 }))).toBe(
      "Your usual is 4 a week (last 4 weeks) and the range is 6–10."
    );
    expect(whyText(card({ avg: 3.4 }))).toBe(
      "Your usual is 3 a week (last 4 weeks) and the range is 6–10."
    );
    expect(whyText(card({ avg: 0.25 }))).toBe(
      "Your usual is under 1 a week (last 4 weeks) and the range is 6–10."
    );
    expect(whyText(card({ avg: 0 }))).toMatch(
      /^You had no .* sets in the 4 weeks before either\. The range is 6–10\.$/
    );
  });

  it("adds a streak line only for 3 or 4 weeks under", () => {
    expect(streakText(card({ underWeeks: 2 }))).toBeNull();
    expect(streakText(card({ underWeeks: 3 }))).toBe("Under the range 3 of the last 4 weeks.");
  });

  it("words the action for a new row and for more sets", () => {
    expect(actionText(card({}))).toBe("Add 4 × Ring row to Pull");
    expect(actionText(card({ inRoutine: true }))).toBe("Add 4 sets to Ring row in Pull");
    expect(actionText(card({ inRoutine: true, n: 1 }))).toBe("Add 1 set to Ring row in Pull");
  });
});
