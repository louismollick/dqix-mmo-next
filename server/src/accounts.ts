import { Database } from "bun:sqlite";
import { createHash, randomBytes } from "node:crypto";
import { readCollection, recordMaps } from "./collection.ts";
import { storable, summarize } from "./save.ts";

const digest = (token: string) => createHash("sha256").update(token).digest("hex");
const secret = () => randomBytes(24).toString("base64url");
export const SESSION_SECONDS = 7 * 86400;

export function externalDatabase(db: Database) {
  return !!db.query("SELECT 1 FROM sqlite_schema WHERE type='table' AND name='external_login'").get();
}

export function openDatabase(
  path: string,
  mode: "live" | "external" | "prepare-copy" | "upgrade-copy" = "live",
) {
  const db = new Database(path, { create: true, strict: true });
  const legacy = db.query("SELECT 1 FROM pragma_table_info('games') WHERE name='state'").get();
  // Dropping the old column in place would break rollback even if the new
  // server then refused to resume a checkpoint from the previous build.
  if (legacy && mode !== "upgrade-copy") {
    db.close();
    throw new Error("Old checkpoint layout. Run upgrade prepare on the previous build first.");
  }
  if (mode !== "upgrade-copy" && db.query("SELECT 1 FROM sqlite_schema WHERE name='transfer'").get()) {
    db.close();
    throw new Error("Unfinished upgrade. Never serve a staging database.");
  }
  if (mode === "external" || mode === "live") {
    try {
      // Unmarked existing databases belong to the local preview. Only a
      // new, empty database may be initialized for an external provider.
      db.transaction(() => {
        if (mode === "external" && !db.query("SELECT 1 FROM sqlite_schema").get())
          db.exec("CREATE TABLE external_login (enabled INTEGER PRIMARY KEY)");
        if (externalDatabase(db) !== (mode === "external"))
          throw new Error("Wrong sign-in mode for database");
      }).immediate();
    } catch (error) {
      db.close();
      throw error;
    }
  }
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS accounts (id TEXT PRIMARY KEY, code TEXT UNIQUE NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, account TEXT REFERENCES accounts, expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS heroes (
      id TEXT PRIMARY KEY, account TEXT REFERENCES accounts, updated INTEGER NOT NULL,
      save BLOB, backup BLOB, deleted INTEGER
    );
    CREATE TABLE IF NOT EXISTS maps (
      key TEXT PRIMARY KEY, entry TEXT NOT NULL, seen INTEGER NOT NULL, found TEXT,
      discoverer TEXT, owner TEXT REFERENCES heroes, discovered INTEGER
    );
    CREATE TABLE IF NOT EXISTS fresh (
      key TEXT REFERENCES maps, hero TEXT REFERENCES heroes, PRIMARY KEY(key,hero)
    );
    CREATE TABLE IF NOT EXISTS clears (
      key TEXT REFERENCES maps, hero TEXT REFERENCES heroes, name TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY(key,hero)
    );
    CREATE TABLE IF NOT EXISTS games (
      hero TEXT PRIMARY KEY REFERENCES heroes, version TEXT NOT NULL, frame INTEGER NOT NULL,
      checkpoint INTEGER NOT NULL, held TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS snapshots (
      hero TEXT PRIMARY KEY REFERENCES games ON DELETE CASCADE, state BLOB NOT NULL
    );
    CREATE TABLE IF NOT EXISTS snapshot_parts (
      hero TEXT NOT NULL REFERENCES games ON DELETE CASCADE, part INTEGER NOT NULL, data BLOB NOT NULL,
      PRIMARY KEY(hero,part)
    );
    CREATE TABLE IF NOT EXISTS canvassed (
      hero TEXT REFERENCES heroes, player BLOB NOT NULL, PRIMARY KEY(hero,player)
    );
    CREATE TABLE IF NOT EXISTS portable (
      hero TEXT PRIMARY KEY REFERENCES games ON DELETE CASCADE, frame INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS visits (
      host TEXT PRIMARY KEY REFERENCES games, records BLOB NOT NULL, departing INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS seats (
      hero TEXT PRIMARY KEY REFERENCES games, host TEXT NOT NULL REFERENCES visits ON DELETE CASCADE,
      slot INTEGER NOT NULL CHECK (slot BETWEEN 0 AND 3), home BLOB, UNIQUE(host,slot)
    );
    CREATE TABLE IF NOT EXISTS profiles (
      hero TEXT PRIMARY KEY REFERENCES games, name TEXT NOT NULL, level INTEGER NOT NULL,
      vocation INTEGER NOT NULL, updated INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS backgrounds (
      hero TEXT PRIMARY KEY REFERENCES games, picture BLOB NOT NULL
    );
    CREATE TABLE IF NOT EXISTS inputs (
      hero TEXT REFERENCES games, frame INTEGER, pressed TEXT NOT NULL, PRIMARY KEY(hero, frame)
    );
  `);
  // Updating the frame counter in a row containing a full snapshot made
  // SQLite process megabytes per player per tick, even on an idle field.
  if (legacy) {
    db.transaction(() => {
      db.exec("INSERT INTO snapshots SELECT hero,state FROM games; ALTER TABLE games DROP COLUMN state");
    })();
  }
  return db;
}

export class Accounts {
  constructor(readonly db: Database) {}

  /** Preview accounts are provisioned locally. Only the operator sees the sign-in code. */
  provision(save?: Uint8Array) {
    if (save && (!storable(save, null) || !summarize(save))) throw new Error("invalid save");
    const id = crypto.randomUUID();
    const code = secret();
    this.db.transaction(() => {
      this.db.query("INSERT INTO accounts VALUES (?, ?)").run(id, digest(code));
      if (save) this.create(id, save);
    })();
    return { id, code };
  }

  signIn(code: string) {
    const account = this.db
      .query<{ id: string }, [string]>("SELECT id FROM accounts WHERE code=?")
      .get(digest(code));
    if (!account) return;
    return this.#session(account.id);
  }

  // Never link accounts by display name or email. The prefix also puts
  // identities outside the namespace of local preview code digests.
  identify(issuer: string, subject: string) {
    const identity = `oidc:${digest(JSON.stringify([issuer, subject]))}`;
    return this.db.transaction(() => {
      this.db
        .query("INSERT INTO accounts VALUES (?,?) ON CONFLICT(code) DO NOTHING")
        .run(crypto.randomUUID(), identity);
      const account = this.db
        .query<{ id: string }, [string]>("SELECT id FROM accounts WHERE code=?")
        .get(identity);
      if (!account) throw new Error("Account unavailable");
      return this.#session(account.id);
    })();
  }

  #session(id: string) {
    const token = secret();
    this.db.query("DELETE FROM sessions WHERE expires <= ?").run(Date.now());
    this.db
      .query("INSERT INTO sessions VALUES (?, ?, ?)")
      .run(digest(token), id, Date.now() + SESSION_SECONDS * 1000);
    return token;
  }

  authenticate(token: string) {
    return this.db
      .query<{ account: string }, [string, number]>(
        "SELECT account FROM sessions WHERE token=? AND expires>?",
      )
      .get(digest(token), Date.now())?.account;
  }

  signOut(token: string) {
    this.db.query("DELETE FROM sessions WHERE token=?").run(digest(token));
  }

  list(account: string) {
    return this.db
      .query<
        {
          id: string;
          updated: number;
          save: Uint8Array | null;
          name: string | null;
          level: number;
          vocation: number;
        },
        [string]
      >(
        `SELECT h.id,coalesce(p.updated,h.updated) AS updated,h.save,p.name,p.level,p.vocation
          FROM heroes h LEFT JOIN profiles p ON h.id=p.hero
          WHERE h.account=? AND h.deleted IS NULL ORDER BY updated DESC`,
      )
      .all(account)
      .map(({ id, updated, save, name, level, vocation }) => ({
        id,
        updated,
        downloadable: !!save,
        title: save ? (readCollection(save)?.titles[0] ?? null) : null,
        summary: name ? { name, level, vocation } : save && summarize(save),
      }));
  }

  create(account: string, save?: Uint8Array) {
    const id = crypto.randomUUID();
    return this.db.transaction(() => {
      const result = this.db
        .query(`INSERT INTO heroes (id,account,updated,save)
      SELECT ?,?,?,? WHERE (SELECT COUNT(*) FROM heroes WHERE account=? AND deleted IS NULL)<4`)
        .run(id, account, Date.now(), save ?? null, account);
      if (!result.changes) return;
      if (save) recordMaps(this.db, id, save);
      return { id };
    })();
  }

  hero(account: string, id: string) {
    return this.db
      .query<{ save: Uint8Array | null }, [string, string]>(
        "SELECT save FROM heroes WHERE id=? AND account=? AND deleted IS NULL",
      )
      .get(id, account);
  }

  remove(account: string, id: string) {
    return this.db
      .query(
        "UPDATE heroes SET deleted=? WHERE id=? AND account=? AND deleted IS NULL AND NOT EXISTS (SELECT 1 FROM seats WHERE hero=heroes.id)",
      )
      .run(Date.now(), id, account).changes;
  }
}
