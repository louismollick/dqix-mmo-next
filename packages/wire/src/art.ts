import { faces, glyphOrigin, glyphTextures, SMALL_FONT, SMALL_GLYPHS, smallTiles } from "@dqix/rom/glyph";
/**
 * Art goes over the wire as places in the ROM: which file, which member of
 * it, which part of that once unfolded, and which bytes. The server follows file loads, decompression
 * and bulk transfers and checks candidates against the current pixels. The
 * client reads matching bytes from the player's own copy. Meshes use verified references plus lighting
 * changes. An unknown image stops the frame before it reaches a player.
 */
import { PALETTE_ORIGIN, PALETTES, palettes } from "@dqix/rom/palettes";
import type { Rom } from "@dqix/rom/rom";
import { unfold } from "@dqix/rom/unfold";
import type { Reader, Writer } from "./bytes.ts";
import { MeshIndex, readMesh } from "./meshes.ts";
import type { ModelResource } from "./model.ts";
import { Movies } from "./movies.ts";
import { MAX_STAMPS, type Tile, Tiles } from "./tiles.ts";

/** The words that are compared at once, and the shortest piece found without an origin. */
const BLOCK = 8;
/** A tile starts with a repeated byte (0..255) or 32 bytes from the player's file. */
const FROM_FILE = 256;
/** Files with nothing to see in them. */
const NOT_ART = /^(?:dwc\/|data\/(?:scenario|event|evspt_lv5|prm)\/)|\.(sdat|sadl|mods)$/;

function isAnimation(data: Uint8Array) {
  // BCA0, BMA0, BTA0 and BTP0 hold animation curves and texture keys.
  return (
    data[0] === 66 &&
    data[3] === 48 &&
    (((data[1] === 67 || data[1] === 77 || data[1] === 84) && data[2] === 65) ||
      (data[1] === 84 && data[2] === 80))
  );
}

/** Where a span of memory came from. A zero archive uses absolute cartridge
 * offsets. Otherwise the offset is relative to that unpacked archive member. */
export type Origin = {
  start: number;
  end: number;
  archive: number;
  offset: number;
  map?:
    | { fill: number }
    | { first: number }
    | { palette: number }
    | { tint: number; scale: boolean }
    | { run: number; consecutive: boolean };
  tile?: Tile & { base?: { archive: number; offset: number } };
};

/** Private source key for a BIOS stream in a file or in a GPC member.
 * Cartridge positions fit in 28 bits and member offsets in 24. */
export function lzOrigin(archive: number, offset: number) {
  return archive ? 2 ** 29 + archive * 2 ** 24 + offset : 2 ** 28 + offset;
}

// Separate from the byte fills (0..255) and ROM map rows (256..1279).
const PAINT_ROW = 1536,
  REPEAT_TILE = 2048,
  NUMBER_TILES = 2049,
  TINT = 2050,
  SCALE = 2051;
function validRun(length: number, first: number, consecutive: boolean, address: number) {
  // A single tile index is meaningful in a background map. Never
  // interpret an isolated palette colour as a tile instruction.
  if (length === 2 && !(address >= 0x06000000 && address < 0x06400000)) return false;
  return (
    !(length & 1) &&
    length <= 2048 &&
    first <= 0xffff &&
    (!consecutive || (first & 0x3ff) + (length >> 1) <= 1024)
  );
}

function tileRun(length: number, first: number, consecutive: boolean) {
  const out = new Uint8Array(length);
  for (let i = 0; i < length; i += 2) {
    out[i] = first;
    out[i + 1] = first >>> 8;
    if (consecutive) first++;
  }
  return out;
}

// A zone can cast a colour over an NPC. Saturate each RGB555 channel separately.
function tinted(data: Uint8Array, tint: number, scale: boolean) {
  const out = new Uint8Array(data.length);
  for (let i = 0; i < data.length; i += 2) {
    const colour = (data[i] ?? 0) | ((data[i + 1] ?? 0) << 8);
    let result = 0;
    for (let shift = 0; shift <= 10; shift += 5) {
      const value = (colour >> shift) & 31;
      const light = (tint >> shift) & 31;
      // The script's multiplier and product both round to single precision.
      result |= (scale ? Math.fround(value * Math.fround(light / 31)) : Math.min(31, value + light)) << shift;
    }
    out[i] = result;
    out[i + 1] = result >> 8;
  }
  return out;
}

