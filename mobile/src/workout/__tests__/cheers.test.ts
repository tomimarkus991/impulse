import { describe, expect, it } from "@jest/globals";
import { CHEERS, NEW_EXERCISE_CHEERS, cheerAt } from "../cheers";

describe.each([
  ["+ Set", CHEERS],
  ["new exercise", NEW_EXERCISE_CHEERS],
])("cheerAt for %s", (_, list) => {
  it("never repeats the previous cheer", () => {
    for (let n = 0; n < list.length * 2; n++)
      expect(cheerAt(n + 1, list)).not.toBe(cheerAt(n, list));
  });

  it("goes round all of them", () => {
    expect(new Set(list.map((_, n) => cheerAt(n, list))).size).toBe(list.length);
  });
});
