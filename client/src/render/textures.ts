/** The 3D chip's textures: decoded from video memory, kept on the graphics card until their bytes change. */
import { BITS, COLOURS, formatOf, heightOf, widthOf } from "@dqix/wire/ghost";
import type { TextBox } from "../game/reader-text";
import type { Polygons } from "./geometry.ts";
import { type Ink, inkTexture } from "./ink.ts";
import { type Caption, captions } from "./labels.ts";
import type { Letter } from "./letters.ts";
import type { Memory } from "./memory.ts";

export { formatOf, heightOf, widthOf };

type Banks = Pick<Memory, "banks" | "now" | "textureSlots" | "texturePaletteSlots">;

/** Formats 1 and 6 have see-through levels, so anything drawn with them counts as see-through. */
export const hasLevels = (image: number) => formatOf(image) === 1 || formatOf(image) === 6;

/** A letter of a text in 3D is a texture of 16 x 16 dots and 16 colours. */
const mayBeLetter = (image: number) =>
  formatOf(image) === 3 && widthOf(image) === 16 && heightOf(image) === 16;

/** The bits of TEXIMAGE_PARAM that say which dots a texture has (the others are how it repeats). */
const DOTS = 0x3ff0ffff;

const texel = (colour: number, alpha: number) => {
  const wide = (c: number) => Math.round(((c & 31) * 255) / 31);
  return ((alpha << 24) | (wide(colour >> 10) << 16) | (wide(colour >> 5) << 8) | wide(colour)) >>> 0;
};
/** Every 15-bit colour as red, green, blue bytes, solid. */
const RGB = Uint32Array.from({ length: 0x8000 }, (_, c) => texel(c, 255));
const LEVEL = Uint32Array.from({ length: 32 }, (_, a) => (Math.round((a * 255) / 31) << 24) >>> 0);

/** `pa` parts of a colour with `pb` of another, of 8. */
function between(a: number, b: number, pa: number, pb: number): number {
  let out = 0;
  for (const mask of [0x1f, 0x3e0, 0x7c00]) out |= (((a & mask) * pa + (b & mask) * pb) >> 3) & mask;
  return out;
}

/** Reads the texture memory through the banks it is made of. */
class TextureMemory {
  private readonly dots: number[];
  private readonly palettes: number[];

  constructor(private readonly memory: Banks) {
    this.dots = memory.textureSlots();
    this.palettes = memory.texturePaletteSlots();
  }

  private pieces(slots: number[], size: number, from: number, length: number) {
    const out: { at: number; to: number; length: number }[] = [];
    for (let done = 0; done < length; ) {
      const here = from + done;
      const part = Math.min(length - done, size - (here % size));
      out.push({ at: slots[Math.floor(here / size)] ?? -1, to: done, length: part });
      const last = out[out.length - 1];
      if (last && last.at >= 0) last.at += here % size;
      done += part;
    }
    return out;
  }

  private read(slots: number[], size: number, from: number, length: number): Uint8Array {
    const out = new Uint8Array(length);
    for (const piece of this.pieces(slots, size, from, length))
      if (piece.at >= 0)
        out.set(this.memory.banks.bytes.subarray(piece.at, piece.at + piece.length), piece.to);
    return out;
  }

  private changed(slots: number[], size: number, from: number, length: number): number {
    let last = 0;
    for (const piece of this.pieces(slots, size, from, length))
      if (piece.at >= 0) last = Math.max(last, this.memory.banks.changedAt(piece.at, piece.length));
    return last;
  }

  /** Where the blocks' palette numbers of a 4x4 compressed texture are. */
  private static blocksOf(address: number) {
    return 0x20000 + ((address & 0x1ffff) >> 1) + (address >= 0x40000 ? 0x10000 : 0);
  }

  /** When the bytes a texture is made of last changed. */
  changedAt(image: number, palette: number): number {
    const format = formatOf(image);
    const address = (image & 0xffff) << 3;
    const length = (widthOf(image) * heightOf(image) * (BITS[format] ?? 0)) >> 3;
    let last = this.changed(this.dots, 0x20000, address, length);
    if (format === 5) {
      last = Math.max(last, this.changed(this.dots, 0x20000, TextureMemory.blocksOf(address), length >> 1));
      return Math.max(last, this.changed(this.palettes, 0x4000, palette << 4, 0x10000));
    }
    const colours = COLOURS[format] ?? 0;
    return Math.max(
      last,
      this.changed(this.palettes, 0x4000, palette << (format === 2 ? 3 : 4), colours * 2),
    );
  }

