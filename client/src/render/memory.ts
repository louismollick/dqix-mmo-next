import { faces, GLYPH_SIZE } from "@dqix/rom/glyph";
import type { Rom } from "@dqix/rom/rom";
import { type MessageGlyph, messageGlyph, type Origin, type Paint } from "@dqix/wire/art";
import { texturePaletteSlots, textureSlots } from "@dqix/wire/ghost";
import { REGIONS } from "@dqix/wire/picture";
import { Tiles } from "@dqix/wire/tiles";

/** Memory is watched for changes in pieces of 1 KB. */
const PIECE = 10;

/** One stretch of the DS's memory, with when each piece of it last changed. */
export class Region {
  readonly art = new Map<number, { sheet: string; offset: number; base?: Uint32Array }>();
  readonly tiles = new Map<number, Uint32Array>();
  readonly glyphs = new Map<number, MessageGlyph>();
  readonly bytes: Uint8Array;
  readonly halves: Uint16Array;
  readonly words: Uint32Array;
  private readonly changed: Uint32Array;

  constructor(readonly size: number) {
    const buffer = new ArrayBuffer((size + 7) & ~7);
    this.bytes = new Uint8Array(buffer, 0, size);
    this.halves = new Uint16Array(buffer);
    this.words = new Uint32Array(buffer);
    this.changed = new Uint32Array((size >> PIECE) + 1);
  }

  /** Puts bytes at an offset and marks them as changed at `now`. */
  write(offset: number, data: Uint8Array, now: number) {
    this.bytes.set(data, offset);
    const end = offset + data.length;
    if (this.art.size) for (let i = offset & ~31; i < end; i += 32) this.art.delete(i);
    if (this.tiles.size) for (let i = offset & ~31; i < end; i += 32) this.tiles.delete(i);
    if (this.glyphs.size) for (let i = offset & -GLYPH_SIZE; i < end; i += GLYPH_SIZE) this.glyphs.delete(i);
    this.changed.fill(now, offset >> PIECE, ((offset + data.length - 1) >> PIECE) + 1);
  }

  /** When something in these bytes last changed (see Memory.now). */
  changedAt(offset: number, length: number): number {
    let last = 0;
    const end = Math.min(this.size, offset + length);
    for (let i = offset >> PIECE; i << PIECE < end; i++) last = Math.max(last, this.changed[i] ?? 0);
    return last;
  }
}

/** Where each video memory bank (A to I) starts in `Memory.banks`. */
export const BANK_START = [
  0, 0x20000, 0x40000, 0x60000, 0x80000, 0x90000, 0x94000, 0x98000, 0xa0000,
] as const;

/** What one of the two 2D chips reads. */
export type Chip = {
  registers: Region;
  backgrounds: Region;
  sprites: Region;
  /** Where its half starts in the palettes and in the sprite lists. */
  half: number;
};

/**
 * The memory a picture is drawn from: kept from frame to frame, and told what changed. Everything drawn from
 * it (layers, textures) is kept until a piece it was drawn from changes.
 *
 * Give it changes with `write`, or a whole new picture's memory with `load`.
 */
export class Memory {
  /** Counts the updates; pieces remember the one that last changed them. */
  now = 1;
  private readonly regions = REGIONS.map(([address, size]) => ({ address, region: new Region(size) }));
  private readonly at = (address: number) => {
    const found = this.regions.find((r) => r.address === address);
    if (!found) throw new Error(`no memory at ${address.toString(16)}`);
    return found.region;
  };
  private readonly bankUse = this.at(0x04000240);
  private readonly power = this.at(0x04000304);
  /** The 3D chip's colours and tables, from address 0x04000330. */
  readonly tables = this.at(0x04000330);
  readonly palettes = this.at(0x05000000);
  readonly banks = this.at(0x06800000);
  readonly spriteLists = this.at(0x07000000);
  readonly main: Chip = {
    registers: this.at(0x04000000),
    backgrounds: this.at(0x06000000),
    sprites: this.at(0x06400000),
    half: 0,
  };
  readonly second: Chip = {
    registers: this.at(0x04001000),
    backgrounds: this.at(0x06200000),
    sprites: this.at(0x06600000),
    half: 0x400,
  };

  /** Bytes the game wrote at an address since the last picture. */
  write(address: number, data: Uint8Array, paint?: readonly Paint[]) {
    const found = this.regions.find((r) => address >= r.address && address < r.address + r.region.size);
    if (!found) return;
    found.region.write(address - found.address, data, this.now);
    if (paint) for (const piece of paint) this.paint(found.region, piece, piece.address - found.address);
  }

