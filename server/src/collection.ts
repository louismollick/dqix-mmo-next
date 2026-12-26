import type { Database } from "bun:sqlite";
import { rollGrotto, type Tables } from "@dqix/rom/treasure";
import {
  type Category,
  type Collection,
  mapKey,
  type RegistryRow,
  type Tally,
  TITLES,
  type TreasureMap,
  tierOf,
} from "@dqix/wire/collection";
import type { TreasureAnnouncement } from "@dqix/wire/social";
import { resumeSlot, summarize } from "./save.ts";

/**
 * Each list's size: the compendium's ranges (item.md), the 307 monsters of
 * the list (its 308th word is unused), the 470 recipes (recipe.gp2), the 184
 * quests offered (questorder3.bin), the 442 accolades one Hero can earn
 * (ttldata, per sex), the 13 legacy bosses and the 12 vocations past
 * Guardian.
 */
const TOTALS: Record<Category, number> = {
  bestiary: 307,
  items: 232,
  wardrobe: 944,
  alchemy: 470,
  quests: 184,
  accolades: 442,
  legacy: 13,
  vocations: 12,
};

const FLAGS = 11724;
const OBTAINED = 0xc76;
const QUESTS = 12536;
const MONSTERS = 13784;
const LEGACY_FIRST = 294;
const RECIPES = 15020;
const RECIPE_SLOTS = 471;
const ACCOLADES = 15964;
const RECORDS = 16024;
const MAP_COUNT = 24204;
const MAPS = 24206;
const MAP_SIZE = 28;
const MAP_MAX = 99;
const STANDBY = 7572;
const CHARACTERS = 136;
const CHARACTER = 572;

/** The collection of the slot the title resumes, or null when there is none. */
export function readCollection(save: Uint8Array, o = resumeSlot(save)): Collection | null {
  if (o === null) return null;
  const v = new DataView(save.buffer, save.byteOffset, save.byteLength);
  const bit = (at: number, n: number) => ((save[o + at + (n >> 3)] ?? 0) >> (n & 7)) & 1;
  const count = (from: number, to: number, has: (i: number) => boolean) => {
    let n = 0;
    for (let i = from; i < to; i++) if (has(i)) n++;
    return n;
  };
  const defeated = (i: number) => (v.getUint32(o + MONSTERS + 4 * i, true) & 0x3ff) > 0;

  const hero = o + CHARACTERS + CHARACTER * (save[o + STANDBY] ?? 0);
  const mastered: number[] = [];
  for (let voc = 1; voc <= 12; voc++)
    // Level 99, or revoked (the Abbey takes only a level 99 back to 1).
    if (save[hero + 2 + voc] === 99 || (save[hero + 15 + voc] ?? 0) > 0) mastered.push(voc);

  const records = v.getUint32(o + RECORDS + 0x0c, true);
  const tally = (k: Category, have: number): Tally => ({ have: Math.min(have, TOTALS[k]), total: TOTALS[k] });
  const maps = mapRecords(save, o).flatMap((r) => readMap(r) ?? []);

  const c: Omit<Collection, "titles"> = {
    storyCleared: v.getUint16(o + RECORDS + 0x90, true) > 0 || (save[o + RECORDS + 0x92] ?? 0) > 0,
    mastered,
    tallies: {
      bestiary: tally(
        "bestiary",
        count(0, TOTALS.bestiary, (i) => defeated(i)),
      ),
      items: tally(
        "items",
        count(945, 945 + TOTALS.items, (n) => bit(FLAGS, OBTAINED + n) === 1),
      ),
      wardrobe: tally(
        "wardrobe",
        count(1, 1 + TOTALS.wardrobe, (n) => bit(FLAGS, OBTAINED + n) === 1),
      ),
      alchemy: tally(
        "alchemy",
        count(0, RECIPE_SLOTS, (i) => (v.getUint16(o + RECIPES + 2 * i, true) & 2) !== 0),
      ),
      quests: tally(
        "quests",
        count(0, 204, (n) => bit(QUESTS, n) === 1),
      ),
      accolades: tally(
        "accolades",
        count(0, 480, (n) => bit(ACCOLADES, n) === 1),
      ),
      legacy: tally(
        "legacy",
        count(LEGACY_FIRST, LEGACY_FIRST + 13, (i) => defeated(i)),
      ),
      vocations: tally("vocations", mastered.length),
    },
    grottos: { cleared: (records >>> 14) & 0x3fff, deepest: records & 0x7f },
    maps,
  };
  return { ...c, titles: TITLES.filter((t) => t.test(c)).map((t) => t.id) };
}

/** The raw 28-byte entries of the map list in the slot the title resumes (none without one). */
export function mapRecords(save: Uint8Array, o = resumeSlot(save)): Uint8Array[] {
  if (o === null) return [];
  const held = Math.min(save[o + MAP_COUNT] ?? 0, MAP_MAX);
  return Array.from({ length: held }, (_, i) =>
    save.subarray(o + MAPS + MAP_SIZE * i, o + MAPS + MAP_SIZE * (i + 1)),
  );
}

const STATES = { 1: "undiscovered", 2: "discovered", 4: "cleared" } as const;

