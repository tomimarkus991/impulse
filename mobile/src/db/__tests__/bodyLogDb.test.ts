import { describe, expect, it, jest } from "@jest/globals";
import { db } from "../../../app/_layout";
import {
  deleteBodyLog,
  loadBodyLogDates,
  loadBodyRows,
  loadUnwellLogs,
  loadUnwellOffer,
  loadDayLogs,
  loadOngoing,
  markGone,
  markGoneByDate,
  onBodyLogChange,
  reopenLog,
  saveBodyLog,
  saveUnwell,
} from "../bodyLog";
import { loadDayPain, saveDayPain } from "../pain";
import { eq } from "drizzle-orm";
import { bodyLogTable, painTable, presetsTable, workoutsTable } from "../schema";
import type { BodyLogDraft } from "../../workout/bodyLog";

// The app's database, swapped for an in-memory one with every migration run
jest.mock("../../../app/_layout", () => ({ db: require("../testing/memoryDb").memoryDb() }));
jest.mock("../../sync/upload", () => ({ markDataChanged: () => {} }));
jest.mock("../../notifications/bodyLogNotifications", () => ({
  rescheduleBodyLogReminders: () => {},
}));
jest.mock("expo-crypto", () => ({ randomUUID: () => require("crypto").randomUUID() }));

const back = { kind: "joint", part: "lower_back", side: null, score: 5 } as const;
const wrist = { kind: "joint", part: "wrist", side: "right", score: 3 } as const;
const draft = (extra: Partial<BodyLogDraft> = {}): BodyLogDraft => ({
  date: "2026-12-09",
  kind: "pain",
  spots: [back],
  cause: "lifting",
  note: "",
  status: "ongoing",
  lasted: null,
  ...extra,
});
const painRowsOf = (logId: string) =>
  db
    .select()
    .from(painTable)
    .all()
    .filter(r => r.logId === logId);

