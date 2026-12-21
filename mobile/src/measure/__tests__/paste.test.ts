import { describe, expect, it } from "@jest/globals";
import { parseWeighInPaste } from "../paste";

const now = new Date(2026, 11, 20, 20, 0);
const day = (y: number, m: number, d: number) => new Date(y, m - 1, d);

describe("parseWeighInPaste", () => {
  it("reads the usual date formats, with . or , in the kg", () => {
    const lines = parseWeighInPaste(
      [
        "2022-01-14 78.4",
        "15.01.2022 78,1",
        "16/01/2022\t78",
        "2022-01-17,77.9",
        "18 Jan 2022 77.8kg",
        "Jan 19, 2022 77.7 kg",
        "20 january 2022; 77.6",
      ].join("\n"),
      [],
      now
    );
    expect(lines.map(l => (l.kind === "ok" ? [l.day, l.kg] : l.kind))).toEqual([
      [day(2022, 1, 14), 78.4],
      [day(2022, 1, 15), 78.1],
      [day(2022, 1, 16), 78],
      [day(2022, 1, 17), 77.9],
      [day(2022, 1, 18), 77.8],
      [day(2022, 1, 19), 77.7],
      [day(2022, 1, 20), 77.6],
    ]);
  });

  it("skips blank lines and keeps each line's text", () => {
    const lines = parseWeighInPaste("\n  2022-01-14 78.4  \n\n", [], now);
    expect(lines).toHaveLength(1);
    expect(lines[0].line).toBe("2022-01-14 78.4");
  });

  it("marks days already logged, and a day given twice", () => {
    const lines = parseWeighInPaste(
      "2022-01-14 78.4\n2022-01-15 78.1\n2022-01-15 78.0",
      [{ at: new Date(2022, 0, 14, 8).toISOString() }],
      now
    );
    expect(lines.map(l => (l.kind === "dup" ? l.reason : l.kind))).toEqual([
      "already there",
      "ok",
      "twice in the list",
    ]);
  });

  it("says why a line can't be used", () => {
    const lines = parseWeighInPaste(
      [
        "jan 17 77.8kg",
        "17.01 77.8",
        "hello",
        "2022-02-30 78",
        "2022-01-14 500",
        "2027-01-01 78",
      ].join("\n"),
      [],
      now
    );
    expect(lines.map(l => (l.kind === "bad" ? l.reason : l.kind))).toEqual([
      "no year",
      "no year",
      "can't read",
      "can't read",
      "kg out of range",
      "in the future",
    ]);
  });
});
