import { expect, test } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Accounts, openDatabase } from "../src/accounts.ts";
import { readSnapshot, writeSnapshot } from "../src/checkpoint.ts";
import { backup } from "../tools/backup.ts";

function fixture(path = ":memory:") {
  const db = openDatabase(path);
  const accounts = new Accounts(db);
  const hero = accounts.create(accounts.provision().id)?.id;
  if (!hero) throw Error("Missing Hero");
  db.query("INSERT INTO games VALUES (?,'test',0,0,'')").run(hero);
  const save = db.transaction((bytes: Uint8Array) => writeSnapshot(db, hero, bytes));
  const read = () => readSnapshot(db, hero);
  return { db, hero, save, read };
}

test("a legacy checkpoint converts on write and an aborted replacement keeps every prior part", () => {
  const { db, hero, save, read } = fixture();
  try {
    const original = new Uint8Array(180000).fill(5);
    db.query("INSERT INTO snapshots VALUES (?,?)").run(hero, Bun.zstdCompressSync(original));
    expect(Buffer.compare(read(), original)).toBe(0);
    expect(() => writeSnapshot(db, hero, original)).toThrow("Invalid checkpoint write");
    save(original);
    const changed = original.slice();
    changed[89000] = 9;
    // Unchanged parts should never be rewritten, even for an identical retry.
    db.exec(`CREATE TEMP TRIGGER untouched BEFORE INSERT ON snapshot_parts WHEN new.part<>1
      BEGIN SELECT RAISE(ABORT,'unchanged part'); END`);
    expect(() =>
      db.transaction(() => {
        save(changed);
        expect(Buffer.compare(read(), changed)).toBe(0);
        throw Error("late commit failure");
      })(),
    ).toThrow("late commit failure");
    expect(Buffer.compare(read(), original)).toBe(0);
    save(changed);
    save(changed);
    expect(Buffer.compare(read(), changed)).toBe(0);
    db.exec("DROP TRIGGER untouched");
    const small = changed.subarray(0, 7);
    save(small);
    expect(Buffer.compare(read(), small)).toBe(0);
    save(original);
    expect(Buffer.compare(read(), original)).toBe(0);
    db.exec("DELETE FROM games");
    expect(db.query("SELECT 1 FROM snapshot_parts").get()).toBeNull();
  } finally {
    db.close();
  }
});

test("incomplete or stale parts prevent recovery and never publish a backup", async () => {
  const root = mkdtempSync(join(tmpdir(), "parts-"));
  const path = join(root, "db");
  const target = join(root, "backup");
  const { db, save, read } = fixture(path);
  try {
    const original = new Uint8Array(155000).fill(4);
    save(original);
    db.query("UPDATE snapshot_parts SET data=? WHERE part=1").run(
      Bun.zstdCompressSync(original.subarray(0, 27)),
    );
    expect(read).toThrow("Damaged game snapshot");
    await expect(backup(path, target)).rejects.toThrow("invalid checkpoint");
    expect(existsSync(target)).toBe(false);
    db.exec("DELETE FROM snapshot_parts WHERE part=1");
    expect(read).toThrow("Incomplete game snapshot");
    await expect(backup(path, target)).rejects.toThrow("invalid checkpoint");
    expect(existsSync(target)).toBe(false);
    // A live console still has complete state and can repair a lost part.
    save(original);
    expect(Buffer.compare(read(), original)).toBe(0);
    expect(existsSync((await backup(path, target)).path)).toBe(true);
  } finally {
    db.close();
    rmSync(root, { recursive: true, force: true });
  }
});

test("invalid backups never publish a partial restore or overwrite an existing destination", async () => {
  const root = mkdtempSync(join(tmpdir(), "backup-"));
  const file = join(root, "source.sqlite");
  const target = join(root, "restored");
  const db = openDatabase(file);
  try {
    const accounts = new Accounts(db);
    const hero = accounts.create(accounts.provision().id);
    if (!hero) throw new Error("No Hero");
    db.query("INSERT INTO games VALUES (?,'test',0,0,'')").run(hero.id);
    await expect(backup(file, target)).rejects.toThrow("checkpoint");
    expect(existsSync(target)).toBe(false);
    db.exec("DELETE FROM games");
    const result = await backup(file, target);
    const prior = readFileSync(result.path);
    await expect(backup(file, target)).rejects.toThrow();
    expect(readFileSync(result.path)).toEqual(prior);
  } finally {
    db.close();
    rmSync(root, { recursive: true });
  }
});
