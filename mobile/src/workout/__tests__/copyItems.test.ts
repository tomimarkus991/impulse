import { describe, expect, it } from "@jest/globals";
import type { SelectTemplateItem } from "../../db/types";
import { copyItems } from "../copyItems";

const row = (
  id: string,
  position: number,
  section = "main",
  supersetGroup: string | null = null,
  restSec: number | null = 120
): SelectTemplateItem => ({
  id,
  presetId: 1,
  exerciseId: `ex-${id}`,
  position,
  section,
  supersetGroup,
  sets: 4,
  targetMin: 5,
  targetMax: 8,
  restSec,
  note: "slow",
  loadKg: 10,
  setLoadsKg: null,
  bands: '[["b"]]',
  targetChangedAt: null,
  targetHintSeenAt: null,
  stepSeenAt: null,
  timed: false,
  groupId: null,
  groupItemId: null,
});

describe("copyItems", () => {
  it("copies setup, note and section to the end of each section in the target", () => {
    const target = [row("t1", 0), row("t2", 0, "accessory")];
    const got = copyItems([row("a", 3), row("b", 1, "accessory")], target, 2);
    expect(got).toEqual(
      [
        { ...row("a", 1), presetId: 2, exerciseId: "ex-a", id: undefined },
        { ...row("b", 1, "accessory"), presetId: 2, exerciseId: "ex-b", id: undefined },
      ].map(({ id: _id, ...r }) => r)
    );
  });

  it("copies an exercise group's row as a plain row", () => {
    const [copy] = copyItems([{ ...row("a", 0), groupId: "g1", groupItemId: "gi1" }], [], 2);
    expect(copy).toMatchObject({ groupId: null, groupItemId: null, loadKg: 10 });
  });

  it("keeps order within a section", () => {
    const got = copyItems([row("b", 2), row("a", 1)], [], 2);
    expect(got.map(r => [r.exerciseId, r.position])).toEqual([
      ["ex-a", 0],
      ["ex-b", 1],
    ]);
  });

  it("keeps a whole superset under a free letter, and drops a half one", () => {
    const target = [row("t1", 0, "main", "A"), row("t2", 1, "main", "A")];
    const got = copyItems(
      [row("a", 0, "main", "A"), row("b", 1, "main", "A"), row("c", 2, "main", "B")],
      target,
      2
    );
    expect(got.map(r => r.supersetGroup)).toEqual(["B", "B", null]);
  });

  it("gives two copied supersets different letters", () => {
    const got = copyItems(
      [
        row("a", 0, "main", "A"),
        row("b", 1, "main", "A"),
        row("c", 2, "main", "C"),
        row("d", 3, "main", "C"),
      ],
      [],
      2
    );
    expect(got.map(r => r.supersetGroup)).toEqual(["A", "A", "B", "B"]);
  });

  it("copies into a chosen section without a superset, and into Warm-up without rest", () => {
    const [got] = copyItems([row("a", 0, "accessory", "A")], [row("w", 0, "warmup")], 1, "warmup");
    expect(got).toMatchObject({
      section: "warmup",
      position: 1,
      supersetGroup: null,
      restSec: null,
      sets: 4,
    });
    const [main] = copyItems([row("a", 0, "accessory")], [], 1, "main");
    expect(main).toMatchObject({ section: "main", position: 0, restSec: 120 });
  });
});
