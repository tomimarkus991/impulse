import { describe, expect, it } from "@jest/globals";
import { goalSource, litres, typedGoalMl, typedMl, waterFill, waterGoalMl } from "../water";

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

describe("typedMl", () => {
  it("reads a typed amount of 10 to 2000 ml", () => {
    expect(typedMl("330")).toBe(330);
    expect(typedMl("10")).toBe(10);
    expect(typedMl("2000")).toBe(2000);
  });
  it("is null for nothing, too little or too much, so Add stays off", () => {
    expect(typedMl("")).toBeNull();
    expect(typedMl("5")).toBeNull();
    expect(typedMl("2500")).toBeNull();
    expect(typedMl("abc")).toBeNull();
  });
});

describe("typedGoalMl", () => {
  it("reads litres with a point or a comma, to 0.1 L", () => {
    expect(typedGoalMl("3")).toBe(3000);
    expect(typedGoalMl("2.5")).toBe(2500);
    expect(typedGoalMl("2,75")).toBe(2800);
  });
  it("is null outside 0.5 to 10 L or when not a number", () => {
    expect(typedGoalMl("0.2")).toBeNull();
    expect(typedGoalMl("12")).toBeNull();
    expect(typedGoalMl("")).toBeNull();
    expect(typedGoalMl("lots")).toBeNull();
  });
});

describe("goalSource", () => {
  it("says where the goal comes from", () => {
    expect(goalSource(76.9)).toBe("35 ml per kg of your 76.9 kg weigh-in");
    expect(goalSource(80)).toBe("35 ml per kg of your 80 kg weigh-in");
    expect(goalSource(null)).toBe("2.5 L until you weigh in, then 35 ml per kg");
  });
});
