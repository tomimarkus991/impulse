import { describe, expect, it } from "@jest/globals";
import { isPrepBefore, PREP_FOR, prepSuggestions } from "../prepExercises";
import { slotBefore } from "../templateLayout";

const DIP = "4fe5cf00-ac7e-4f09-9257-981be6ab5567";
const SHRUG = PREP_FOR[DIP];
const item = (
  id: string,
  exerciseId: string,
  position: number,
  section = "main",
  supersetGroup: string | null = null
) => ({
  id,
  exerciseId,
  position,
  section,
  supersetGroup,
});

describe("prepSuggestions", () => {
  it("suggests Dip shrug before Dip", () => {
    expect(prepSuggestions([item("a", "x", 0), item("b", DIP, 1)])).toEqual([
      { itemId: "b", exerciseId: DIP, prepId: SHRUG },
    ]);
  });

  it("stops once the warm-up is anywhere in the routine", () => {
    expect(prepSuggestions([item("w", SHRUG, 0, "warmup"), item("b", DIP, 0)])).toEqual([]);
  });

  it("leaves out dismissed exercises and ones in Warm-up", () => {
    expect(prepSuggestions([item("b", DIP, 0)], [DIP])).toEqual([]);
    expect(prepSuggestions([item("b", DIP, 0, "warmup")])).toEqual([]);
  });

  it("goes before the whole superset", () => {
    expect(
      prepSuggestions([item("a", "x", 0, "main", "A"), item("b", DIP, 1, "main", "A")])[0].itemId
    ).toBe("a");
  });

  it("suggests once for an exercise that appears twice", () => {
    expect(prepSuggestions([item("b", DIP, 0), item("c", DIP, 1, "accessory")])).toHaveLength(1);
  });
});

describe("isPrepBefore", () => {
  it("is true right before its exercise only", () => {
    const items = [item("s", SHRUG, 0), item("d", DIP, 1), item("t", SHRUG, 2), item("x", "x", 3)];
    expect(isPrepBefore(items, "s")).toBe(true);
    expect(isPrepBefore(items, "t")).toBe(false);
  });

  it("looks past its own superset to the next card", () => {
    const items = [
      item("s", SHRUG, 0),
      item("d", DIP, 1, "main", "A"),
      item("e", "x", 2, "main", "A"),
    ];
    expect(isPrepBefore(items, "s")).toBe(true);
  });
});

describe("slotBefore", () => {
  it("takes the card's place and moves the rest down", () => {
    const items = [
      item("a", "x", 0),
      item("b", DIP, 1),
      item("c", "y", 2),
      item("w", "z", 0, "warmup"),
    ];
    expect(slotBefore(items, "b")).toEqual({
      section: "main",
      position: 1,
      shifts: [
        { id: "b", position: 2, section: "main", supersetGroup: null },
        { id: "c", position: 3, section: "main", supersetGroup: null },
      ],
    });
  });

  it("goes before the whole superset", () => {
    const items = [item("a", "x", 0, "main", "A"), item("b", DIP, 1, "main", "A")];
    expect(slotBefore(items, "b")?.position).toBe(0);
  });
});
