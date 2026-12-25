import { describe, expect, it } from "@jest/globals";
import { offerShows, offerStartKg } from "../loadPlan";

const set = (loadKg: number | null, warmup = false) => ({
  warmup,
  skipped: false,
  segments: [{ loadKg }],
});
const row = (loadKg: number | null) => ({ segments: [{ loadKg }] });

describe("offerShows", () => {
  it("shows before set 1 on the next card when its planned rows carry kg", () => {
    expect(offerShows([], [row(8), row(8)], true)).toBe(true);
  });
  it("waits on a card that isn't next yet", () => {
    expect(offerShows([], [row(8)], false)).toBe(false);
  });
  it("waits when nothing planned carries kg", () => {
    expect(offerShows([], [row(null), null], true)).toBe(false);
  });
  it("a warm-up doesn't count as the exercise's first set", () => {
    expect(offerShows([set(4, true)], [row(8)], true)).toBe(true);
  });
  it("shows once a work set with kg is logged, next or not", () => {
    expect(offerShows([set(8)], [], false)).toBe(true);
  });
  it("a bodyweight work set logged and nothing heavier planned keeps it hidden", () => {
    expect(offerShows([set(null)], [row(8)], true)).toBe(false);
  });
});

describe("offerStartKg", () => {
  it("starts from the heaviest logged work set", () => {
    expect(offerStartKg([set(6), set(7)], [row(9)])).toBe(7);
  });
  it("before set 1, from the planned rows", () => {
    expect(offerStartKg([], [row(8), row(9), null])).toBe(9);
  });
});
