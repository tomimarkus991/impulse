import { describe, expect, it } from "@jest/globals";
import { buildBodyLogReminders, reminderOffsets } from "../bodyLogReminders";

const T = { hour: 10, minute: 0 };
const log = (id: string, date: string, part: string, score = 5, extra = {}) => ({
  log: {
    id,
    date,
    kind: "pain",
    cause: "joint_crack",
    note: null,
    status: "ongoing",
    lasted: null,
    goneOn: null,
    massageType: null,
    intensity: null,
    severity: null,
    ...extra,
  },
  spots: [{ kind: "joint" as const, part: part as any, side: null, score }],
});

describe("reminderOffsets", () => {
  it("is day 1, 3, 7, then weekly", () => {
    expect(reminderOffsets(30)).toEqual([1, 3, 7, 14, 21, 28]);
  });
});

describe("buildBodyLogReminders", () => {
  const now = new Date(2026, 11, 9, 12); // the log's own day, after 10:00
  it("schedules day 1, 3, 7, 14… at 10:00 within 30 days", () => {
    const r = buildBodyLogReminders([log("a", "2026-12-09", "lower_back")], now, T);
    expect(r.map(x => [x.date.getDate(), x.date.getHours()])).toEqual([
      [10, 10],
      [12, 10],
      [16, 10],
      [23, 10],
      [30, 10],
      [6, 10],
    ]);
    expect(r[0]).toMatchObject({
      title: "Is your lower back still sore?",
      body: "Lower back 5 since yesterday · cracked a joint",
      logId: "a",
    });
    expect(r[1].body).toBe("Lower back 5 since 9 Dec · cracked a joint");
  });
  it("merges logs due the same day into one, naming up to two spots", () => {
    const r = buildBodyLogReminders(
      [
        log("a", "2026-12-08", "lower_back"),
        log("b", "2026-12-08", "wrist"),
        log("c", "2026-12-08", "knee"),
      ],
      now,
      T
    );
    expect(r[0]).toMatchObject({
      title: "Lower back, wrist +1 still sore?",
      body: "3 things still logged as there",
      logId: "a",
    });
  });
  it("names every log still there on a day, and closes the oldest", () => {
    const r = buildBodyLogReminders(
      [log("a", "2026-12-01", "lower_back"), log("b", "2026-12-03", "wrist")],
      new Date(2026, 11, 5, 12),
      T
    );
    // 6 Dec is day 3 for b only; a is still there too
    const sixth = r.find(x => x.date.getDate() === 6)!;
    expect(sixth).toMatchObject({
      title: "Lower back and wrist still sore?",
      body: "2 things still logged as there",
      logId: "a",
    });
  });
  it("leaves out a log that starts on the reminder's day or later", () => {
    const r = buildBodyLogReminders(
      [log("a", "2026-12-08", "lower_back"), log("b", "2026-12-11", "wrist")],
      now,
      T
    );
    // 11 Dec is day 3 for a; b starts that day
    expect(r[0]).toMatchObject({ title: "Is your lower back still sore?", logId: "a" });
  });
  it("skips times already past and gone logs", () => {
    const r = buildBodyLogReminders(
      [log("a", "2026-12-08", "lower_back"), log("g", "2026-12-08", "knee", 5, { status: "gone" })],
      new Date(2026, 11, 9, 11),
      T
    );
    expect(r[0].date.getDate()).toBe(11); // day 1 (9 Dec 10:00) has passed
    expect(r.every(x => x.logId === "a")).toBe(true);
  });
  it("words a feels-off log without a score", () => {
    const off = log("o", "2026-12-09", "wrist", 0, { kind: "off", cause: null });
    expect(buildBodyLogReminders([off], now, T)[0]).toMatchObject({
      title: "Does your wrist still feel off?",
      body: "Wrist since yesterday",
    });
  });
});
