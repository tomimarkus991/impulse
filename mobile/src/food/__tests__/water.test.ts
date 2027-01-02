import { describe, expect, it } from "@jest/globals";
import { litres, waterFill, waterGoalMl } from "../water";

describe("waterGoalMl", () => {
  it("is 35 ml per kg, rounded to 0.1 L", () => {
    expect(waterGoalMl(77)).toBe(2700); // 2695 ml
    expect(waterGoalMl(80)).toBe(2800);
    expect(waterGoalMl(62.4)).toBe(2200); // 2184 ml
  });
  it("is 2.5 L without a weigh-in", () => {
    expect(waterGoalMl(null)).toBe(2500);
  });
});

describe("litres", () => {
  it("shows a second decimal only when there is one, so each glass shows", () => {
    expect(litres(1250)).toBe("1.25");
    expect(litres(750)).toBe("0.75");
    expect(litres(0)).toBe("0.0");
    expect(litres(2700)).toBe("2.7");
    expect(litres(333)).toBe("0.33");
  });
});

describe("waterFill", () => {
  it("is the share of the goal, capped at a full bar", () => {
    expect(waterFill(1350, 2700)).toBe(0.5);
    expect(waterFill(0, 2700)).toBe(0);
    expect(waterFill(4000, 2700)).toBe(1);
  });
});
