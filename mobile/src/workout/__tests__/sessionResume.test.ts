import { describe, expect, it } from "@jest/globals";
import { resumeState } from "../sessionResume";

const now = new Date("2026-12-02T20:00:00.000Z");

describe("resumeState", () => {
  it("is null without an active workout", () => {
    expect(resumeState(null, now)).toBeNull();
    expect(
      resumeState({ status: "finished", startedAt: "2026-12-02T19:00:00.000Z" }, now)
    ).toBeNull();
  });
  it("is fresh under 6 hours and unfinished from 6 hours", () => {
    expect(resumeState({ status: "active", startedAt: "2026-12-02T14:00:01.000Z" }, now)).toEqual({
      unfinished: false,
    });
    expect(resumeState({ status: "active", startedAt: "2026-12-02T14:00:00.000Z" }, now)).toEqual({
      unfinished: true,
    });
  });
});
