import { describe, expect, it } from "@jest/globals";
import { dailyTargets, targetWeightKg, thousands } from "../targets";

const now = new Date("2027-01-02T12:00:00Z");
const daysAgo = (d: number) => new Date(now.getTime() - d * 86_400_000).toISOString();

describe("targetWeightKg", () => {
  it("averages the weigh-ins of the last 7 days, to 0.1 kg", () => {
    const list = [
      { kg: 77.2, at: daysAgo(0) },
      { kg: 76.8, at: daysAgo(3) },
      { kg: 76.8, at: daysAgo(6.9) },
      { kg: 90, at: daysAgo(8) },
    ];
    expect(targetWeightKg(list, now)).toBe(76.9); // 76.93
  });
  it("falls back to the latest weigh-in when none is that recent", () => {
    const list = [
      { kg: 78, at: daysAgo(20) },
      { kg: 79, at: daysAgo(10) },
    ];
    expect(targetWeightKg(list, now)).toBe(79);
  });
  it("is null with no weigh-in", () => {
    expect(targetWeightKg([], now)).toBeNull();
  });
});

describe("dailyTargets", () => {
  it("is 32 kcal per kg less 400 and 2.0 g/kg protein to lose fat", () => {
    expect(dailyTargets(76.9, "lose")).toEqual({ kcal: 2060, protein: 154 });
  });
  it("is maintenance and 1.8 g/kg to keep", () => {
    expect(dailyTargets(76.9, "keep")).toEqual({ kcal: 2460, protein: 138 });
  });
  it("is maintenance plus 250 and 1.8 g/kg to build muscle", () => {
    expect(dailyTargets(76.9, "build")).toEqual({ kcal: 2710, protein: 138 });
  });
  it("rounds calories to the nearest 10", () => {
    expect(dailyTargets(80, "keep").kcal).toBe(2560);
    expect(dailyTargets(62.4, "keep").kcal).toBe(2000); // 1996.8
  });
});

describe("thousands", () => {
  it("puts a comma between each three digits", () => {
    expect(thousands(2060)).toBe("2,060");
    expect(thousands(700)).toBe("700");
    expect(thousands(12345)).toBe("12,345");
    expect(thousands(1234567)).toBe("1,234,567");
  });
  it("rounds to a whole number first", () => {
    expect(thousands(1999.6)).toBe("2,000");
  });
});
