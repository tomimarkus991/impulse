import { describe, expect, it } from "@jest/globals";
import { routineOrder, routineSupersets } from "../routineOrder";

const r = (id: string, exerciseId: string, position: number, section = "main") => ({
  id,
  exerciseId,
  position,
  section,
  supersetGroup: null,
});

describe("routineOrder", () => {
  const routine = [
    r("t1", "hspu", 0),
    r("t2", "pike", 1),
    r("t3", "dips", 2),
    r("w", "jj", 0, "warmup"),
  ];

  it("asks nothing when today ran in the routine's order", () => {
    const today = [
      r("a", "hspu", 0),
      r("b", "pike", 1),
      r("c", "dips", 2),
      r("d", "jj", 0, "warmup"),
    ];
    expect(routineOrder(routine, today)).toEqual({ changes: [], moves: [] });
  });

  it("moves Dips after Wall HSPU and names only Dips", () => {
    const today = [r("a", "hspu", 0), r("c", "dips", 1), r("b", "pike", 2)];
    const { changes, moves } = routineOrder(routine, today);
    expect(changes).toEqual([
      { id: "t3", position: 1, section: "main", supersetGroup: null },
      { id: "t2", position: 2, section: "main", supersetGroup: null },
    ]);
    expect(moves).toEqual([{ exerciseId: "dips", afterExerciseId: "hspu" }]);
  });

  it("says first when an exercise now leads, and leaves exercises not done today in place", () => {
    const today = [r("c", "dips", 0), r("a", "hspu", 1)];
    const { changes, moves } = routineOrder(routine, today);
    // Pike (position 1) wasn't in today's workout and keeps its slot
    expect(changes).toEqual([
      { id: "t3", position: 0, section: "main", supersetGroup: null },
      { id: "t1", position: 2, section: "main", supersetGroup: null },
    ]);
    expect(moves).toEqual([{ exerciseId: "dips", afterExerciseId: null }]);
  });
});

describe("routineSupersets", () => {
  const s = (id: string, exerciseId: string, position: number, group: string | null) => ({
    ...r(id, exerciseId, position),
    supersetGroup: group,
  });
  const routine = [
    s("t1", "raise", 0, "A"),
    s("t2", "dips", 1, "A"),
    s("t3", "pike", 2, "A"),
    s("t4", "lsit", 3, "A"),
  ];

  it("asks nothing when today's supersets are the routine's", () => {
    const today = [
      s("a", "raise", 0, "A"),
      s("b", "dips", 1, "A"),
      s("c", "pike", 2, "A"),
      s("d", "lsit", 3, "A"),
    ];
    expect(routineSupersets(routine, today)).toBeNull();
  });

  it("names the exercises taken out, and regroups the routine like today", () => {
    const today = [
      s("a", "raise", 0, "A"),
      s("b", "dips", 1, "A"),
      s("c", "pike", 2, null),
      s("d", "lsit", 3, null),
    ];
    const result = routineSupersets(routine, today)!;
    expect(result.together).toEqual([]);
    expect(result.alone).toEqual(["pike", "lsit"]);
    expect(result.changes).toEqual([
      { id: "t3", position: 2, section: "main", supersetGroup: null },
      { id: "t4", position: 3, section: "main", supersetGroup: null },
    ]);
  });

  it("names a superset made today", () => {
    const single = [s("t1", "raise", 0, null), s("t2", "dips", 1, null)];
    const today = [s("a", "raise", 0, "B"), s("b", "dips", 1, "B")];
    const result = routineSupersets(single, today)!;
    expect(result.together).toEqual([["raise", "dips"]]);
    expect(result.changes.map(c => c.supersetGroup)).toEqual(["A", "A"]);
  });
});