  letter(ink: Ink, image: number, palette: number, by: number) {
    if (!mayBeLetter(image)) return;
    const address = (image & 0xffff) << 3;
    const slot = this.dots[address >> 17] ?? -1;
    if (slot < 0) return;
    const ref = this.memory.banks.glyphs.get(slot + (address & 0x1ffff));
    if (!ref) return;
    const bytes = this.read(this.palettes, 0x4000, (palette << 4) + 30, 2);
    return inkTexture(ink, ref, RGB[(new Uint16Array(bytes.buffer)[0] ?? 0) & 0x7fff] ?? 0, by);
  }

  /** The dots as red, green, blue, alpha bytes, row by row. */
  decode(image: number, palette: number): Uint32Array<ArrayBuffer> {
    const format = formatOf(image);
    const width = widthOf(image);
    const count = width * heightOf(image);
    const address = (image & 0xffff) << 3;
    const out = new Uint32Array(count);
    const dots = this.read(this.dots, 0x20000, address, (count * (BITS[format] ?? 0)) >> 3);
    if (format === 5) {
      this.decodeBlocks(out, width, dots, address, palette << 4);
      return out;
    }
    if (format === 7) {
      for (let i = 0; i < count; i++) {
        const c = (dots[i * 2] ?? 0) | ((dots[i * 2 + 1] ?? 0) << 8);
        out[i] = c & 0x8000 ? (RGB[c & 0x7fff] ?? 0) : 0;
      }
      return out;
    }
    const bytes = this.read(
      this.palettes,
      0x4000,
      palette << (format === 2 ? 3 : 4),
      (COLOURS[format] ?? 0) * 2,
    );
    const colours = Uint32Array.from(new Uint16Array(bytes.buffer), (c) => (RGB[c & 0x7fff] ?? 0) & 0xffffff);
    const bits = BITS[format] ?? 8;
    const each = 8 / bits;
    const isFirstClear = (image & (1 << 29)) !== 0;
    for (let i = 0; i < count; i++) {
      const dot = ((dots[Math.floor(i / each)] ?? 0) >> ((i % each) * bits)) & ((1 << bits) - 1);
      if (format === 1) {
        const level = dot >> 5;
        out[i] = (colours[dot & 31] ?? 0) + (LEVEL[(level << 2) | (level >> 1)] ?? 0);
      } else if (format === 6) out[i] = (colours[dot & 7] ?? 0) + (LEVEL[dot >> 3] ?? 0);
      else out[i] = (colours[dot] ?? 0) + (dot === 0 && isFirstClear ? 0 : 0xff000000);
    }
    return out;
  }

  /** Format 5: blocks of 4 x 4 dots, each with two or four colours of its own. */
  private decodeBlocks(out: Uint32Array, width: number, dots: Uint8Array, address: number, palette: number) {
    const count = dots.length >> 2;
    const infos = new Uint16Array(
      this.read(this.dots, 0x20000, TextureMemory.blocksOf(address), count * 2).buffer,
    );
    const colours = new Uint16Array(this.read(this.palettes, 0x4000, palette, 0x10000).buffer);
    for (let block = 0; block < count; block++) {
      const info = infos[block] ?? 0;
      const at = (info & 0x3fff) << 1;
      const [a = 0, b = 0, c = 0, d = 0] = colours.subarray(at, at + 4);
      const mode = info >> 14;
      const third = mode === 1 ? between(a, b, 4, 4) : mode === 3 ? between(a, b, 5, 3) : c;
      const fourth = mode === 3 ? between(a, b, 3, 5) : d;
      const four = [a, b, third, fourth].map((colour) => RGB[colour & 0x7fff] ?? 0);
      if (mode < 2) four[3] = 0;
      const x = (block % (width >> 2)) * 4;
      const y = Math.floor(block / (width >> 2)) * 4;
      for (let row = 0; row < 4; row++)
        for (let i = 0; i < 4; i++)
          out[(y + row) * width + x + i] = four[((dots[block * 4 + row] ?? 0) >> (i * 2)) & 3] ?? 0;
    }
  }
}

