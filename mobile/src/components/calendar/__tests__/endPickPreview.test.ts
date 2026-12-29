import { describe, expect, it } from "@jest/globals";
import type { BodyLogMark } from "../../../db/bodyLog";
import type { SelectEvent } from "../../../db/types";
import type { EndPick } from "../../../hooks/EndPickContext";
import { eventDays, spanEnd } from "../../../utils/eventSpan";
import { pickPreview } from "../endPickPreview";

const start = new Date(2026, 8, 2, 9);
const saved: SelectEvent = {
  id: 7,
  title: "kolimine",
  color: "#7f1d1d",
  locked: false,
  start: start.toISOString(),
  end: spanEnd(start, 5).toISOString(),
  presetId: null,
  trip: false,
  busy: true,
};
const pick = (end: string, mark: EndPick["mark"]): EndPick => ({
  start: "2026-09-02",
  end,
  max: "2026-10-02",
  mark,
  onDone: () => {},
});
const mark = (m: Partial<BodyLogMark>): BodyLogMark => ({
  pain: false,
  massage: false,
  unwell: false,
  ...m,
});

describe("pickPreview", () => {
  it("leaves the month alone when nothing is picked", () => {
    const logDays = new Map();
    expect(pickPreview(null, [saved], logDays)).toEqual({ spans: [saved], logDays });
  });

  it("draws the edited event's bar to the picked day in place of its saved one", () => {
    const { spans } = pickPreview(
      pick("2026-09-03", { kind: "bar", title: "kolimine", color: "#7f1d1d", eventId: 7 }),
      [saved],
      new Map()
    );
    expect(spans).toHaveLength(1);
    expect(eventDays(spans[0])).toBe(2);
  });

  it("draws no bar for a one-day pick", () => {
    const { spans } = pickPreview(
      pick("2026-09-02", { kind: "bar", title: "kolimine", color: "#7f1d1d", eventId: 7 }),
      [saved],
      new Map()
    );
    expect(spans).toEqual([]);
  });

  it("puts blankets on the picked days only, keeping other marks", () => {
    const logDays = new Map([
      ["2026-09-01", mark({ unwell: true })],
      ["2026-09-03", mark({ pain: true })],
    ]);
    const out = pickPreview(pick("2026-09-03", { kind: "blanket" }), [], logDays).logDays;
    expect(out.get("2026-09-01")).toEqual(mark({}));
    expect(out.get("2026-09-02")).toEqual(mark({ unwell: true }));
    expect(out.get("2026-09-03")).toEqual(mark({ pain: true, unwell: true }));
  });

  it("puts plasters on the picked days only, keeping other marks", () => {
    const logDays = new Map([
      ["2026-09-01", mark({ pain: true })],
      ["2026-09-03", mark({ unwell: true })],
    ]);
    const out = pickPreview(pick("2026-09-03", { kind: "plaster" }), [], logDays).logDays;
    expect(out.get("2026-09-01")).toEqual(mark({}));
    expect(out.get("2026-09-02")).toEqual(mark({ pain: true }));
    expect(out.get("2026-09-03")).toEqual(mark({ pain: true, unwell: true }));
  });
});
