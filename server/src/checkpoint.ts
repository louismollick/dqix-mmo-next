import type { Database } from "bun:sqlite";

// Four 16 KiB memory pages and their addresses. A checkpoint always has
// all its own parts. No dependency on another Hero or an earlier save.
const PART = 4 * (0x4000 + 4);
const TAG = Buffer.from("parts1");
const HASH = 32;

function fingerprint(bytes: Uint8Array) {
  return new Bun.CryptoHasher("sha256").update(bytes).digest();
}

function snapshotIndex(db: Database, hero: string) {
  return db.query<{ state: Uint8Array }, [string]>("SELECT state FROM snapshots WHERE hero=?").get(hero)
    ?.state;
}

function multipart(state: Uint8Array) {
  return Buffer.compare(state.subarray(0, TAG.length), TAG) === 0;
}

export function readSnapshot(db: Database, hero: string) {
  return db.transaction(() => {
    const index = snapshotIndex(db, hero);
    if (!index) throw Error("Missing game snapshot");
    // Retained releases use a single zstd frame.
    if (!multipart(index)) return Bun.zstdDecompressSync(index);
    const rows = db
      .query<{ part: number; data: Uint8Array }, [string]>(
        "SELECT part,data FROM snapshot_parts WHERE hero=? ORDER BY part",
      )
      .all(hero);
    if (!rows.length || index.length !== TAG.length + HASH * rows.length)
      throw Error("Incomplete game snapshot");
    return Buffer.concat(
      rows.map(({ part, data }, i) => {
        const bytes = Bun.zstdDecompressSync(data);
        const at = TAG.length + i * HASH;
        if (part !== i || Buffer.compare(index.subarray(at, at + HASH), fingerprint(bytes)))
          throw Error("Damaged game snapshot");
        return bytes;
      }),
    );
  })();
}

// The caller commits the new frame, checkpoint and input journal together.
// Compare with the last committed index even after an outer rollback.
export function writeSnapshot(db: Database, hero: string, state: Uint8Array) {
  if (!db.inTransaction || !state.length) throw Error("Invalid checkpoint write");
  const old = snapshotIndex(db, hero);
  // Never reuse an index after a part was lost. This covering query
  // checks the sequence without pulling the compressed pages into RAM.
  const length = old && multipart(old) ? (old.length - TAG.length) / HASH : 0;
  const previous =
    length &&
    db
      .query<{ n: number }, [string, number]>(
        "SELECT count(*) AS n FROM snapshot_parts WHERE hero=? AND part>=0 AND part<?",
      )
      .get(hero, length)?.n === length
      ? old
      : undefined;
  const count = Math.ceil(state.length / PART);
  const index = Buffer.alloc(TAG.length + HASH * count);
  index.set(TAG);
  const put = db.query("INSERT OR REPLACE INTO snapshot_parts VALUES(?,?,?)");
  for (let part = 0; part < count; part++) {
    const bytes = state.subarray(part * PART, (part + 1) * PART);
    const hash = fingerprint(bytes);
    const at = TAG.length + part * HASH;
    index.set(hash, at);
    if (!previous || Buffer.compare(previous.subarray(at, at + HASH), hash))
      put.run(hero, part, Bun.zstdCompressSync(bytes, { level: 1 }));
  }
  db.query("DELETE FROM snapshot_parts WHERE hero=? AND part>=?").run(hero, count);
  db.query("INSERT OR REPLACE INTO snapshots VALUES(?,?)").run(hero, index);
}
