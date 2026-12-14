import { format } from "date-fns";
import { describe, expect, it } from "@jest/globals";
import { ongoingFor } from "../ongoingNotification";

const active = { id: "w1", startedAt: "2026-12-02T18:00:00.000Z", pausedAt: null, pausedMs: 0 };
const start = Date.parse(active.startedAt);
const url = "impulse://workout/w1";

describe("ongoingFor", () => {
  it("hides without an active workout", () => {
    expect(ongoingFor(null, "Pull", null, url, start)).toEqual({ kind: "hide" });
  });

  it("shows the workout clock from the start", () => {
    expect(ongoingFor(active, "Pull", null, url, start + 60_000)).toEqual({
      kind: "workout",
      title: "Pull",
      startedAtMs: start,
      url,
    });
  });

  it("shows the rest countdown with what's next", () => {
    const timer = { endsAt: "2026-12-02T18:10:00.000Z", body: "Next: Chin-up · set 3" };
    expect(ongoingFor(active, "Pull", timer, url, start + 9 * 60_000)).toEqual({
      kind: "rest",
      title: "Pull",
      body: "Next: Chin-up · set 3",
      endsAtMs: Date.parse(timer.endsAt),
      startedAtMs: start,
      url,
    });
  });

  it("goes back to the workout clock once rest has run out", () => {
    const timer = { endsAt: "2026-12-02T18:10:00.000Z" };
    expect(ongoingFor(active, "Pull", timer, url, start + 11 * 60_000).kind).toBe("workout");
  });

  it("counts the clock from a start moved later by the time paused", () => {
    const resumed = { ...active, pausedMs: 5 * 60_000 };
    expect(ongoingFor(resumed, "Pull", null, url, start + 30 * 60_000)).toMatchObject({
      kind: "workout",
      startedAtMs: start + 5 * 60_000,
    });
  });

  it("shows a paused workout's time standing still, over a rest", () => {
    const paused = { ...active, pausedAt: "2026-12-02T18:23:41.000Z" };
    const timer = { endsAt: "2026-12-02T19:10:00.000Z" };
    expect(ongoingFor(paused, "Pull", timer, url, start + 50 * 60_000)).toEqual({
      kind: "paused",
      title: "Pull",
      text: `Paused since ${format(new Date(paused.pausedAt), "HH:mm")} · 23:41 trained`,
      startedAtMs: start,
      url,
    });
  });
});