  private paint(region: Region, piece: Paint, offset: number) {
    if ("sheet" in piece) {
      for (let i = -offset & 31; i + 32 <= piece.length; i += 32)
        region.art.set(offset + i, {
          sheet: piece.sheet,
          offset: piece.offset + i,
          ...(piece.base && { base: piece.base }),
        });
      return;
    }
    if (!("writers" in piece)) {
      region.glyphs.set(offset, piece);
      return;
    }
    const { writers } = piece;
    if (writers.length === 64 && !(offset & 31)) {
      region.tiles.set(offset, writers);
      return;
    }
    // Clipped uploads can split one tile into several ordered pieces.
    for (let i = 0; i < writers.length; i++) {
      const dot = offset * 2 + i;
      const at = (dot >> 6) * 32;
      let tile = region.tiles.get(at);
      if (!tile) {
        tile = new Uint32Array(64);
        region.tiles.set(at, tile);
      }
      tile[dot & 63] = writers[i] ?? 0;
    }
  }

  /** Takes over a whole picture's memory (in REGIONS' order), noticing by itself what is different. */
  load(memory: readonly Uint8Array[], origins?: readonly Origin[], rom?: Rom) {
    this.now++;
    const tiles = rom && new Tiles(rom);
    this.regions.forEach(({ region, address }, i) => {
      region.art.clear();
      region.tiles.clear();
      region.glyphs.clear();
      const data = memory[i];
      if (!data) return;
      const words =
        data.byteOffset % 4 ? undefined : new Uint32Array(data.buffer, data.byteOffset, data.length >> 2);
      for (let from = 0; from < region.size; from += 1 << PIECE) {
        const end = Math.min(from + (1 << PIECE), region.size);
        let same = words !== undefined;
        for (let w = from >> 2; same && w < end >> 2; w++) same = words?.[w] === region.words[w];
        if (!same) region.write(from, data.subarray(from, end), this.now);
      }
      // Development snapshots already include the pre-encoding recipes.
      if (!origins) return;
      for (const { start, end, offset, archive, tile, map } of origins) {
        if (start < address || start >= address + region.size) continue;
        if (tile && tiles) {
          const writers = new Uint32Array(64);
          tiles.draw(tile, undefined, writers);
          this.paint(
            region,
            { address: start, writers: writers.subarray(2 * offset, 2 * (offset + end - start)) },
            start - address,
          );
        } else if (archive < 0 && archive >= -3 * faces.length) {
          const id = -archive - 1;
          const glyph = messageGlyph(start, offset, id % faces.length, Math.floor(id / faces.length));
          this.paint(region, glyph, glyph.address - address);
        } else if (!map && !tile && archive >= 0 && address >= 0x06000000 && address < 0x06800000) {
          this.paint(
            region,
            { address: start, sheet: String(archive), offset, length: end - start },
            start - address,
          );
        }
      }
    });
  }

  /** Whether the main chip has the top screen. */
  get mainOnTop(): boolean {
    return ((this.power.halves[0] ?? 0) & 0x8000) !== 0;
  }

  /** Whether a 2D chip is switched on. */
  isOn(chip: Chip): boolean {
    return ((this.power.halves[0] ?? 0) & (chip === this.main ? 2 : 0x200)) !== 0;
  }

  /** How a bank (0 to 8) is used: its purpose and place, or -1 when it is off. */
  private use(bank: number): { purpose: number; place: number } | undefined {
    const control = this.bankUse.bytes[bank < 7 ? bank : bank + 1] ?? 0;
    return control & 0x80 ? { purpose: control & 7, place: (control >> 3) & 3 } : undefined;
  }

  /** Where in `banks` each 128 KB of the texture memory is, or -1. */
  textureSlots(): number[] {
    return textureSlots(this.bankUse.bytes);
  }

  texturePaletteSlots(): number[] {
    return texturePaletteSlots(this.bankUse.bytes);
  }

  /** Where in `banks` a background's extended palettes are (slot 0 to 3), or -1. */
  extendedBackgroundPalette(chip: Chip, slot: number): number {
    if (chip === this.second) return this.use(7)?.purpose === 2 ? BANK_START[7] + slot * 0x2000 : -1;
    if (this.use(4)?.purpose === 4) return BANK_START[4] + slot * 0x2000;
    for (const bank of [5, 6] as const) {
      const use = this.use(bank);
      if (use?.purpose === 4 && slot >> 1 === (use.place & 1)) return BANK_START[bank] + (slot & 1) * 0x2000;
    }
    return -1;
  }

  /** Where in `banks` the sprites' extended palettes are, or -1. */
  extendedSpritePalette(chip: Chip): number {
    if (chip === this.second) return this.use(8)?.purpose === 3 ? BANK_START[8] : -1;
    for (const bank of [5, 6] as const) if (this.use(bank)?.purpose === 5) return BANK_START[bank];
    return -1;
  }
}
