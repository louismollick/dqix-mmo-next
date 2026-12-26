import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { Rom } from "@dqix/rom/rom";
import { rollGrotto, treasureTables } from "@dqix/rom/treasure";
import { Accounts, openDatabase } from "../src/accounts.ts";
import { announcement, readCollection, recordProgress, registry } from "../src/collection.ts";
import type { Console } from "../src/console.ts";
import { Game } from "../src/game.ts";
import { crc32, SLOT } from "../src/save.ts";

const ann = [18, 57, 57];
function entry(state: number, quality = 2, seed = 50, legacyLevel = 0) {
  const map = Buffer.alloc(28);
  map[0] = state | (legacyLevel ? 16 : 8);
  if (state !== 1) map.set(ann, 1);
  map[21] = 11;
  map[23] = quality;
  map[24] = legacyLevel;
  map.writeUInt16LE(seed, 26);
  return map;
}

function save(...maps: Buffer[]) {
  const b = Buffer.alloc(SLOT * 2);
  b[21] = 1;
  b.set(ann, 136 + 320);
  b[24204] = maps.length;
  for (const [i, map] of maps.entries()) b.set(map, 24206 + i * 28);
  b.writeUInt32LE(crc32(b.subarray(20, 36)), 16);
  b.writeUInt32LE(crc32(b.subarray(40, 132)), 36);
  b.writeUInt32LE(crc32(b.subarray(136, 28644)), 132);
  b.copy(b, SLOT, 0, SLOT);
  return b;
}

test("only an earlier unnamed map earns discovery, and a duplicate clear counts once", () => {
  const db = openDatabase(":memory:");
  try {
    const accounts = new Accounts(db);
    const fresh = accounts.provision(save(entry(1)));
    accounts.provision(save(entry(4)));
    expect(registry(db)[0]).toMatchObject({ discoverer: null, clears: 1 });
    const id = accounts.list(fresh.id)[0]?.id;
    if (!id) throw new Error("Missing Hero");
    expect(recordProgress(db, id, save(entry(2))).firsts).toMatchObject([{ discovery: true, clear: false }]);
    expect(registry(db)[0]).toMatchObject({ discoverer: "Ann", clears: 1 });
    for (let i = 0; i < 2; i++) expect(recordProgress(db, id, save(entry(4))).firsts).toEqual([]);
    expect(registry(db)[0]).toMatchObject({ key: "g2-50", clears: 2, clearers: ["Ann", "Ann"] });
  } finally {
    db.close();
  }
});

test("a failed frame publishes nothing and retrying the complete save earns both firsts once", () => {
  const db = openDatabase(":memory:");
  try {
    const accounts = new Accounts(db);
    const start = save(entry(1));
    const account = accounts.provision(start);
    const hero = accounts.list(account.id)[0]?.id;
    if (!hero) throw new Error("Missing Hero");
    db.query("INSERT INTO games VALUES (?, 'test', 0, 0, '{}')").run(hero);
    // One copy cleared by Ann with another finder's name, one discovered by Ann.
    const copy = entry(4);
    copy[1] = 19;
    const complete = save(copy, entry(2), entry(2));
    const chip = {
      save: complete,
      saveWrites: 0,
      memory: new Uint8Array(),
      view: { getUint8: () => 0, getUint16: () => 0 },
      frame() {
        this.saveWrites++;
      },
    };
    const resume = () => Game.linked(db, chip as unknown as Console, hero, start);
    db.exec("CREATE TRIGGER fail AFTER INSERT ON clears BEGIN SELECT RAISE(ABORT,'disk error'); END");
    expect(() => resume().advance({ buttons: 0 })).toThrow("disk error");
    expect(registry(db)[0]).toMatchObject({ discoverer: null, clears: 0 });
    db.exec("DROP TRIGGER fail");
    const game = resume();
    const firsts = game.advance({ buttons: 0 });
    expect(firsts).toMatchObject([{ hero, name: "Ann", discovery: true, clear: true }]);
    expect(game.advance({ buttons: 0 })).toBeUndefined();
    expect(recordProgress(db, hero, complete).firsts).toEqual([]);
    expect(registry(db)[0]).toMatchObject({ discoverer: "Ann", clears: 1 });
  } finally {
    db.close();
  }
});

