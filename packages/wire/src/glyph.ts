import type { Scene } from "./picture.ts";

/** One visible 16x16 message letter. The texture and palette are offsets
 * in the viewer's display banks, populated from the viewer's own ROM. */
export const DRAW_GLYPH = 0xf3;
export const GLYPH_WORDS = 8;
const QUAD = 64;
const EXTRA = QUAD - (1 + GLYPH_WORDS);

/** Drawing offsets on the wire count letters before expansion. */
export function glyphScene(scene: Scene, letters: readonly number[]): Scene {
  if (!scene.hero || !letters.length) return scene;
  const [begin, end] = scene.hero;
  let shift = 0;
  for (const at of letters) {
    if (at >= end) break;
    if (at + 1 + GLYPH_WORDS > begin) throw Error("Message glyph inside Hero");
    shift += EXTRA;
  }
  return shift ? { ...scene, hero: [begin + shift, end + shift] } : scene;
}

export function expandGlyphs(raw: Uint32Array, letters: readonly number[]) {
  if (!letters.length) return raw;
  const length = raw.length + EXTRA * letters.length;
  if (length > 0x20000) throw Error("Oversized drawing");
  const out = new Uint32Array(length);
  let from = 0,
    to = 0;
  for (const at of letters) {
    out.set(raw.subarray(from, at), to);
    to += at - from;
    from = at + 1 + GLYPH_WORDS;
    const x = raw[at + 1] ?? 0;
    const y = (raw[at + 2] ?? 0) | 0;
    const z = raw[at + 3] ?? 0;
    const texture = raw[at + 4] ?? 0;
    const palette = raw[at + 5] ?? 0;
    const colour = raw[at + 6] ?? 0;
    const alpha = raw[at + 7] ?? 0;
    const top = (raw[at + 8] ?? 0) | 0;
    // Scroll clips both the texture (4 fractional bits) and the unit
    // quad (12 fractional bits), anchored at its bottom edge.
    const hidden = Math.max(0, Math.min(16, top - y));
    const v = hidden << 20;
    const height = (16 - hidden) << 24;
    // biome-ignore format: one transform or vertex per line
    out.set([
      0x11, 0x31c, x << 12, y << 12, (z + 1024) << 12, 0x31b, 4096, 4096, 4096,
      0x11, 0x31c, 0, 65536, 0, 0x31b, 4096, -4096, 4096,
      0x11, 0x130, 0x7fffffff, 0x131, 0x4210,
      0x12a, 0x6c900000 | (texture >>> 3), 0x12b, palette >>> 4,
      0x129, 0x3e0000c0 | (alpha << 16), 0x31b, 65536, 65536, 4096,
      0x140, 1, 0x120, colour,
      0x122, v, 0x223, height, 0,
      0x122, v | 256, 0x223, height | 4096, 0,
      0x122, 0x1000100, 0x223, 4096, 0,
      0x122, 0x1000000, 0x223, 0, 0,
      0x41, 0x112, 1, 0x112, 1, 0x112, 1,
    ], to);
    to += QUAD;
  }
  out.set(raw.subarray(from), to);
  return out;
}
