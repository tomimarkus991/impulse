import { describe, expect, it, jest } from "@jest/globals";

jest.mock("expo-sqlite/kv-store", () => ({
  Storage: { getItemSync: () => null, setItemSync: () => {} },
}));
import { swipeHintFor } from "../swipeHint";

describe("swipeHintFor", () => {
  it("shows in the first three workouts, counting each once", () => {
    let state = { workouts: [] as string[], done: false };
    for (const id of ["a", "b", "c"]) {
      const r = swipeHintFor(state, id);
      expect(r.show).toBe(true);
      state = r.state;
    }
    expect(swipeHintFor(state, "a")).toEqual({ show: true, state });
    expect(swipeHintFor(state, "d").show).toBe(false);
  });

  it("never shows once the user has swiped or closed it", () => {
    expect(swipeHintFor({ workouts: [], done: true }, "a").show).toBe(false);
  });
});
