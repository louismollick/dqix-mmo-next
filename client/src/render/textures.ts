/** Materials and immediate draws use the same named texture sets. */

import { BITS, COLOURS, formatOf, heightOf, PALETTES, widthOf } from "@dqix/wire/ghost";
import { type Textures as Sets, select, textureBytes } from "@dqix/wire/textures";
import type { TextBox } from "../game/reader-text";
import type { Polygons } from "./geometry.ts";
import { type Ink, inkTexture } from "./ink.ts";
import { type Caption, captions } from "./labels.ts";
import type { Letter } from "./letters.ts";

export { formatOf, heightOf, widthOf };

/** Formats 1 and 6 have see-through levels, so anything drawn with them counts as see-through. */
export const hasLevels = (image: number) => formatOf(image) === 1 || formatOf(image) === 6;

/** A letter of a text in 3D is a texture of 16 x 16 dots and 16 colours. */
const mayBeLetter = (image: number) =>
  formatOf(image) === 3 && widthOf(image) === 16 && heightOf(image) === 16;

/** The bits of TEXIMAGE_PARAM that say which dots a texture has (the others are how it repeats). */
const DOTS = 0x3ff00000;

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

function halves(bytes: Uint8Array) {
  return new Uint16Array(bytes.buffer, bytes.byteOffset, bytes.length >> 1);
}

function blocksOf(address: number) {
  return 0x20000 + ((address & 0x1ffff) >> 1) + (address >= 0x40000 ? 0x10000 : 0);
}

/** A palette can combine the base, hair, eyes and skin from different ROM slices. */
function name(sets: Sets, at: number, length: number) {
  return select(sets, at, at + length)
    .map((s) => `${s.start - at}.${s.offset}.${s.end - s.start}.${s.name}`)
    .join(",");
}

function letter(ink: Ink, sets: Sets, image: number, palette: number, by: number) {
  if (!mayBeLetter(image)) return;
  const address = (image & 0xffff) << 3;
  const [set] = select(sets, address, address + 1);
  const ref = set?.glyphs.find((g) => g.address === 0x06800000 + set.offset);
  if (!ref) return;
  const [colour = 0] = halves(textureBytes(sets, PALETTES + (palette << 4) + 30, 2));
  return inkTexture(ink, ref, RGB[colour & 0x7fff] ?? 0, by);
}

function textureKey(sets: Sets, image: number, palette: number) {
  const format = formatOf(image);
  const at = (image & 0xffff) << 3;
  const length = (widthOf(image) * heightOf(image) * (BITS[format] ?? 0)) >> 3;
  let key = `${image & DOTS} ${name(sets, at, length)}`;
  if (format === 5) key += ` ${name(sets, blocksOf(at), length >> 1)}`;
  const colours = PALETTES + (palette << (format === 2 ? 3 : 4));
  return `${key} ${name(sets, colours, format === 5 ? 0x10000 : (COLOURS[format] ?? 0) * 2)}`;
}

/** The dots as red, green, blue, alpha bytes, row by row. */
export function decodeTexture(sets: Sets, image: number, palette: number): Uint32Array<ArrayBuffer> {
  const format = formatOf(image);
  const width = widthOf(image);
  const count = width * heightOf(image);
  const address = (image & 0xffff) << 3;
  const out = new Uint32Array(count);
  const dots = textureBytes(sets, address, (count * (BITS[format] ?? 0)) >> 3);
  if (format === 5) {
    decodeBlocks(sets, out, width, dots, address, palette << 4);
    return out;
  }
  if (format === 7) {
    for (let i = 0; i < count; i++) {
      const c = (dots[i * 2] ?? 0) | ((dots[i * 2 + 1] ?? 0) << 8);
      out[i] = c & 0x8000 ? (RGB[c & 0x7fff] ?? 0) : 0;
    }
    return out;
  }
  const bytes = textureBytes(
    sets,
    PALETTES + (palette << (format === 2 ? 3 : 4)),
    (COLOURS[format] ?? 0) * 2,
  );
  const colours = Uint32Array.from(halves(bytes), (c) => (RGB[c & 0x7fff] ?? 0) & 0xffffff);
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
function decodeBlocks(
  sets: Sets,
  out: Uint32Array,
  width: number,
  dots: Uint8Array,
  address: number,
  palette: number,
) {
  const count = dots.length >> 2;
  const infos = halves(textureBytes(sets, blocksOf(address), count * 2));
  const colours = halves(textureBytes(sets, PALETTES + palette, 0x10000));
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
type Kept = {
  texture: WebGLTexture;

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
  private sets: Sets = [];
  private readonly names = new Map<number, string>();
  bind(sets: Sets) {
    if (this.sets === sets) return;
    this.sets = sets;
    this.names.clear();
  }
  private frame = 0;
  private inkScale = 1;
  /** Bytes on the graphics card, for measuring. */
  bytes = 0;

  constructor(
    private readonly gl: WebGL2RenderingContext,
    /** Draws the textures that are letters sharper; without it they stay as they are. */
    private readonly ink?: Ink,
  ) {}

  /** `scale`: how many times larger letters are to be drawn. */
  begin(scale: number) {
    const inkScale = Math.min(scale, 8);
    this.text.length = 0;
    this.inkScale = inkScale;
    this.frame++;
    if (this.frame % 60 && this.bytes <= 16 << 20) return;
    for (const [key, kept] of this.kept) {
      if (this.frame - kept.usedAt < (this.bytes > 16 << 20 ? 2 : KEEP)) continue;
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
    const scale = this.ink && (caption || mayBeLetter(image)) ? this.inkScale : 1;
    let key: string;
    if (caption) key = `word ${caption.width} ${caption.height} ${caption.colour} ${scale} ${caption.text}`;
    else {
      const id = (image >>> 0) * 8192 + palette;
      let name = this.names.get(id);
      if (name === undefined) {
        name = textureKey(this.sets, image, palette);
        this.names.set(id, name);
      }
      key = `${scale} ${name}`;
    }
    let kept = this.kept.get(key);
    if (!kept) {
      const [width, height] = [widthOf(image), heightOf(image)];
      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      const by = this.inkScale;
      let bytes: Uint8Array<ArrayBuffer> | Uint8ClampedArray<ArrayBuffer>;
      let glyph: Letter | undefined;
      if (caption && this.ink) bytes = this.ink.caption(caption, by);
      else {
        const inked = this.ink && letter(this.ink, this.sets, image, palette, by);
        glyph = inked?.letter;
        bytes = new Uint8Array((inked?.dots ?? decodeTexture(this.sets, image, palette)).buffer);
      }
      const isLetter = !!glyph || !!caption;
      const scale = isLetter ? by : 1;
      const wide = (caption?.width ?? width) * scale,
        high = (caption?.height ?? height) * scale;
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, wide, high, 0, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
      this.bytes += bytes.length;
      kept = {
        texture,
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
