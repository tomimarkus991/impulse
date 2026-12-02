import { describe, expect, it, jest } from "@jest/globals";

jest.mock("expo-audio", () => ({ createAudioPlayer: jest.fn(), setAudioModeAsync: jest.fn() }));

import { startsCountdown } from "../restSound";

describe("startsCountdown", () => {
  it("starts when the seconds left reach 3", () => {
    expect(startsCountdown(4, 3)).toBe(true);
  });

  it("starts once, not on later ticks", () => {
    expect(startsCountdown(3, 3)).toBe(false);
    expect(startsCountdown(3, 2)).toBe(false);
  });

  it("stays quiet for a timer first seen under 3 s, or one that ended", () => {
    expect(startsCountdown(null, 3)).toBe(false);
    expect(startsCountdown(2, 1)).toBe(false);
    expect(startsCountdown(5, 0)).toBe(false);
  });

  it("starts when a slow tick jumps past 3", () => {
    expect(startsCountdown(5, 2)).toBe(true);
  });
});
