import { describe, expect, it } from "@jest/globals";
import { before, entryAt } from "../backdate";

const NOW = new Date(2026, 11, 19, 21, 30);

describe("entryAt", () => {
  it("keeps now for today and uses 08:00 for a past day", () => {
    expect(entryAt(new Date(2026, 11, 19, 3), NOW)).toBe(NOW);
    expect(entryAt(new Date(2026, 11, 12, 17), NOW)).toEqual(new Date(2026, 11, 12, 8));
  });
});

describe("before", () => {
  it("finds the newest entry before the time", () => {
    const at = (d: number) => ({ at: new Date(2026, 11, d, 8).toISOString(), d });
    const list = [at(18), at(14), at(9)];
    expect(before(list, new Date(2026, 11, 12, 8))?.d).toBe(9);
    expect(before(list, new Date(2026, 11, 1, 8))).toBeNull();
  });
});