test("a namesake copy beside an unnamed map gives no discovery and legacy clears are per level", () => {
  const db = openDatabase(":memory:");
  try {
    const accounts = new Accounts(db);
    const id = accounts.create(accounts.provision().id)?.id;
    if (!id) throw new Error("Missing Hero");
    expect(recordProgress(db, id, save(entry(1), entry(2), entry(1, 13, 0, 99))).firsts).toEqual([]);
    const legacy = save(entry(4, 13, 0, 98), entry(4, 13, 0, 99));
    expect(recordProgress(db, id, legacy).firsts).toMatchObject([
      { discovery: false, clear: true, map: { level: 98 } },
      { discovery: false, clear: true, map: { level: 99 } },
    ]);
    expect(recordProgress(db, id, legacy).firsts).toEqual([]);
  } finally {
    db.close();
  }
});

const { DQIX_BASE_SAVE = "", DQIX_ROM = "" } = process.env;
test.skipIf(!DQIX_ROM || !DQIX_BASE_SAVE)(
  "resolve the postgame fixture's whole map list using local tables",
  () => {
    const bytes = readFileSync(DQIX_ROM);
    const tables = treasureTables(new Rom((at, n) => bytes.subarray(at, at + n)));
    const save = readFileSync(DQIX_BASE_SAVE);
    const c = readCollection(save);
    const db = openDatabase(":memory:");
    try {
      const accounts = new Accounts(db);
      const account = accounts.provision(save);
      expect(c?.titles[0]).toBeTruthy();
      expect(accounts.list(account.id)[0]?.title).toBe(c?.titles[0]);
    } finally {
      db.close();
    }
    expect(c?.storyCleared).toBe(true);
    expect(c?.maps.length).toBe(71);
    expect(tables.legacy.length).toBe(13);
    expect(rollGrotto(tables, 50, 2)).toMatchObject({ level: 1, boss: 1 });
    expect(rollGrotto(tables, 13830, 187).level).toBe(88);
    for (const m of c?.maps ?? []) {
      const name =
        m.quality !== null && m.seed !== null
          ? rollGrotto(tables, m.seed, m.quality).name
          : tables.legacy[m.boss - 1];
      expect(name).toBeTruthy();
      expect(name).not.toContain("undefined");
    }
  },
);

test.skipIf(!DQIX_ROM)(
  "only announced tiers reach the wire, with just the Hero name and map identity",
  () => {
    const bytes = readFileSync(DQIX_ROM);
    const tables = treasureTables(new Rom((at, n) => bytes.subarray(at, at + n)));
    const db = openDatabase(":memory:");
    try {
      const accounts = new Accounts(db);
      const id = accounts.create(accounts.provision().id)?.id;
      if (!id) throw new Error("Missing Hero");
      const maps = (state: number) =>
        save(
          entry(state, 248, 165),
          entry(state, 248, 133),
          entry(state, 248, 141),
          entry(state, 100, 0),
          entry(state, 200, 0),
          entry(state, 13, 0, 89),
          entry(state, 13, 0, 90),
        );
      recordProgress(db, id, maps(1));
      const publish = (save: Buffer) =>
        recordProgress(db, id, save).firsts.flatMap((f) => announcement(tables, f) ?? []);
      const notice = { type: "treasure", name: "Ann" } as const;
      const regular = { kind: "regular", quality: 248 } as const;
      // Level 99, level 93, and level 88 with a rare boss.
      expect(publish(save(entry(4, 248, 165), entry(2, 248, 133), entry(2, 248, 141)))).toEqual([
        { ...notice, achievement: "both", map: { ...regular, seed: 165 } },
        { ...notice, achievement: "discovery", map: { ...regular, seed: 133 } },
        { ...notice, achievement: "discovery", map: { ...regular, seed: 141 } },
      ]);
      expect(publish(maps(4))).toEqual([
        { ...notice, achievement: "clear", map: { ...regular, seed: 133 } },
        { ...notice, achievement: "clear", map: { ...regular, seed: 141 } },
        { ...notice, achievement: "clear", map: { kind: "legacy", boss: 13, level: 90 } },
      ]);
      expect(publish(maps(4))).toEqual([]);
    } finally {
      db.close();
    }
  },
);