// Tiles in a minimap image are relative to its first graphics tile.
function mapTiles(data: Uint8Array, first: number, palette?: number) {
  const row = new Uint8Array(data.length);
  for (let i = 0; i < row.length; i += 2) {
    const tile = (data[i] ?? 0) | ((data[i + 1] ?? 0) << 8);
    const value = palette === undefined ? tile + first : (tile & 0xfff) | (palette << 12);
    row[i] = value;
    row[i + 1] = value >>> 8;
  }
  return row;
}

type Part = { file: number; member: number; part: number; at: number; size: number };
type Source = { start: number; end: number; part: Part };
export class UnclassifiedArt extends Error {}

/** Index of the first span intersecting or following a byte position. */
export function firstEndingAfter(spans: readonly { end: number }[], at: number) {
  let lo = 0,
    hi = spans.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if ((spans[mid]?.end ?? 0) <= at) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** Everything in the ROM one after the other, and where each block of it is. The server's side. */
export class ArtIndex {
  readonly meshes = new MeshIndex();
  readonly movies: Movies;
  readonly #tiles: Tiles;
  /** The parts' words, each part from the start of a block. */
  readonly #art: Uint32Array;
  readonly #parts: Part[] = [];
  readonly #sources = new Map<number, Source[]>();
  /** By hash: the number of a block, plus 1. */
  readonly #blocks: Uint32Array;
  readonly #mask: number;
  /** All candidates with the same hash. A shared first tile need not
   * imply that the images or even the file lengths are the same. */
  readonly #links: Uint32Array;

  /** ROM archive offset to file and member IDs for field animation. */
  readonly models = new Map<
    number,
    { file: number; member: number; part: number; start: number; data: Uint8Array }[]
  >();
  readonly members = new Map<number, string>();
  constructor(readonly rom: Rom) {
    this.movies = new Movies(rom);
    this.#tiles = new Tiles(rom);
    const found: { at: number; data: Uint8Array }[] = [];
    let at = 0;
    for (const [path, file] of rom.paths) {
      if (NOT_ART.test(path)) continue;
      const base = rom.files[file]?.start ?? 0;
      const locations: { part: number; archive: number; start: number }[] = [];
      unfold(rom.file(file), (_, part, packedAt, offset, decodedOffset) => {
        const archive = packedAt === null ? 0 : base + packedAt;
        const start = packedAt === null ? base + offset : offset;
        locations.push({
          part,
          archive: decodedOffset === undefined ? archive : lzOrigin(archive, start),
          start: decodedOffset ?? start,
        });
      }).forEach((parts, member) => {
        const dataParts = parts();
        const refs = dataParts.map((data, part) => {
          if (isAnimation(data)) return undefined;
          const ref = { file, member, part, at, size: data.length };
          this.#parts.push(ref);
          found.push({ at, data });
          at += Math.ceil(data.length / (BLOCK * 4)) * BLOCK;
          return ref;
        });
        for (const location of locations) {
          if (
            location.archive &&
            (path === "data/pack_lv5/chara_pc.gp2" || path === "data/pack_lv5/chara_mp.gp2")
          )
            this.members.set(location.archive, `${file}.${member}`);
          const data = dataParts[location.part];
          if (data && data[0] === 66) {
            const models = this.models.get(location.archive) ?? [];
            models.push({ file, member, part: location.part, start: location.start, data });
            this.models.set(location.archive, models);
          }
          const part = refs[location.part];
          if (!part) continue;
          const list = this.#sources.get(location.archive) ?? [];
          list.push({ start: location.start, end: location.start + part.size, part });
          this.#sources.set(location.archive, list);
        }
        locations.length = 0;
      });
    }
    // A font table's first part is the table. Parts 1..3 are the
    // generated plain, shadowed and outlined letter textures.
    faces.forEach((face, font) => {
      const file = rom.paths.get(`data/pack_lv5/fi_${face}.bin`);
      if (file === undefined) return;
      glyphTextures(rom, face).forEach((data, style) => {
        const part = { file, member: 0, part: style + 1, at, size: data.length };
        this.#parts.push(part);
        found.push({ at, data });
        this.#sources.set(glyphOrigin(font, style), [{ start: 0, end: data.length, part }]);
        at += data.length / 4;
      });
    });
    const small = rom.paths.get(SMALL_FONT);
    if (small !== undefined) {
      const font = unfold(rom.file(small))[0]?.()[0];
      if (!font) throw new Error("Missing small font");
      const data = smallTiles(font);
      const part = { file: small, member: 0, part: 1, at, size: data.length };
      this.#parts.push(part);
      found.push({ at, data });
      this.#sources.set(SMALL_GLYPHS, [{ start: 0, end: data.length, part }]);
      at += data.length / 4;
    }
    // Reserve the first unused file ID for the fixed palettes.
    const sources: Source[] = [];
    palettes(rom).forEach((data, i) => {
      const row = PALETTES[i];
      if (!row || row.size !== data.length) throw new Error("Missing UI palette");
      const part = { file: rom.files.length, member: 0, part: i, at, size: data.length };
      this.#parts.push(part);
      found.push({ at, data });
      sources.push({ start: row.offset, end: row.offset + row.size, part });
      at += Math.ceil(data.length / (BLOCK * 4)) * BLOCK;
    });
    this.#sources.set(PALETTE_ORIGIN, sources);
    for (const list of this.#sources.values()) list.sort((a, b) => a.start - b.start);
    this.#art = new Uint32Array(new SharedArrayBuffer(at * 4));
    const bytes = new Uint8Array(this.#art.buffer);
    for (const [i, { at, data }] of found.entries()) {
      bytes.set(data, at * 4);
      const { file, member, part } = this.#parts[i] as Part;
      this.meshes.add(file, member, part, bytes.subarray(at * 4, at * 4 + data.length));
    }
    const size = 1 << (31 - Math.clz32(Math.max(1, at / BLOCK)));
    this.#links = new Uint32Array(new SharedArrayBuffer((at / BLOCK) * 4));
    this.#mask = size - 1;
    this.#blocks = new Uint32Array(new SharedArrayBuffer(size * 4));
    // Padding between members is not part of either file. Including it
    // can hide a later real match with the same hash and bytes.
    // Prepending in reverse order puts the longest possible run of
    // repeated tiles in a file first.
    for (let i = this.#parts.length - 1; i >= 0; i--) {
      const part = this.#parts[i] as Part;
      const count = Math.floor(part.size / (BLOCK * 4));
      for (let block = part.at + (count - 1) * BLOCK; block >= part.at; block -= BLOCK) {
        if (isPlain(this.#art, block)) continue;
        const slot = hash(this.#art, block) & this.#mask;
        this.#links[block / BLOCK] = this.#blocks[slot] ?? 0;
        this.#blocks[slot] = block / BLOCK + 1;
      }
    }
  }

  /** Resolve even a short or unaligned upload by its recorded source.
   * Check every byte since the game can edit assets in place after loading. */
  upload(out: Writer, words: Uint32Array, address: number, origins: readonly Origin[]) {
    const start = out.length;
    try {
      this.#upload(out, words, address, origins);
    } catch (error) {
      if (!(error instanceof UnclassifiedArt)) throw error;
      // Reusing a buffer can leave a stale origin whose partial matches split
      // a known texture. Retry the whole span against the verified ROM index.
      out.cut(start);
      this.write(out, words);
    }
  }

  #upload(out: Writer, words: Uint32Array, address: number, origins: readonly Origin[]) {
    const bytes = new Uint8Array(words.buffer, words.byteOffset, words.byteLength);
    const art = new Uint8Array(this.#art.buffer);
    const end = address + bytes.length;
    let sent = 0;
    const gap = (to: number) => {
      if (to <= sent) return;
      const start = Math.min(to, (sent + 3) & ~3);
      this.#solid(out, bytes.subarray(sent, start));
      const aligned = Math.max(start, to & ~3);
      if (aligned > start) this.write(out, words.subarray(start / 4, aligned / 4));
      this.#solid(out, bytes.subarray(aligned, to));
    };
    for (let i = firstEndingAfter(origins, address); i < origins.length; i++) {
      const o = origins[i];
      if (!o || o.start >= end) break;
      if (o.map) {
        const from = Math.max(address, o.start) - address;
        const length = Math.min(end, o.end) - address - from;
        const map = o.map;
        if ("fill" in map) {
          if (length > 4096 || !bytes.subarray(from, from + length).every((b) => b === map.fill)) continue;
          gap(from);
          out.number(0);
          out.number(length);
          out.number(map.fill);
        } else if ("run" in map) {
          const offset = o.offset + address + from - o.start;
          const first = map.run + (map.consecutive ? offset / 2 : 0);
          if (offset & 1 || !validRun(length, first, map.consecutive, address + from)) continue;
          if (!tileRun(length, first, map.consecutive).every((b, i) => b === bytes[from + i])) continue;
          gap(from);
          out.number(0);
          out.number(length);
          out.number(map.consecutive ? NUMBER_TILES : REPEAT_TILE);
          out.number(first);
        } else {
          const offset = o.offset + address + from - o.start;
          const sources = this.#sources.get(o.archive);
          const source = sources?.[firstEndingAfter(sources, offset)];
          const isTint = "tint" in map;
          const palette = "palette" in map ? map.palette : undefined;
          const first = "first" in map ? map.first : 0;
          if (
            !source ||
            offset < source.start ||
            offset + length > source.end ||
            (offset | length) & 1 ||
            (isTint ? length > 4096 || map.tint > 0x7fff : length > 64 || first > 1023)
          )
            continue;
          const start = offset - source.start;
          const at = source.part.at * 4 + start;
          const data = art.subarray(at, at + length);
          const row = isTint ? tinted(data, map.tint, map.scale) : mapTiles(data, first, palette);
          if (!row.every((b, i) => b === bytes[from + i])) continue;
          gap(from);
          out.number(0);
          out.number(length);
          out.number(
            isTint ? (map.scale ? SCALE : TINT) : palette === undefined ? 256 + first : PAINT_ROW + palette,
          );
          if (isTint) out.number(map.tint);
          this.#location(out, source.part, start);
        }
        sent = from + length;
        continue;
      }
      if (o.tile) {
        const from = Math.max(address, o.start) - address;
        const length = Math.min(end, o.end) - address - from;
        const offset = o.offset + address + from - o.start;
        if (offset < 0 || offset + length > 32) continue;
        const base = o.tile.base;
        const sources = base && this.#sources.get(base.archive);
        const source = base && sources?.[firstEndingAfter(sources, base.offset)];
        const start = source && base ? base.offset - source.start : 0;
        if (base && (!source || start < 0 || start + 32 > source.part.size)) continue;
        const pixels = source ? new Uint8Array(art.buffer, source.part.at * 4 + start, 32) : undefined;
        const rendered = this.#tiles.draw(o.tile, pixels);
        let matched = 0;
        while (matched < length && rendered[offset + matched] === bytes[from + matched]) matched++;
        if (matched !== length) continue;
        gap(from);
        const writers = o.tile.stamps.length > MAX_STAMPS && this.#lastWriters(o.tile, pixels);
        for (let at = offset; at < offset + length; ) {
          const size = writers ? Math.min(MAX_STAMPS / 2, offset + length - at) : length;
          let stamps = o.tile.stamps;
          if (writers) {
            // Each byte holds two pixels, hence at most two contributing
            // stamps. Keep their drawing order and verify the clipped recipe.
            const used = writers.subarray(2 * at, 2 * (at + size));
            stamps = stamps.filter((_, j) => used.includes(j));
            const part = this.#tiles.draw({ fill: o.tile.fill, stamps }, pixels);
            for (let j = at; j < at + size; j++)
              if (part[j] !== rendered[j]) throw new UnclassifiedArt("Invalid clipped tile");
          }
          out.number(1); // zero-length ROM reference marks a generated tile
          out.number(at);
          out.number(size);
          out.number(source ? FROM_FILE : o.tile.fill);
          if (source) this.#location(out, source.part, start);
          out.number(stamps.length);
          for (const mark of stamps) out.number(mark);
          at += size;
        }
        sent = from + length;
        continue;
      }
      const sources = this.#sources.get(o.archive);
      if (!sources) continue;
      const base = o.start - o.offset;
      const lo = Math.max(address, o.start) - base,
        hi = Math.min(end, o.end) - base;
      for (let j = firstEndingAfter(sources, lo); j < sources.length; j++) {
        const source = sources[j];
        if (!source || source.start >= hi) break;
        const { part } = source;
        const start = Math.max(lo, source.start, address + sent - base);
        const offset = start - source.start;
        const from = base + start - address;
        const n = Math.min(hi, source.end) - start;
        const index = part.at * 4 + offset;
        let at = 0;
        while (at < n) {
          while (at < n && art[index + at] !== bytes[from + at]) at++;
          const match = at;
          while (at < n && art[index + at] === bytes[from + at]) at++;
          if (at === match) break;
          gap(from + match);
          this.#reference(out, part, offset + match, at - match);
          sent = from + at;
        }
      }
    }
    gap(bytes.length);
  }

  // Outlined text may need more than one packet span per tile. A stamp
  // either overwrites a pixel or leaves it alone. For untouched pixels the
  // first stamp (index zero) is harmless and keeps the recipe nonempty.
  #lastWriters(tile: Tile, base?: Uint8Array) {
    const writers = new Uint8Array(64);
    let before = base ?? new Uint8Array(32).fill(tile.fill);
    for (const [i, mark] of tile.stamps.entries()) {
      const after = this.#tiles.draw({ fill: tile.fill, stamps: [mark] }, before);
      for (let j = 0; j < 32; j++) {
        const change = (before[j] ?? 0) ^ (after[j] ?? 0);
        if (change & 15) writers[2 * j] = i;
        if (change & 240) writers[2 * j + 1] = i;
      }
      before = after;
    }
    return writers;
  }

  #reference(out: Writer, part: Part, offset: number, length: number) {
    out.number(length * 2 + 1);
    this.#location(out, part, offset);
  }

  #location(out: Writer, part: Part, offset: number) {
    out.number(part.file);
    out.number(part.member);
    out.number(part.part);
    out.number(offset);
  }

  #solid(out: Writer, bytes: Uint8Array) {
    const fill = bytes[0];
    if (fill === undefined) return;
    if ((fill !== 0 && bytes.length < 2) || !bytes.every((b) => b === fill))
      throw new UnclassifiedArt(
        `Unclassified art at +${bytes.byteOffset.toString(16)} (${bytes.length} bytes)`,
      );
    for (let at = 0; at < bytes.length; at += 4096) {
      out.number(0);
      out.number(Math.min(4096, bytes.length - at));
      out.number(fill);
    }
  }

  /** A verified span of a local file or a solid fill. No literal pixels. */
  write(out: Writer, words: Uint32Array) {
    let sent = 0;
    for (let i = 0; i + BLOCK <= words.length; ) {
      const match = this.#find(words, i, sent);
      if (!match) {
        i++;
        continue;
      }
      const start = i - match.before;
      if (start > sent) this.#plain(out, words.subarray(sent, start));
      const overlap = Math.max(0, sent - start);
      this.#reference(
        out,
        match.part,
        match.offset + overlap * 4,
        (match.before + match.after - overlap) * 4,
      );
      sent = i + match.after;
      if (sent === words.length) return;
      // The first file may end partway through the next tile. Search
      // from its earliest possible start and send only its unsent tail.
      i = sent - BLOCK + 1;
    }
    this.#plain(out, words.subarray(sent));
  }

  #plain(out: Writer, words: Uint32Array) {
    this.#solid(out, new Uint8Array(words.buffer, words.byteOffset, words.byteLength));
  }

  /** Match within one member, including any preceding unaligned words.
   * Keep the earliest start, then go as far as the verified bytes allow. */
  #find(words: Uint32Array, i: number, sent: number) {
    if (isPlain(words, i)) return;
    let best: { part: Part; offset: number; before: number; after: number } | undefined;
    const slot = hash(words, i) & this.#mask;
    for (let block = this.#blocks[slot]; block; block = this.#links[block - 1]) {
      const found = (block - 1) * BLOCK;
      if (!isSame(this.#art, found, words, i)) continue;
      const part = this.#parts[this.#partAt(found)] as Part;
      let before = 0;
      while (
        i - before > sent &&
        found - before > part.at &&
        words[i - before - 1] === this.#art[found - before - 1]
      )
        before++;
      if (best && before < best.before) continue;
      const end = part.at + Math.floor(part.size / 4);
      if (best && before === best.before && end - found <= best.after) continue;
      let after = BLOCK;
      while (i + after < words.length && found + after < end && words[i + after] === this.#art[found + after])
        after++;
      if (!best || before > best.before || after > best.after)
        best = { part, offset: (found - before - part.at) * 4, before, after };
      if (i - before <= sent && i + after === words.length) break;
    }
    return best;
  }

  /** The number of the part that a word of the art is in. */
  #partAt(word: number): number {
    let low = 0;
    let high = this.#parts.length;
    while (high - low > 1) {
      const middle = (low + high) >> 1;
      if ((this.#parts[middle]?.at ?? 0) <= word) low = middle;
      else high = middle;
    }
    return low;
  }
}

/** Reads what ArtIndex wrote, with the player's ROM. The client's side. */
export class ArtReader {
  readonly movies: Movies;
  readonly #tiles: Tiles;
  get rom() {
    return this.#rom;
  }
  readonly #rom: Rom;
  readonly #artFiles = new Set<number>();
  /** Files taken apart, and their unfolded members by "file/member". */
  readonly #files = new Kept<number, ReturnType<typeof unfold>>(8);
  readonly #members: Kept<string, Uint8Array[]>;

  /** `most` is how many bytes of unfolded art to keep for the next time. */
  constructor(rom: Rom, most = 12 << 20) {
    this.movies = new Movies(rom);
    this.#tiles = new Tiles(rom);
    this.#rom = rom;
    for (const [path, id] of rom.paths) if (!NOT_ART.test(path)) this.#artFiles.add(id);
    this.#members = new Kept(most, (parts) => parts.reduce((sum, part) => sum + part.length, 0));
  }

  /** Resolve a newly bound MODEL handle. A private copy keeps patches local
   * to this instance and avoids pinning the entire archive in the player. */
  model({ file, member, part, offset, length, changes }: ModelResource) {
    const data = this.#member(file, member)[part];
    if (
      data?.[0] !== 66 ||
      data[3] !== 48 ||
      !Number.isSafeInteger(offset) ||
      offset < 0 ||
      !Number.isSafeInteger(length) ||
      length <= 0 ||
      length % 4 ||
      offset + length > data.length ||
      changes.length % 2
    )
      throw Error("Invalid model resource");
    const result = new Uint8Array(data.subarray(offset, offset + length));
    const words = new Uint32Array(result.buffer);
    for (let i = 0; i < changes.length; i += 2) {
      const index = changes[i],
        value = changes[i + 1];
      if (
        index === undefined ||
        value === undefined ||
        !Number.isInteger(index) ||
        index < 0 ||
        index >= words.length
      )
        throw Error("Invalid model patch");
      words[index] = value;
    }
    return result;
  }

  mesh(from: Reader, size: number) {
    const file = from.number();
    if (file === this.#rom.files.length) throw new Error("A palette is not a model");
    const part = this.#member(file, from.number())[from.number()];
    if (!part || isAnimation(part)) throw new Error("Missing model");
    return readMesh(from, part, size);
  }

  read(from: Reader, bytes: number, address = 0): Uint8Array<ArrayBuffer> {
    const out = new Uint8Array(bytes);
    for (let at = 0; at < bytes; ) {
      const head = from.number();
      if (head === 0) {
        const length = from.number(),
          operation = from.number();
        if (!length || length > 4096 || at + length > bytes) throw new Error("Invalid map length");
        if (operation < 256) out.fill(operation, at, at + length);
        else if (operation === TINT || operation === SCALE) {
          const tint = from.number();
          if (length & 1 || tint > 0x7fff) throw new Error("Invalid palette tint");
          out.set(tinted(this.#piece(from, length), tint, operation === SCALE), at);
        } else if (operation === REPEAT_TILE || operation === NUMBER_TILES) {
          const first = from.number();
          const consecutive = operation === NUMBER_TILES;
          if (!validRun(length, first, consecutive, address + at)) throw new Error("Invalid window tiles");
          out.set(tileRun(length, first, consecutive), at);
        } else {
          const paint = operation >= PAINT_ROW && operation < PAINT_ROW + 16;
          if ((!paint && operation > 1279) || length > 64 || length & 1) throw new Error("Invalid map row");
          const row = this.#piece(from, length);
          out.set(paint ? mapTiles(row, 0, operation - PAINT_ROW) : mapTiles(row, operation - 256), at);
        }
        at += length;
        continue;
      }
      if (head === 1) {
        const start = from.number(),
          length = from.number(),
          fill = from.number();
        const base = fill === FROM_FILE ? this.#piece(from, 32) : undefined;
        const count = from.number();
        if (
          !length ||
          at + length > bytes ||
          start + length > 32 ||
          fill > FROM_FILE ||
          !count ||
          count > MAX_STAMPS
        )
          throw new Error("Invalid tile");
        const stamps = Array.from({ length: count }, () => from.number());
        out.set(this.#tiles.draw({ fill, stamps }, base).subarray(start, start + length), at);
        at += length;
        continue;
      }
      const length = head >>> 1;
      if (!length || at + length > bytes) throw new Error("Invalid art length");
      if (!(head & 1)) throw new Error("Literal art is not supported");
      out.set(this.#piece(from, length), at);
      at += length;
    }
    return out;
  }

  #piece(from: Reader, length: number) {
    const part = this.#member(from.number(), from.number())[from.number()];
    const start = from.number();
    if (!part || isAnimation(part) || start + length > part.length)
      throw new Error("a piece of art that isn't in the ROM");
    return part.subarray(start, start + length);
  }

  #member(file: number, member: number): Uint8Array[] {
    return this.#members.get(`${file}/${member}`, () => {
      if (file === this.#rom.files.length && member === 0) return palettes(this.#rom);
      if (!this.#artFiles.has(file)) throw new Error("Not an art file");
      const members = this.#files.get(file, () => unfold(this.#rom.file(file)));
      const parts = members[member]?.() ?? [];
      if (member === 0) {
        const face = faces.find((name) => this.#rom.paths.get(`data/pack_lv5/fi_${name}.bin`) === file);
        if (face) parts.push(...glyphTextures(this.#rom, face));
        if (this.#rom.paths.get(SMALL_FONT) === file && parts[0]) parts.push(smallTiles(parts[0]));
      }
      return parts;
    });
  }
}

/** Things kept up to a total size; the one that wasn't needed for the longest goes first. */
class Kept<Name, Thing> {
  readonly #things = new Map<Name, Thing>();
  #size = 0;

  constructor(
    private readonly most: number,
    private readonly sizeOf: (thing: Thing) => number = () => 1,
  ) {}

  get(name: Name, make: () => Thing): Thing {
    let thing = this.#things.get(name);
    if (thing) this.#things.delete(name);
    else {
      thing = make();
      this.#size += this.sizeOf(thing);
    }
    this.#things.set(name, thing);
    for (const [old, its] of this.#things) {
      if (this.#size <= this.most || old === name) break;
      this.#things.delete(old);
      this.#size -= this.sizeOf(its);
    }
    return thing;
  }
}

/** Only a repeated byte can be sent as a solid fill. */
function isPlain(words: Uint32Array, at: number): boolean {
  const first = words[at] ?? 0;
  if ((first & 255) * 0x01010101 !== first) return false;
  for (let i = 1; i < BLOCK; i++) if (words[at + i] !== first) return false;
  return true;
}

function isSame(a: Uint32Array, atA: number, b: Uint32Array, atB: number): boolean {
  for (let i = 0; i < BLOCK; i++) if (a[atA + i] !== b[atB + i]) return false;
  return true;
}

function hash(words: Uint32Array, at: number): number {
  let h = 0;
  for (let i = 0; i < BLOCK; i++) {
    h = Math.imul(h ^ (words[at + i] ?? 0), 0x9e3779b1);
    h ^= h >>> 15;
  }
  return h >>> 0;
}
