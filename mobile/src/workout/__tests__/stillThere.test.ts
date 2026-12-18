import { describe, expect, it } from "@jest/globals";
import type { LoggedBody } from "../../db/bodyLog";
import { lastedFrom, lastedText, stillThereLogs } from "../stillThere";

const now = new Date(2026, 11, 18, 9);
const spot = { kind: "joint", part: "lower_back", side: null, score: 6 } as const;
const logged = (id: string, date: string, extra: Record<string, unknown> = {}) =>
  ({
    log: { id, date, kind: "pain", status: "ongoing", ...extra },
    spots: [spot],
  }) as unknown as LoggedBody;

describe("lastedFrom", () => {
  it("can't tell on the day it started; a day after is a day, later is days", () => {
    expect(lastedFrom("2026-12-18", now)).toBeNull();
    expect(lastedFrom("2026-12-17", now)).toBe("day");
    expect(lastedFrom("2026-12-08", now)).toBe("days");
  });
});

describe("lastedText", () => {
  it("counts the days from the start to today", () => {
    expect(lastedText("2026-12-17", now)).toBe("lasted a day");
    expect(lastedText("2026-12-08", now)).toBe("lasted 10 days");
  });
});

describe("stillThereLogs", () => {
  it("asks about spot logs still there from before today, oldest first", () => {
    const logs = [
      logged("b", "2026-12-08"),
      logged("a", "2026-11-26"),
      logged("today", "2026-12-18"),
      logged("gone", "2026-12-01", { status: "gone" }),
      logged("massage", "2026-12-01", { kind: "massage" }),
      { ...logged("unwell", "2026-12-01", { kind: "unwell" }), spots: [] },
    ];
    expect(stillThereLogs(logs, null, now).map(l => l.log.id)).toEqual(["a", "b"]);
  });

  it("asks once a day", () => {
    expect(stillThereLogs([logged("a", "2026-11-26")], "2026-12-18", now)).toEqual([]);
    expect(stillThereLogs([logged("a", "2026-11-26")], "2026-12-17", now)).toHaveLength(1);
  });
});
