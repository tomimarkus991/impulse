import { describe, expect, it } from "@jest/globals";
import { NOTION_CUTOFF, sourceByDate } from "../source";

describe("sourceByDate", () => {
  it("marks workouts started before 2 Dec 2026 in Tallinn as notion", () => {
    expect(sourceByDate("2025-06-17T11:00:00.000Z")).toBe("notion");
    expect(sourceByDate("2026-12-01T21:59:59.999Z")).toBe("notion");
  });

  it("marks workouts from 2 Dec 2026 00:00 Tallinn on as app", () => {
    expect(sourceByDate(NOTION_CUTOFF)).toBe("app");
    expect(sourceByDate("2026-12-05T08:00:00.000Z")).toBe("app");
  });
});
