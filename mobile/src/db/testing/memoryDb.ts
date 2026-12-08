import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import fs from "fs";
import path from "path";
import type { db as appDb } from "../../../app/_layout";

/**
 * A fresh in-memory database with every migration run, for tests of the db layer. Use it as
 * app/_layout's `db` in a jest.mock factory. Node only (better-sqlite3), never in the app.
 */
export const memoryDb = (): typeof appDb => {
  const sqlite = new Database(":memory:");
  const dir = path.join(__dirname, "../../drizzle");
  const journal = JSON.parse(fs.readFileSync(path.join(dir, "meta/_journal.json"), "utf8")) as {
    entries: { tag: string }[];
  };
  for (const { tag } of journal.entries) {
    const sql = fs.readFileSync(path.join(dir, `${tag}.sql`), "utf8");
    for (const stmt of sql.split("--> statement-breakpoint")) if (stmt.trim()) sqlite.exec(stmt);
  }
  return drizzle(sqlite) as unknown as typeof appDb;
};
