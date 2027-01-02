import { describe, expect, it } from "@jest/globals";
import { dayTotals, mealAt } from "../meals";

const at = (h: number, m = 0) => new Date(2027, 0, 2, h, m);

describe("mealAt", () => {
  it("is breakfast in the morning", () => {
    expect(mealAt(at(5))).toBe("breakfast");
    expect(mealAt(at(10, 59))).toBe("breakfast");
  });
  it("is lunch around midday", () => {
    expect(mealAt(at(11))).toBe("lunch");
    expect(mealAt(at(14, 59))).toBe("lunch");
  });
  it("is a snack in the afternoon and at night", () => {
    expect(mealAt(at(15))).toBe("snack");
    expect(mealAt(at(16, 59))).toBe("snack");
    expect(mealAt(at(22))).toBe("snack");
    expect(mealAt(at(3))).toBe("snack");
  });
  it("is dinner in the evening", () => {
    expect(mealAt(at(17))).toBe("dinner");
    expect(mealAt(at(21, 59))).toBe("dinner");
  });
});

describe("dayTotals", () => {
  it("sums the meals", () => {
    expect(
      dayTotals([
        { kcal: 400, protein: 20.5, carbs: 50, fat: 10 },
        { kcal: 250, protein: 10.2, carbs: 30, fat: 8.1 },
      ])
    ).toEqual({ kcal: 650, protein: 30.7, carbs: 80, fat: 18.1 });
  });
  it("is zero with no meals", () => {
    expect(dayTotals([])).toEqual({ kcal: 0, protein: 0, carbs: 0, fat: 0 });
  });
});
