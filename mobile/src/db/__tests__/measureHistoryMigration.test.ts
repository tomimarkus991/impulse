import { describe, expect, it } from "@jest/globals";
import Database from "better-sqlite3";
import fs from "fs";
import path from "path";

const DIR = path.join(__dirname, "../../drizzle");
const LAST = "0065_measure_history";

const run = (db: Database.Database, tag: string) => {
  const sql = fs.readFileSync(path.join(DIR, `${tag}.sql`), "utf8");
  for (const stmt of sql.split("--> statement-breakpoint")) if (stmt.trim()) db.exec(stmt);
};

/** Every migration before 0065, then `before` (the phone's data), then 0065 */
const migrate = (before: (db: Database.Database) => void) => {
  const db = new Database(":memory:");
  const { entries } = JSON.parse(fs.readFileSync(path.join(DIR, "meta/_journal.json"), "utf8")) as {
    entries: { tag: string }[];
  };
  for (const { tag } of entries) if (tag !== LAST) run(db, tag);
  before(db);
  run(db, LAST);
  return db;
};

const count = (db: Database.Database, table: string) =>
  (db.prepare(`SELECT count(*) AS n FROM ${table}`).get() as { n: number }).n;

const notionWorkout = (db: Database.Database) =>
  db
    .prepare(
      "INSERT INTO workout (id, status, startedAt, source) VALUES ('w1', 'finished', '2025-03-01T10:00:00.000Z', 'notion')"
    )
    .run();

describe("0065 measure history", () => {
  it("adds the old measurements to a database with Notion workouts", () => {
    const db = migrate(notionWorkout);
    expect(count(db, "measurement_session")).toBe(5);
    expect(count(db, "measurement")).toBe(32);
    expect(count(db, "weigh_in")).toBe(31);
    const arm = db
      .prepare(
        "SELECT m.side, m.cm FROM measurement m JOIN measurement_session s ON s.id = m.sessionId WHERE s.at LIKE '2026-07-16%' AND m.site = 'upperArmFlexed' ORDER BY m.side"
      )
      .all();
    expect(arm).toEqual([
      { side: "left", cm: 37 },
      { side: "right", cm: 37.5 },
    ]);
  });

  it("adds nothing to anyone else's database", () => {
    const db = migrate(() => {});
    expect(count(db, "measurement_session")).toBe(0);
    expect(count(db, "weigh_in")).toBe(0);
  });

  it("keeps a day that already has a session or a weigh-in", () => {
    const db = migrate(d => {
      notionWorkout(d);
      d.prepare(
        "INSERT INTO measurement_session (id, at, pumped) VALUES ('own', '2026-12-01T10:00:00.000Z', 0)"
      ).run();
      d.prepare(
        "INSERT INTO weigh_in (id, at, kg, source) VALUES ('own-w', '2026-07-23T07:00:00.000Z', 81, 'quick')"
      ).run();
    });
    // 1 Dec's session and its weigh-in stay out; so does 23 Jul's weigh-in
    expect(count(db, "measurement_session")).toBe(5);
    expect(count(db, "weigh_in")).toBe(1 + 31 - 2);
    expect(db.prepare("SELECT kg FROM weigh_in WHERE at LIKE '2026-07-23%'").all()).toEqual([
      { kg: 81 },
    ]);
  });
});
