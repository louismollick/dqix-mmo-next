import { GLYPH_SIZE } from "@dqix/rom/glyph";
import { type ArtReader, firstEndingAfter, type MessageGlyph } from "./art.ts";
import { Reader, type Writer } from "./bytes.ts";
import { PALETTES } from "./ghost.ts";
import { Kept } from "./kept.ts";

/** One set can supply many materials. A smaller upload (hair, eyes, skin)
 * replaces just its own keys and leaves the rest of the original set live. */
export type Binding = {
  start: number;
  end: number;
  offset: number;
  size: number;
  /** Base64 of the ROM slice or recipe. Safe to keep in a checkpoint. */
  name: string;
};

export function select<T extends Binding>(sets: readonly T[], start: number, end: number, move = 0) {
  const result: T[] = [];
  for (let i = firstEndingAfter(sets, start); i < sets.length; i++) {
    const set = sets[i];
    if (!set || set.start >= end) break;
    const at = Math.max(start, set.start);
    result.push({
      ...set,
      start: at + move,
      end: Math.min(end, set.end) + move,
      offset: set.offset + at - set.start,
    });
  }
  return result;
}

// Direct LCD display can show a 256 by 192 surface independently of
// the active materials. Keep its keys outside the image and palette ranges.
export const DISPLAY = 0x100000;
const LIMIT = PALETTES + 6 * 0x4000;

/** Merge two sorted lists. Send distances between changed keys. Zero
 * length releases a key. Only clipped bindings need an offset and size. */
export function writeTextures(out: Writer, sets: readonly Binding[], previous: readonly Binding[]) {
  if (sets !== previous) {
    let i = 0,
      last = -1;
    for (const set of sets) {
      let old = previous[i];
      while (old && old.start < set.start) {
        out.number(old.start - last);
        last = old.start;
        out.number(0);
        old = previous[++i];
      }
      if (old?.start === set.start) {
        i++;
        if (
          old.end === set.end &&
          old.offset === set.offset &&
          old.size === set.size &&
          old.name === set.name
        )
          continue;
      }
      out.number(set.start - last);
      last = set.start;
      const length = set.end - set.start;
      const recipe = Buffer.from(set.name, "base64");
      const clipped = length !== set.size;
      out.number(length);
      out.number(recipe.length * 2 + Number(clipped));
      if (clipped) {
        out.number(set.offset);
        out.number(set.size);
      }
      out.data(recipe);
    }
    for (const old of previous.slice(i)) {
      out.number(old.start - last);
      last = old.start;
      out.number(0);
    }
  }
  out.number(0);
}

type Source = { bytes: Uint8Array; glyphs: MessageGlyph[] };
type Texture = Binding & Source;
export type Textures = readonly Texture[];

export class TextureReader {
  readonly #sources = new Kept<string, Source>(4 << 20, ({ bytes }) => Math.max(bytes.length, 256));

  constructor(private readonly art: ArtReader) {}

  resolve(set: Binding, encoded?: Uint8Array): Texture {
    const { name, size } = set;
    const source = this.#sources.get(name, () => {
      const recipe = new Reader(encoded ?? Uint8Array.from(atob(name), (c) => c.charCodeAt(0)));
      const glyphs: MessageGlyph[] = [];
      const bytes = this.art.read(recipe, size, 0, undefined, glyphs);
      if (!recipe.isDone) throw Error("Trailing texture recipe");
      return { bytes, glyphs };
    });
    if (source.bytes.length !== size) throw Error("Invalid texture size");
    return { ...set, ...source };
  }

  read(from: Reader, previous: Textures = [], display = false): Textures {
    let key = from.number();
    if (!key) return previous;
    const result: Texture[] = [];
    let i = 0,
      last = -1;
    for (; key; key = from.number()) {
      const start = last + key;
      last = start;
      while (i < previous.length && (previous[i]?.start ?? Infinity) < start) {
        const old = previous[i++];
        if (old) result.push(old);
      }
      if (previous[i]?.start === start) i++;
      const length = from.number();
      if (!length) continue;
      const end = start + length;
      if (end > (display && start >= DISPLAY ? DISPLAY + 256 * 192 * 2 : start < PALETTES ? PALETTES : LIMIT))
        throw Error("Invalid texture span");
      const header = from.number();
      const offset = header & 1 ? from.number() : 0,
        size = header & 1 ? from.number() : length;
      // Uploads are whole words. Palette colours and compressed texture
      // indices are read as 16-bit values even after clipping.
      if (size > LIMIT || size & 3 || (start | offset | length) & 1 || offset + length > size)
        throw Error("Invalid texture range");
      const recipe = from.data(header >>> 1);
      let binary = "";
      for (const byte of recipe) binary += String.fromCharCode(byte);
      const name = btoa(binary);
      result.push(this.resolve({ start, end, size, offset, name }, recipe));
    }
    for (const old of previous.slice(i)) result.push(old);
    for (let i = 1; i < result.length; i++)
      if ((result[i - 1]?.end ?? 0) > (result[i]?.start ?? 0)) throw Error("Overlapping texture bindings");
    return result;
  }
}

/** A later upload can overwrite just part of a letter. Only a complete
 * original glyph can be replaced with sharp text. */
export function textureGlyph(sets: Textures, start: number) {
  const set = sets[firstEndingAfter(sets, start)];
  if (!set || set.start > start || set.end < start + GLYPH_SIZE) return;
  return set.glyphs.find((g) => g.offset === set.offset + start - set.start);
}

/** Most materials select one slice. Only patched or split textures need a copy. */
export function textureBytes(sets: Textures, start: number, length: number): Uint8Array {
  const index = firstEndingAfter(sets, start);
  const set = sets[index];
  if (set && set.start <= start && set.end >= start + length) {
    const offset = set.offset + start - set.start;
    return set.bytes.subarray(offset, offset + length);
  }
  const bytes = new Uint8Array(length);
  for (const s of select(sets, start, start + length))
    bytes.set(s.bytes.subarray(s.offset, s.offset + s.end - s.start), s.start - start);
  return bytes;
}
