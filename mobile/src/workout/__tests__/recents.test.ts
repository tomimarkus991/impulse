import { describe, expect, it } from "@jest/globals";
import { parseRecents, pushRecent, recentExercises } from "../recents";

describe("pushRecent", () => {
  it("puts the newest first and caps the list", () => {
    expect(pushRecent(["b", "c"], "a", 3)).toEqual(["a", "b", "c"]);
    expect(pushRecent(["b", "c", "d"], "a", 3)).toEqual(["a", "b", "c"]);
  });

  it("moves a repeat to the front instead of adding it twice", () => {
    expect(pushRecent(["a", "b", "c"], "c", 3)).toEqual(["c", "a", "b"]);
  });

  it("treats searches that differ only in case or spaces as the same", () => {
    expect(pushRecent(["Dip", "row"], " dip ", 6)).toEqual(["dip", "row"]);
  });

  it("ignores an empty search", () => {
    expect(pushRecent(["a"], "  ", 6)).toEqual(["a"]);
  });
});

describe("parseRecents", () => {
  it("reads a stored list, or nothing", () => {
    expect(parseRecents('["a","b"]')).toEqual(["a", "b"]);
    expect(parseRecents(null)).toEqual([]);
    expect(parseRecents("{bad")).toEqual([]);
    expect(parseRecents('{"a":1}')).toEqual([]);
  });
});

describe("recentExercises", () => {
  const all = [
    { id: "a", archived: false },
    { id: "b", archived: true },
    { id: "c", archived: false },
  ];

  it("keeps recent order and drops archived or deleted exercises", () => {
    expect(recentExercises(["c", "x", "b", "a"], all).map(e => e.id)).toEqual(["c", "a"]);
  });
});
