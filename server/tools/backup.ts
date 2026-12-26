import { Database } from "bun:sqlite";
import { chmodSync, mkdirSync, renameSync, rmSync } from "node:fs";
import { join } from "node:path";
import { readSnapshot } from "../src/checkpoint.ts";

function verify(db: Database) {
  if (
    db.query("PRAGMA foreign_key_check").get() ||
    db.query<{ integrity_check: string }, []>("PRAGMA integrity_check").get()?.integrity_check !== "ok"
  )
    throw new Error("Invalid copy");
  // SQLite cannot detect a missing part or a stale but valid compressed block.
  const active = db
    .query<{ hero: string; valid: number }, []>(
      "SELECT hero,frame>=checkpoint AS valid FROM games JOIN heroes ON id=hero WHERE deleted IS NULL",
    )
    .all();
  for (const { hero, valid } of active) {
    try {
      if (!valid || !readSnapshot(db, hero).length) throw Error("Invalid state");
    } catch (cause) {
      throw new Error("Missing or invalid checkpoint", { cause });
    }
  }
  if (
    db
      .query(`SELECT 1 FROM visits v WHERE NOT EXISTS (
        SELECT 1 FROM seats s JOIN heroes h ON h.id=s.hero
        WHERE s.host=v.host AND s.hero=v.host AND s.slot=0 AND h.deleted IS NULL)
      OR (v.departing=0 AND NOT EXISTS (SELECT 1 FROM seats WHERE host=v.host AND slot<>0))
      OR EXISTS (SELECT 1 FROM seats WHERE host=v.host AND slot<>0 AND coalesce(length(home),0)=0)
      LIMIT 1`)
      .get()
  )
    throw new Error("Missing Visit seat or guest home");
}

// VACUUM INTO includes committed WAL pages in a consistent read transaction.
// Only publish a closed database in a new private directory.
export async function copyDatabase<T>(
  source: string,
  directory: string,
  name: string,
  change?: (path: string) => Promise<T>,
) {
  const original = new Database(source, { readonly: true, strict: true });
  const revision = () =>
    original.query<{ data_version: number }, []>("PRAGMA data_version").get()?.data_version;
  try {
    mkdirSync(directory, { mode: 0o700 });
    try {
      const file = join(directory, "working.sqlite");
      const before = revision();
      original.query("VACUUM INTO ?").run(file);
      chmodSync(file, 0o600);
      const result = await change?.(file);
      const db = new Database(file, { strict: true });
      try {
        verify(db);
        if (!change && db.query("SELECT 1 FROM sqlite_schema WHERE name='transfer'").get())
          throw new Error("Unfinished upgrade");
        db.exec("PRAGMA wal_checkpoint(TRUNCATE); PRAGMA journal_mode=DELETE");
      } finally {
        db.close();
      }
      if (change && revision() !== before) throw new Error("Source changed during upgrade");
      const path = join(directory, name);
      renameSync(file, path);
      return { path, result };
    } catch (error) {
      rmSync(directory, { recursive: true, force: true });
      throw error;
    }
  } finally {
    original.close();
  }
}

export function backup(source: string, directory: string) {
  return copyDatabase(source, directory, "preview.sqlite");
}

if (import.meta.main) {
  const [source, directory] = process.argv.slice(2);
  if (!source || !directory) throw new Error("Usage: backup.ts SOURCE_DB NEW_DIRECTORY");
  console.log((await backup(source, directory)).path);
}
