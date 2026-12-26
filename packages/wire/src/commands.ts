import { MAX_DRAWING, type Scene } from "./picture.ts";

type Kind = {
  args: number;
  size: (raw: Uint32Array, at: number) => number;
  draw: (raw: Uint32Array, at: number, out: Uint32Array, to: number) => void;
};

export const DRAW_GLYPH = 0xf3;
export const MODEL_CONFIG = 0x10f4;
export const MODEL_LIGHTS = 0xcf4;
export const DRAW_SPRITE = 0xf5;
export const DRAW_FADE = 0xf6;

// SubmitModelConfig uses several ordinary headers so that a sparse update
// can change the camera without resending the lights or object transform.
const config: Kind = { args: 61, size: () => 77, draw: model };
export const COMMANDS: Record<number, Kind> = {
  [DRAW_GLYPH]: { args: 8, size: () => 64, draw: (r, i, out, to) => out.set(glyph(r, i), to) },
  [MODEL_CONFIG & 255]: config,
  [DRAW_SPRITE]: { args: 7, size: () => 42, draw: (r, i, out, to) => out.set(sprite(r, i), to) },
  [DRAW_FADE]: { args: 3, size: fadeSize, draw: (r, i, out, to) => out.set(fade(r, i), to) },
};

export function configArgs(raw: Uint32Array, i: number) {
  if (
    raw[i] !== MODEL_CONFIG ||
    raw[i + 17] !== 0xc17 ||
    raw[i + 30] !== MODEL_LIGHTS ||
    raw[i + 43] !== 0xc19 ||
    raw[i + 56] !== 0x31b ||
    raw[i + 60] !== 0x12a ||
    i + 62 > raw.length
  )
    throw Error("Invalid model configuration");
  return config.args;
}

const LIGHTS = [0x132, 0x132, 0x132, 0x132, 0x130, 0x131, 0x129, 0x160, 0x133, 0x133, 0x133, 0x133];
function model(raw: Uint32Array, i: number, out: Uint32Array, to: number) {
  out.set([0x110, 0, 0x1016], to);
  out.set(raw.subarray(i + 1, i + 17), to + 3);
  out.set([0x110, 2], to + 19);
  out.set(raw.subarray(i + 17, i + 30), to + 21);
  to += 34;
  for (let j = 0; j < LIGHTS.length; j++) {
    out[to++] = LIGHTS[j] ?? 0;
    out[to++] = raw[i + 31 + j] ?? 0;
  }
  out.set(raw.subarray(i + 43, i + 62), to);
}

export type Command = { at: number; kind: Kind; size: number };

/** Positions refer to the displayed buffer only after all commands expand. */
export function expandedScene(scene: Scene, commands: readonly Command[]): Scene {
  if (!scene.hero || !commands.length) return scene;
  const [begin, end] = scene.hero;
  let start = begin,
    stop = end;
  for (const { at, kind, size } of commands) {
    if (at >= end) break;
    const after = at + 1 + kind.args;
    const shift = size - (1 + kind.args);
    if (after <= begin) start += shift;
    else if (at < begin || after > end || kind !== config) throw Error("Invalid command inside Hero");
    stop += shift;
  }
  return stop === end ? scene : { ...scene, hero: [start, stop] };
}

export function expandCommands(raw: Uint32Array, commands: readonly Command[]) {
  if (!commands.length) return raw;
  let length = raw.length;
  for (const { kind, size } of commands) length += size - (1 + kind.args);
  if (length > MAX_DRAWING) throw Error("Oversized drawing");
  const out = new Uint32Array(length);
  let from = 0,
    to = 0;
  for (const { at, kind, size } of commands) {
    out.set(raw.subarray(from, at), to);
    to += at - from;
    from = at + 1 + kind.args;
    kind.draw(raw, at, out, to);
    to += size;
  }
  out.set(raw.subarray(from), to);
  return out;
}

/** One visible 16x16 message letter. The texture and palette are offsets
 * in the viewer's display banks, populated from the viewer's own ROM. */
function glyph(raw: Uint32Array, at: number) {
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
  return [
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
  ];
}

/** One visible piece of an animated sprite, including battle numbers and target cursors. */
function sprite(raw: Uint32Array, at: number) {
  const texture = raw[at + 1] ?? 0;
  const palette = raw[at + 2] ?? 0;
  const piece = raw[at + 3] ?? 0;
  const style = raw[at + 4] ?? 0;
  const polygon = raw[at + 5] ?? 0;
  const alpha = raw[at + 6] ?? 0;
  const tint = raw[at + 7] ?? 0;
  const x = (piece >>> 16) & 255,
    y = piece >>> 24;
  const w = piece & 15,
    h = (piece >>> 4) & 15;
  const format = style & 0xffff,
    transparent = style >>> 16;
  const image = (texture >>> 3) | (format << 26) | (w << 20) | (h << 23) | (transparent << 29);
  // Texture coordinates have four fractional bits, positions have twelve.
  const u = (128 << w) & 0xffff,
    v = (128 << h) << 16;
  // biome-ignore format: one transform or vertex per line
  return [
    0x11, 0x12a, image, 0x12b, palette >>> (format === 2 ? 3 : 4),
    0x129, 0x80c0 | (polygon << 24) | ((alpha & 31) << 16),
    0x31c, x << 12, y << 12, 0, 0x31b, 32768 << w, 32768 << h, 4096,
    0x140, 1, 0x120, tint,
    0x122, 0, 0x223, 0x10000000, 0,
    0x122, u, 0x223, 0x10001000, 0,
    0x122, u | v, 0x223, 4096, 0,
    0x122, v, 0x223, 0, 0,
    0x41, 0x112, 1,
  ];
}

// Scene fades draw a second pass at full opacity. Menu fades sit behind
// the interface. Church fades need only the ordinary full-screen quad.
const SCENE = 0,
  CHURCH = 1,
  MENU = 2;

function fadeSize(raw: Uint32Array, at: number) {
  switch (raw[at + 1]) {
    case SCENE:
      return raw[at + 3] === 31 ? 54 : 28;
    case CHURCH:
      return 28;
    case MENU:
      return 32;
    default:
      throw Error("Invalid fade");
  }
}

function fade(raw: Uint32Array, at: number) {
  const layer = raw[at + 1],
    colour = raw[at + 2] ?? 0,
    alpha = raw[at + 3] ?? 0;
  const polygon = layer === SCENE ? 0x3a0080c0 : 0xc0;
  // biome-ignore format: one transform or vertex per line
  const quad = [
    0x11, ...(layer === MENU ? [0x31c, 0, 0, -0x80000] : []),
    0x31b, 256 << 12, 192 << 12, 0, 0x140, 1, 0x120, colour,
    0x223, 0x10001000, 0, 0x223, 0x1000f000, 0,
    0x223, 0xf000f000, 0, 0x223, 0xf0001000, 0,
    0x41, 0x112, 1,
  ];
  const words = [0x12a, 0x900000, 0x129, polygon | (alpha << 16), ...quad];
  if (layer === SCENE && alpha === 31) words.push(0x129, polygon, ...quad);
  return words;
}