/** The dots of one texture as red, green, blue, alpha bytes. */
export function decodeTexture(memory: Banks, image: number, palette: number): Uint32Array<ArrayBuffer> {
  return new TextureMemory(memory).decode(image, palette);
}

type Kept = {
  texture: WebGLTexture;
  drawnAt: number;
  usedAt: number;
  bytes: number;
  /** It is a letter, drawn sharp: larger than the DS's, and with see-through edges. */
  isLetter: boolean;
  glyph?: Letter | undefined;
};

/** A texture not used for this many pictures is thrown away. */
const KEEP = 600;

/** The textures on the graphics card. Call `begin` once for each picture, then `get` for each texture. */
export class Textures {
  private readonly kept = new Map<string, Kept>();
  private source: TextureMemory;
  private slots = "";
  private frame = 0;
  private inkScale = 1;
  /** Bytes on the graphics card, for measuring. */
  bytes = 0;

  constructor(
    private readonly gl: WebGL2RenderingContext,
    private readonly memory: Banks,
    /** Draws the textures that are letters sharper; without it they stay as they are. */
    private readonly ink?: Ink,
  ) {
    this.source = new TextureMemory(memory);
  }

  /** `scale`: how many times larger letters are to be drawn. */
  begin(scale: number) {
    const inkScale = Math.min(scale, 8);
    if (this.ink && inkScale !== this.inkScale)
      for (const kept of this.kept.values()) if (kept.isLetter) kept.drawnAt = -1;
    this.text.length = 0;
    this.inkScale = inkScale;
    this.frame++;
    this.source = new TextureMemory(this.memory);
    this.slots = `${this.memory.textureSlots()} ${this.memory.texturePaletteSlots()}`;
    if (this.frame % 60) return;
    for (const [key, kept] of this.kept) {
      if (this.frame - kept.usedAt < KEEP) continue;
      this.gl.deleteTexture(kept.texture);
      this.bytes -= kept.bytes;
      this.kept.delete(key);
    }
  }

  readonly text: TextBox[] = [];
  captions(polygons: Polygons) {
    if (!this.ink?.book) return;
    return captions(
      polygons,
      (image, palette) => this.get(image, palette).glyph,
      this.ink.fonts,
      this.ink.book,
      this.ink.names,
      this.text,
    );
  }

  get(image: number, palette: number, caption?: Caption): Kept {
    const { gl } = this;
    const key = caption
      ? `word ${caption.width} ${caption.height} ${caption.colour} ${caption.text}`
      : `${image & DOTS} ${palette} ${this.slots}`;
    let kept = this.kept.get(key);
    if (kept?.usedAt === this.frame) return kept;
    if (!kept || (caption ? kept.drawnAt < 0 : this.source.changedAt(image, palette) > kept.drawnAt)) {
      const [width, height] = [widthOf(image), heightOf(image)];
      const texture = kept?.texture ?? gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      const by = this.inkScale;
      let bytes: Uint8Array<ArrayBuffer> | Uint8ClampedArray<ArrayBuffer>;
      let glyph: Letter | undefined;
      if (caption && this.ink) bytes = this.ink.caption(caption, by);
      else {
        const inked = this.ink && this.source.letter(this.ink, image, palette, by);
        glyph = inked?.letter;
        bytes = new Uint8Array((inked?.dots ?? this.source.decode(image, palette)).buffer);
      }
      const isLetter = !!glyph || !!caption;
      const scale = isLetter ? by : 1;
      const wide = (caption?.width ?? width) * scale,
        high = (caption?.height ?? height) * scale;
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, wide, high, 0, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
      this.bytes += bytes.length - (kept?.bytes ?? 0);
      kept = {
        texture,
        drawnAt: this.memory.now,
        usedAt: 0,
        bytes: bytes.length,
        isLetter,
        glyph,
      };
      this.kept.set(key, kept);
    }
    kept.usedAt = this.frame;
    return kept;
  }

  dispose() {
    for (const kept of this.kept.values()) this.gl.deleteTexture(kept.texture);
    this.kept.clear();
    this.bytes = 0;
  }

  /** Whether a texture is a letter drawn sharp. */
  isLetter(image: number, palette: number): boolean {
    return this.ink !== undefined && mayBeLetter(image) && this.get(image, palette).isLetter;
  }
}