/** One 28-byte map entry, or null for one the game couldn't have made. */
export function readMap(m: Uint8Array): TreasureMap | null {
  const kind = ((m[0] ?? 0) >> 3) & 3;
  const state = STATES[((m[0] ?? 0) & 7) as keyof typeof STATES];
  const location = m[21] ?? 0;
  const quality = m[23] ?? 0;
  const seed = (m[26] ?? 0) | ((m[27] ?? 0) << 8);
  if (!state || location < 1 || location > 150) return null;
  const names = { discoveredBy: gameText(m.subarray(1, 11)), clearedBy: gameText(m.subarray(11, 21)) };
  if (kind === 1 && quality >= 2 && quality <= 248) {
    return { kind: "regular", state, level: 0, location, quality, seed, boss: 0, ...names };
  }

  const level = m[24] ?? 0;
  if (kind === 2 && quality >= 1 && quality <= 13 && level >= 1 && level <= 99)
    return {
      kind: "legacy",
      state,

      level,
      location,
      quality: null,
      seed: null,
      boss: quality,
      ...names,
    };
  return null;
}

/**
 * A name as the game writes it (10 bytes, 0-terminated): 0-9 from 8, A-Z
 * from 18, a-z from 44 (as save.ts reads the Hero's); null when empty.
 */
function gameText(bytes: Uint8Array): string | null {
  let s = "";
  for (const c of bytes) {
    if (c === 0) break;
    s +=
      c >= 44 && c < 70
        ? String.fromCharCode(97 + c - 44)
        : c >= 18 && c < 44
          ? String.fromCharCode(65 + c - 18)
          : c >= 8 && c < 18
            ? String(c - 8)
            : "?";
  }
  return s || null;
}

export type MapFirst = {
  hero: string;
  name: string;
  map: TreasureMap;
  discovery: boolean;
  clear: boolean;
};

/** The title and the Registry must describe the same slot of this save. */
export function recordProgress(db: Database, id: string, save: Uint8Array) {
  const slot = resumeSlot(save);
  const collection = readCollection(save, slot);
  const name = summarize(save, slot)?.name;
  return {
    title: collection?.titles[0] ?? null,
    firsts: name && collection ? recordMaps(db, id, name, collection.maps) : [],
  };
}

// A copied map can carry a namesake's name. Credit discovery only with
// an earlier unnamed copy. Write in the same transaction as the save.
function recordMaps(db: Database, id: string, name: string, maps: readonly TreasureMap[]): MapFirst[] {
  const firsts = new Map<string, MapFirst>();
  const now = Date.now();
  for (const map of maps) {
    const key = mapKey(map);
    db.query("INSERT OR IGNORE INTO maps(key,entry,seen) VALUES(?,?,?)").run(key, JSON.stringify(map), now);
    let discovery = false;
    let clear = false;
    if (map.discoveredBy) {
      db.query("UPDATE maps SET found=? WHERE key=? AND found IS NULL").run(map.discoveredBy, key);
      if (map.kind === "regular" && map.state !== "undiscovered" && name === map.discoveredBy)
        discovery =
          db
            .query(`UPDATE maps SET discoverer=?,owner=?,discovered=? WHERE key=? AND owner IS NULL
          AND EXISTS (SELECT 1 FROM fresh WHERE key=? AND hero=?)`)
            .run(name, id, now, key, key, id).changes > 0;
    }
    if (map.state === "cleared") {
      const inserted = db.query("INSERT OR IGNORE INTO clears VALUES(?,?,?,?)").run(key, id, name, now);
      clear = !!inserted.changes && !db.query("SELECT 1 FROM clears WHERE key=? AND hero<>?").get(key, id);
    }
    // Two copies in this save can establish the two firsts in either order.
    if (discovery || clear) {
      const first = firsts.get(key) ?? { hero: id, name, map, discovery: false, clear: false };
      first.discovery ||= discovery;
      first.clear ||= clear;
      firsts.set(key, first);
    }
  }
  for (const map of maps)
    if (!map.discoveredBy) db.query("INSERT OR IGNORE INTO fresh VALUES(?,?)").run(mapKey(map), id);
  return [...firsts.values()];
}

/** Only the server decides which firsts merit a notice. */
export function announcement(tables: Tables, first: MapFirst): TreasureAnnouncement | undefined {
  const { kind, seed, quality, boss, level } = first.map;
  let map: TreasureAnnouncement["map"];
  if (kind === "regular") {
    if (seed === null || quality === null || !tierOf({ kind, ...rollGrotto(tables, seed, quality) }).announce)
      return;
    map = { kind, seed, quality };
  } else {
    if (!tierOf(first.map).announce) return;
    map = { kind, boss, level };
  }
  const achievement = first.discovery ? (first.clear ? "both" : "discovery") : "clear";
  return { type: "treasure", name: first.name, achievement, map };
}

/** Filtering and sorting use the local ROM's names and rarity. Don't publish
 * account IDs, the clearers beyond the first five, or their save records. */
export function registry(db: Database): RegistryRow[] {
  const rows = db
    .query<
      { key: string; entry: string; found: string | null; discoverer: string | null; clears: number },
      []
    >(
      `SELECT key,entry,found,discoverer,(SELECT COUNT(*) FROM clears c WHERE c.key=maps.key) AS clears
     FROM maps ORDER BY seen,rowid`,
    )
    .all();
  const names = db.query<{ name: string }, [string]>(
    "SELECT name FROM clears WHERE key=? ORDER BY at,rowid LIMIT 5",
  );
  return rows.map(({ key, entry, found, discoverer, clears }) => {
    const map: TreasureMap = JSON.parse(entry);
    return {
      key,
      map: { ...map, discoveredBy: found, clearedBy: null },
      discoverer,
      clears,
      clearers: clears ? names.all(key).map((c) => c.name) : [],
    };
  });
}
