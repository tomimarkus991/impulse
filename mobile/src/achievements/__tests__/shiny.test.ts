import { describe, expect, it } from "@jest/globals";
import { firstShiny } from "../shiny";

const at = (m: number, d: number) => new Date(2026, m - 1, d, 12).toISOString();
const hit = (m: number, d: number) => ({
  startedAt: at(m, d),
  workoutId: `w${m}-${d}`,
  setId: `s${m}-${d}`,
});

describe("firstShiny", () => {
  it("needs an unlock and a later hit", () => {
    expect(firstShiny([], [])).toBeNull();
    expect(firstShiny([hit(3, 1)], [at(3, 1)])).toBeNull();
  });
  it("is the first hit after 21 days with no workout", () => {
    // 2–22 Mar: 21 empty days
    expect(firstShiny([hit(3, 1), hit(3, 23)], [at(3, 1), at(3, 23)])).toEqual(hit(3, 23));
  });
  it("isn't after 20 empty days", () => {
    expect(firstShiny([hit(3, 1), hit(3, 22)], [at(3, 1), at(3, 22)])).toBeNull();
  });
  it("waits for the number itself after the gap", () => {
    const workouts = [at(3, 1), at(3, 8), at(3, 15), at(4, 20), at(4, 27), at(5, 4)];
    // Back on 20 Apr after 35 empty days, but the number only on 4 May
    expect(firstShiny([hit(3, 1), hit(3, 8), hit(5, 4)], workouts)).toEqual(hit(5, 4));
  });
  it("counts only the first Shiny", () => {
    const workouts = [at(1, 1), at(2, 1), at(3, 1)];
    expect(firstShiny([hit(1, 1), hit(2, 1), hit(3, 1)], workouts)).toEqual(hit(2, 1));
  });
  it("ignores a gap before the unlock", () => {
    const workouts = [at(1, 1), at(3, 1), at(3, 8)];
    expect(firstShiny([hit(3, 1), hit(3, 8)], workouts)).toBeNull();
  });
  it("doesn't let a log hit close the gap", () => {
    // 2–27 Mar: no finished workout, only a log result on 10 Mar
    expect(firstShiny([hit(3, 1), hit(3, 10), hit(3, 28)], [at(3, 1), at(3, 28)])).toEqual(
      hit(3, 28)
    );
  });
  it("lets a hit with no workout that day (a log result) end the gap", () => {
    expect(firstShiny([hit(3, 1), hit(4, 1)], [at(3, 1)])).toEqual(hit(4, 1));
  });
});
