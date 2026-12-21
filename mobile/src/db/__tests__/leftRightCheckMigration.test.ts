import { describe, expect, it } from "@jest/globals";
import Database from "better-sqlite3";
import fs from "fs";
import path from "path";
import seed from "../seed/exercises.json";

const DIR = path.join(__dirname, "../../drizzle");

const run = (db: Database.Database, tag: string) => {
  const sql = fs.readFileSync(path.join(DIR, `${tag}.sql`), "utf8");
  for (const stmt of sql.split("--> statement-breakpoint")) if (stmt.trim()) db.exec(stmt);
};

/** Every migration before `last`, then `before` (the phone's data), then `last` */
const migrate = (last: string, before: (db: Database.Database) => void) => {
  const db = new Database(":memory:");
  const { entries } = JSON.parse(fs.readFileSync(path.join(DIR, "meta/_journal.json"), "utf8")) as {
    entries: { tag: string }[];
  };
  for (const { tag } of entries.slice(
    0,
    entries.findIndex(e => e.tag === last)
  ))
    run(db, tag);
  before(db);
  run(db, last);
  return db;
};

/** The ids of `last`'s UPDATE that sets `perSide` to `to`, none when it has no such UPDATE */
const idsSetTo = (last: string, to: 0 | 1) => {
  const sql = fs.readFileSync(path.join(DIR, `${last}.sql`), "utf8");
  const stmt = sql
    .split("--> statement-breakpoint")
    .find(s => s.includes(`SET \`perSide\` = ${to} WHERE \`perSide\` = ${1 - to}`));
  return stmt ? [...stmt.matchAll(/'([0-9a-f-]{36})'/g)].map(m => m[1]) : [];
};

const insert = (db: Database.Database, id: string, perSide: 0 | 1) =>
  db
    .prepare(
      "INSERT INTO exercise (id, name, kind, perSide, pattern) VALUES (?, 'x', 'reps', ?, 'other')"
    )
    .run(id, perSide);

const perSideOf = (db: Database.Database, id: string) =>
  (db.prepare("SELECT perSide FROM exercise WHERE id = ?").get(id) as { perSide: number }).perSide;

const PASSES = [
  "0066_left_right_check",
  "0069_left_right_recheck",
  "0070_knee_hugs_per_side",
  "0071_left_right_third_pass",
];

describe.each(PASSES)("%s", LAST => {
  const nowPerSide = idsSetTo(LAST, 1);
  const noLongerPerSide = idsSetTo(LAST, 0);

  it("flips a library row still at its old value, both ways", () => {
    const [on] = nowPerSide;
    const [off] = noLongerPerSide;
    const db = migrate(LAST, d => {
      insert(d, on, 0);
      if (off) insert(d, off, 1);
    });
    expect(perSideOf(db, on)).toBe(1);
    if (off) expect(perSideOf(db, off)).toBe(0);
  });

  it("keeps a row the user already changed, and leaves other exercises alone", () => {
    const [on] = nowPerSide;
    const [off] = noLongerPerSide;
    const db = migrate(LAST, d => {
      insert(d, on, 1);
      if (off) insert(d, off, 0);
      insert(d, "own-exercise", 1);
    });
    expect(perSideOf(db, on)).toBe(1);
    if (off) expect(perSideOf(db, off)).toBe(0);
    expect(perSideOf(db, "own-exercise")).toBe(1);
  });

  it("is fine when the library exercise was deleted", () => {
    const db = migrate(LAST, () => {});
    expect(db.prepare("SELECT count(*) AS n FROM exercise").get()).toEqual({ n: 0 });
  });

  it("matches exercises.json: every migrated id has its new value, and no id is in both", () => {
    const library = new Map(seed.map(e => [e.id, e.perSide]));
    expect(nowPerSide.length + noLongerPerSide.length).toBeGreaterThan(0);
    for (const id of nowPerSide) expect([id, library.get(id)]).toEqual([id, true]);
    for (const id of noLongerPerSide) expect([id, library.get(id)]).toEqual([id, false]);
    expect(nowPerSide.filter(id => noLongerPerSide.includes(id))).toEqual([]);
  });
});
