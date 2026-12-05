import { describe, expect, it } from "@jest/globals";
import { restFromWheel, restOnWheel } from "../restInput";

describe("restOnWheel", () => {
  it("splits rest into the wheel's minutes and 5 s steps", () => {
    expect(restOnWheel(90)).toEqual({ minutes: 1, seconds: 30 });
    expect(restOnWheel(15)).toEqual({ minutes: 0, seconds: 15 });
  });

  it("rounds to the nearest 5 s and keeps within 10:55", () => {
    expect(restOnWheel(92)).toEqual({ minutes: 1, seconds: 30 });
    expect(restOnWheel(58)).toEqual({ minutes: 1, seconds: 0 });
    expect(restOnWheel(900)).toEqual({ minutes: 10, seconds: 55 });
  });

  it("starts at 0:00 with no rest", () => {
    expect(restOnWheel(null)).toEqual({ minutes: 0, seconds: 0 });
  });
});

describe("restFromWheel", () => {
  it("joins the wheels; 0:00 is no rest", () => {
    expect(restFromWheel(2, 15)).toBe(135);
    expect(restFromWheel(0, 0)).toBeNull();
  });
});