describe("body log db", () => {
  it("saves a log and loads it back with its spots", async () => {
    const id = saveBodyLog(draft({ date: "2026-11-01" }));
    const [found] = (await loadDayLogs("2026-11-01")).filter(l => l.log.id === id);
    expect(found.log).toMatchObject({ id, date: "2026-11-01", status: "ongoing" });
    expect(found.spots).toEqual([back]);
  });

  it("saves a massage with its type and intensity, its areas unscored and never ongoing", async () => {
    const traps = { kind: "muscle", part: "traps", side: null, score: 0 } as const;
    const id = saveBodyLog(
      draft({
        date: "2026-11-20",
        kind: "massage",
        spots: [traps],
        massageType: "deep_tissue",
        intensity: 4,
      })
    );
    const [found] = (await loadDayLogs("2026-11-20")).filter(l => l.log.id === id);
    expect(found.log).toMatchObject({ kind: "massage", massageType: "deep_tissue", intensity: 4 });
    expect(found.spots).toEqual([traps]);
    expect(painRowsOf(id).map(r => [r.reason, r.score])).toEqual([["massage", 0]]);
    expect((await loadOngoing()).map(l => l.log.id)).not.toContain(id);
    expect(await loadDayPain("2026-11-20", null)).toEqual([]);
  });

  it("replaces the rows when editing", async () => {
    const id = saveBodyLog(draft({ date: "2026-11-02", spots: [back, wrist] }));
    expect(painRowsOf(id)).toHaveLength(2);
    saveBodyLog(draft({ date: "2026-11-02" }), id);
    expect(painRowsOf(id)).toHaveLength(1);
    expect((await loadDayLogs("2026-11-02")).filter(l => l.log.id === id)).toHaveLength(1);
  });

  it("marks gone and drops it from ongoing", async () => {
    const id = saveBodyLog(draft({ date: "2026-11-03" }));
    expect((await loadOngoing()).map(l => l.log.id)).toContain(id);
    markGone(id, "hours", new Date(2026, 10, 5, 12));
    const [found] = (await loadDayLogs("2026-11-03")).filter(l => l.log.id === id);
    expect(found.log).toMatchObject({ status: "gone", lasted: "hours", goneOn: "2026-11-05" });
    expect((await loadOngoing()).map(l => l.log.id)).not.toContain(id);
  });

  it("It's gone on a log from before today saves at once, with how long it lasted", async () => {
    const id = saveBodyLog(draft({ date: "2026-11-12" }));
    expect(markGoneByDate(id, new Date(2026, 10, 22, 12))).toBe(true);
    const [found] = (await loadDayLogs("2026-11-12")).filter(l => l.log.id === id);
    expect(found.log).toMatchObject({ status: "gone", lasted: "days", goneOn: "2026-11-22" });
  });

  it("It's gone on the day a log started leaves it for the user to say how long", async () => {
    const id = saveBodyLog(draft({ date: "2026-11-13" }));
    expect(markGoneByDate(id, new Date(2026, 10, 13, 20))).toBe(false);
    const [found] = (await loadDayLogs("2026-11-13")).filter(l => l.log.id === id);
    expect(found.log.status).toBe("ongoing");
  });

  it("Undo after It's gone makes the log ongoing again, as it was", async () => {
    const id = saveBodyLog(draft({ date: "2026-11-10" }));
    markGone(id, "days", new Date(2026, 10, 20, 12));
    reopenLog(id);
    const [found] = (await loadDayLogs("2026-11-10")).filter(l => l.log.id === id);
    expect(found.log).toMatchObject({ status: "ongoing", lasted: null, goneOn: null });
  });

  it("doesn't overwrite a log that is already gone", async () => {
    const id = saveBodyLog(draft({ date: "2026-11-06", status: "gone", lasted: "day" }));
    markGone(id, "hours", new Date(2026, 10, 9, 12));
    const [found] = (await loadDayLogs("2026-11-06")).filter(l => l.log.id === id);
    expect(found.log).toMatchObject({ status: "gone", lasted: "day", goneOn: null });
  });

  it("sets goneOn to today when an edit marks an ongoing log gone", async () => {
    const id = saveBodyLog(draft({ date: "2026-11-07" }));
    saveBodyLog(
      draft({ date: "2026-11-07", status: "gone", lasted: "day" }),
      id,
      new Date(2026, 10, 9, 12)
    );
    const goneOn = async () =>
      (await loadDayLogs("2026-11-07")).find(l => l.log.id === id)!.log.goneOn;
    expect(await goneOn()).toBe("2026-11-09");
    // Edited again while gone: keeps the day it went
    saveBodyLog(
      draft({ date: "2026-11-07", status: "gone", lasted: "days" }),
      id,
      new Date(2026, 10, 12, 12)
    );
    expect(await goneOn()).toBe("2026-11-09");
  });

  it("leaves goneOn empty on a log created as gone", async () => {
    const id = saveBodyLog(draft({ date: "2026-11-08", status: "gone", lasted: "day" }));
    expect((await loadDayLogs("2026-11-08")).find(l => l.log.id === id)!.log.goneOn).toBeNull();
  });

  it("loads ongoing logs started before the day only", async () => {
    const before = saveBodyLog(draft({ date: "2026-10-01" }));
    const same = saveBodyLog(draft({ date: "2026-10-02" }));
    const gone = saveBodyLog(draft({ date: "2026-10-01", status: "gone", lasted: "day" }));
    const ids = (await loadOngoing("2026-10-02")).map(l => l.log.id);
    expect(ids).toContain(before);
    expect(ids).not.toContain(same);
    expect(ids).not.toContain(gone);
  });

  it("deletes the log and its pain rows", async () => {
    const id = saveBodyLog(draft({ date: "2026-11-04" }));
    deleteBodyLog(id);
    expect(painRowsOf(id)).toHaveLength(0);
    expect((await loadDayLogs("2026-11-04")).filter(l => l.log.id === id)).toHaveLength(0);
  });

  it("keeps log rows out of Log pain", async () => {
    const id = saveBodyLog(draft({ date: "2026-09-09" }));
    expect(await loadDayPain("2026-09-09", null)).toEqual([]);
    saveDayPain("2026-09-09", null, []);
    expect(painRowsOf(id)).toHaveLength(1);
  });

  it("lists the dates with a log", async () => {
    saveBodyLog(draft({ date: "2026-08-15" }));
    const dates = await loadBodyLogDates("2026-08-01", "2026-08-31");
    expect(dates.get("2026-08-15")).toEqual({ pain: true, massage: false, unwell: false });
    expect(dates.has("2026-09-09")).toBe(false);
  });

  it("marks massage days apart from pain days", async () => {
    saveBodyLog(draft({ date: "2026-08-20", kind: "massage", status: "gone", cause: null }));
    saveBodyLog(draft({ date: "2026-08-21", kind: "massage", status: "gone", cause: null }));
    saveBodyLog(draft({ date: "2026-08-21" }));
    const dates = await loadBodyLogDates("2026-08-01", "2026-08-31");
    expect(dates.get("2026-08-20")).toEqual({ pain: false, massage: true, unwell: false });
    expect(dates.get("2026-08-21")).toEqual({ pain: true, massage: true, unwell: false });
  });

  it("tells listeners after save, gone and delete", () => {
    const fn = jest.fn();
    const off = onBodyLogChange(fn);
    const id = saveBodyLog(draft({ date: "2026-07-01" }));
    markGone(id, null);
    deleteBodyLog(id);
    off();
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it("loads pain rows with their log and their workout's preset title", async () => {
    db.insert(presetsTable).values({ id: 41, title: "Pull", color: "#fff" }).run();
    db.insert(workoutsTable)
      .values({ id: "w-pull", status: "finished", startedAt: "2026-06-01T10:00:00Z", presetId: 41 })
      .run();
    db.insert(painTable)
      .values({
        id: "p-set",
        date: "2026-06-01",
        kind: "joint",
        part: "elbow",
        side: "left",
        score: 4,
        setId: "s1",
        workoutId: "w-pull",
      })
      .run();
    const logId = saveBodyLog(draft({ date: "2026-06-02", status: "gone", lasted: "hours" }));
    const rows = (await loadBodyRows("2026-06-01")).filter(r => r.date <= "2026-06-02");
    expect(rows).toContainEqual(
      expect.objectContaining({ setId: "s1", workoutTitle: "Pull", score: 4, logId: null })
    );
    expect(rows).toContainEqual(
      expect.objectContaining({
        logId,
        logStatus: "gone",
        logLasted: "hours",
        cause: "lifting",
        workoutTitle: null,
      })
    );
    expect(await loadBodyRows("2026-06-03")).not.toContainEqual(
      expect.objectContaining({ setId: "s1" })
    );
  });

  it("loads an ongoing log's rows from before `from`", async () => {
    const ongoing = saveBodyLog(draft({ date: "2026-01-05" }));
    const gone = saveBodyLog(draft({ date: "2026-01-05", status: "gone", lasted: "day" }));
    const ids = (await loadBodyRows("2026-05-01")).map(r => r.logId);
    expect(ids).toContain(ongoing);
    expect(ids).not.toContain(gone);
  });

  it("updates the ongoing Unwell log instead of adding a second", async () => {
    const now = new Date(2026, 6, 12, 9);
    const first = saveUnwell({ date: "2026-07-11", severity: "a_bit_off", status: "ongoing" }, now);
    const second = saveUnwell({ date: "2026-07-10", severity: "sick", status: "gone" }, now);
    expect(second).toBe(first);
    const logs = (await loadUnwellLogs()).filter(l => l.id === first);
    expect(logs).toEqual([
      { id: first, date: "2026-07-10", status: "gone", goneOn: "2026-07-12", severity: "sick" },
    ]);
    expect(painRowsOf(first)).toEqual([]);
    // Gone now, so the next one is a new log
    const third = saveUnwell({ date: "2026-07-12", severity: "sick", status: "ongoing" }, now);
    expect(third).not.toBe(first);
    deleteBodyLog(first);
    deleteBodyLog(third);
  });

  it("marks every day of an Unwell period with the blanket, until the picked end", async () => {
    const id = saveUnwell({
      date: "2026-08-03",
      severity: "sick",
      status: "gone",
      goneOn: "2026-08-06",
    });
    const dates = await loadBodyLogDates("2026-08-01", "2026-08-31");
    expect([...dates].filter(([, m]) => m.unwell).map(([d]) => d)).toEqual([
      "2026-08-03",
      "2026-08-04",
      "2026-08-05",
      "2026-08-06",
    ]);
    deleteBodyLog(id);
  });

  it("ends an ongoing Unwell log on the picked day, not today", () => {
    const now = new Date(2026, 11, 13, 9);
    const id = saveUnwell({ date: "2026-08-03", severity: "sick", status: "ongoing" }, now);
    saveUnwell({ date: "2026-08-03", severity: "sick", status: "gone", goneOn: "2026-08-06" }, now);
    const [log] = db.select().from(bodyLogTable).where(eq(bodyLogTable.id, id)).all();
    expect(log.goneOn).toBe("2026-08-06");
    deleteBodyLog(id);
  });

  it("marks the day an Unwell log starts with the blanket only", async () => {
    const id = saveUnwell({ date: "2026-06-05", severity: "sick", status: "gone" });
    const dates = await loadBodyLogDates("2026-06-01", "2026-06-30");
    expect(dates.get("2026-06-05")).toEqual({ pain: false, massage: false, unwell: true });
    deleteBodyLog(id);
  });

  it("offers a lighter workout from an ongoing Unwell log", async () => {
    const now = new Date(2026, 5, 20, 9);
    const id = saveUnwell({ date: "2026-06-19", severity: "a_bit_off", status: "ongoing" }, now);
    expect((await loadUnwellOffer("w-now", now))?.offered[0]).toBe("minimum");
    deleteBodyLog(id);
  });
});
