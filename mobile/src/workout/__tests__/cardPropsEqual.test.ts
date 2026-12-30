import { describe, expect, it } from "@jest/globals";
import { cardPropsEqual } from "../cardPropsEqual";

const member = (id: string, setIds: string[] = []) => ({
  id,
  exerciseId: `ex-${id}`,
  sets: setIds.map(s => ({ id: s, reps: 8 })),
});
const handlers = { onConfirmGhost: () => {} };
const base = () => ({
  members: [member("a", ["s1"])],
  state: "open",
  collapsed: false,
  handlers,
  ghostsByExercise: new Map([
    ["a", [{ reps: 8 }]],
    ["b", [{ reps: 5 }]],
  ]),
  planIds: new Set<string>(),
  prSets: new Map(),
  nextSet: { memberId: "a", row: 1 },
  askingSetId: null as string | null,
  reserveHint: null as { setId: string; ref: unknown } | null,
  activityClock: null as { workoutExerciseId: string; startedAt: number } | null,
});

describe("cardPropsEqual", () => {
  it("is equal when only other cards' entries or new copies of the same data changed", () => {
    const prev = base();
    const next = {
      ...base(),
      // Rebuilt after a reload: new objects, same data for this card; another card's row changed
      ghostsByExercise: new Map([
        ["a", [{ reps: 8 }]],
        ["b", [{ reps: 6 }]],
      ]),
      planIds: new Set(["ex-b"]),
      prSets: new Map([["other-set", "reps"]]),
    };
    expect(cardPropsEqual(prev, next)).toBe(true);
  });

  it("is not equal when its own data changes", () => {
    expect(cardPropsEqual(base(), { ...base(), members: [member("a", ["s1", "s2"])] })).toBe(false);
    expect(
      cardPropsEqual(base(), { ...base(), ghostsByExercise: new Map([["a", [{ reps: 9 }]]]) })
    ).toBe(false);
    expect(cardPropsEqual(base(), { ...base(), planIds: new Set(["ex-a"]) })).toBe(false);
    expect(cardPropsEqual(base(), { ...base(), prSets: new Map([["s1", "reps"]]) })).toBe(false);
    expect(cardPropsEqual(base(), { ...base(), collapsed: true })).toBe(false);
  });

  it("compares functions by identity, so a new handler draws the card again", () => {
    expect(cardPropsEqual(base(), { ...base(), handlers: { onConfirmGhost: () => {} } })).toBe(
      false
    );
  });

  it("follows the next set, the asking chips and the hint only on its own members", () => {
    const elsewhere = { ...base(), nextSet: { memberId: "b", row: 0 } };
    expect(cardPropsEqual(base(), elsewhere)).toBe(false);
    expect(cardPropsEqual(elsewhere, { ...base(), nextSet: { memberId: "c", row: 3 } })).toBe(true);
    expect(cardPropsEqual(base(), { ...base(), nextSet: { memberId: "a", row: 2 } })).toBe(false);
    expect(cardPropsEqual(base(), { ...base(), askingSetId: "other" })).toBe(true);
    expect(cardPropsEqual(base(), { ...base(), askingSetId: "s1" })).toBe(false);
    const ref = {};
    expect(cardPropsEqual(base(), { ...base(), reserveHint: { setId: "other", ref } })).toBe(true);
    expect(cardPropsEqual(base(), { ...base(), reserveHint: { setId: "s1", ref } })).toBe(false);
    expect(
      cardPropsEqual(
        { ...base(), reserveHint: { setId: "s1", ref } },
        { ...base(), reserveHint: { setId: "s1", ref } }
      )
    ).toBe(true);
    expect(
      cardPropsEqual(base(), {
        ...base(),
        activityClock: { workoutExerciseId: "b", startedAt: 1 },
      })
    ).toBe(true);
    expect(
      cardPropsEqual(base(), {
        ...base(),
        activityClock: { workoutExerciseId: "a", startedAt: 1 },
      })
    ).toBe(false);
  });
});
