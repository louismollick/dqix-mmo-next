import { MAX_DRAWING, type Scene } from "./picture.ts";

type Kind = {
  args: number;
  size: (raw: Uint32Array, at: number) => number;
  draw: (raw: Uint32Array, at: number, out: Uint32Array, to: number, setup: number) => void;
};

export const DRAW_GLYPH = 0xf3;
export const MODEL_CONFIG = 0x10f4;
export const MODEL_LIGHTS = 0xcf4;
export const DRAW_SPRITE = 0xf5;
export const DRAW_FADE = 0xf6;
export const TEXTURE_TRANSFORM = 0xf8;
export const DRAW_WINDOW = 0x16f9;
export const DRAW_BILLBOARD = 0xfa;
export const DRAW_MESSAGE = 0x2fb;
export const DRAW_SKY = 0xfc;
export const DRAW_NPC_PIECE = 0xfd;
export const REUSE_LIGHTING = 0xfe;

// SubmitModelConfig uses several ordinary headers so that a sparse update
// can change the camera without resending the lights or object transform.
const config: Kind = { args: 61, size: () => 77, draw: model };
const texture: Kind = {
  args: 9,
  size: (raw, at) => {
    const type = (raw[at + 1] ?? 0) >>> 4;
    if (type > 3) throw Error("Invalid texture transform");
    return type === 1 ? 17 : 21;
  },
  draw: textureMatrix,
};
export const COMMANDS: Record<number, Kind> = {
  [DRAW_NPC_PIECE]: { args: 7, size: () => 38, draw: npcPiece },
  [DRAW_SKY]: { args: 3, size: () => 44, draw: sky },
  [DRAW_BILLBOARD]: { args: 7, size: () => 25, draw: billboard },
  [DRAW_WINDOW & 255]: { args: DRAW_WINDOW >>> 8, size: windowSize, draw: drawWindow },
  [DRAW_GLYPH]: { args: 8, size: () => 64, draw: drawGlyph },
  [DRAW_MESSAGE & 255]: { args: 2, size: () => 64, draw: drawMessage },
  [MODEL_CONFIG & 255]: config,
  // The placement and texture still follow as ordinary commands so
  // a captured guest's texture remains visible to the asset collector.
  [REUSE_LIGHTING]: {
    args: 0,
    size: () => 58,
    draw: (_raw, _i, out, to, setup) => {
      if (setup < 0) throw Error("Missing model configuration");
      out.copyWithin(to, setup, setup + 58);
    },
  },
  [TEXTURE_TRANSFORM]: texture,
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

// Two screen-wide quads meet at the horizon. The shorter side reaches
// only part of the outer colour. Preserve the game's single-precision
// fade and truncation, including horizons outside the viewport.
function sky(raw: Uint32Array, at: number, out: Uint32Array, to: number) {
  const colours = raw[at + 1] ?? 0;
  const scale = ((raw[at + 2] ?? 0) | 0) / 4096;
  const center = (raw[at + 3] ?? 0) | 0;
  const fraction = Math.min(center, 4096 - center) / 4096;
  let outer = 0,
    inner = 0,
    edge = 0;
  for (let shift = 0; shift <= 10; shift += 5) {
    const a = (colours >>> shift) & 31;
    const b = (colours >>> (shift + 16)) & 31;
    const middle = Math.trunc(b * scale);
    const delta = Math.fround(2 * (a - b) * scale);
    outer |= Math.trunc(a * scale) << shift;
    inner |= middle << shift;
    edge |= ((middle + Math.trunc(Math.fround(delta * fraction))) & 255) << shift;
  }
  const bottom = (center >= 2048 ? edge : outer) & 65535;
  const top = (center >= 2048 ? outer : edge) & 65535;
  const left = center << 16,
    right = left | 4096;
  // biome-ignore format: one pair of vertices per line
  out.set([
    0x11, 0x31c, 0, 0, -4194304, 0x31b, 1048576, 786432, 4096, 0x140, 1,
    0x120, bottom, 0x223, 0x10000000, 4096, 0x223, 0x10001000, 4096,
    0x120, inner & 65535, 0x223, right, 4096, 0x223, left, 4096,
    0x223, left, 4096, 0x223, right, 4096,
    0x120, top, 0x223, 4096, 4096, 0x223, 0, 4096,
    0x41, 0x112, 1,
  ], to);
}

// Axis-aligned scenery shares a camera-facing up vector. Freely
// facing sprites have independent scales on the three axes.
function billboard(raw: Uint32Array, at: number, out: Uint32Array, to: number) {
  const free = raw[at + 1];
  if (free !== 0 && free !== 1) throw Error("Invalid billboard");
  const x = raw[at + 2] ?? 0,
    y = raw[at + 3] ?? 0,
    z = raw[at + 4] ?? 0;
  out.set([0x110, 0, 0x11, 0x15, 0x112, 1, 0x110, 2, 0xc17], to);
  out.set(free ? [x, 0, 0, 0, y, 0, 0, 0, z] : [4096, 0, 0, x, y, z, 0, -z, y], to + 9);
  out.set(raw.subarray(at + 5, at + 8), to + 18);
  out.set([0x31b, 4096, 4096, 4096], to + 21);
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

// Fixed-point products round down before wrapping to a signed register.
// Large scale factors can exceed the exact integer range of a JS number.
function product(a: number, b: number, bits = 12, c = 0, d = 0) {
  const x = a * b,
    y = c * d;
  if (Math.abs(x) + Math.abs(y) <= Number.MAX_SAFE_INTEGER) return Math.floor((x + y) / (1 << bits)) | 0;
  const sum = BigInt(a) * BigInt(b) + BigInt(c) * BigInt(d);
  return Number(BigInt.asIntN(32, sum >> BigInt(bits)));
}

function textureMatrix(raw: Uint32Array, at: number, out: Uint32Array, to: number) {
  const flags = raw[at + 1] ?? 0,
    load = flags & 8;
  const stride = flags >>> 4 === 1 ? 3 : 4;
  out[to] = 0x110;
  out[to + 1] = 3;
  out[to + 2] = stride === 3 ? (load ? 0xc17 : 0xc19) : load ? 0x1016 : 0x1018;
  writeTextureMatrix(raw, at + 1, out, to + 3, stride);
  out[to + 3 + 4 * stride] = 0x110;
  out[to + 4 + 4 * stride] = 2;
}

/** A material maps texture coordinates by a 2D affine transform. The
 * convention selects the pivot, rotation direction and offset units. */
export function writeTextureMatrix(
  raw: Uint32Array,
  at: number,
  out: Uint32Array | Int32Array,
  to: number,
  stride: 3 | 4,
) {
  const flags = raw[at] ?? 0;
  const type = flags >>> 4;
  const size = raw[at + 1] ?? 0;
  const w = size & 65535,
    h = size >>> 16;
  const u = (raw[at + 2] ?? 0) | 0,
    v = (raw[at + 3] ?? 0) | 0;
  const sx = (raw[at + 4] ?? 0) | 0,
    sy = (raw[at + 5] ?? 0) | 0;
  const rotation = raw[at + 6] ?? 0;
  const sin = (rotation << 16) >> 16,
    cos = rotation >> 16;
  const x = (raw[at + 7] ?? 0) | 0,
    y = (raw[at + 8] ?? 0) | 0;

  if (stride === 4) out[to + 15] = 4096;
  if (type === 1) {
    // Origin-relative, with both offsets negated.
    out[to] = product(sx, u);
    out[to + stride + 1] = product(sy, v);
    out[to + stride * 3] = product(Math.imul(-w, product(sx, x, 8)), u);
    out[to + stride * 3 + 1] = product(Math.imul(-h, product(sy, y, 8)), v);
    return;
  }

  const a = product(sx, cos),
    b = product(sy, sin);
  const c = product(sx, sin),
    d = product(sy, cos);
  let tx: number, ty: number;
  if (type === 0) {
    // Rotate around the centre, scale from the lower left.
    tx = Math.imul(w, 8 * (sx - c - a) - product(sx, x, 8));
    ty = Math.imul(h, 8 * (8192 + b - d - sy) + product(sy, y, 8));
  } else if (type === 2) {
    // Translate relative to the centre before rotating and scaling.
    const dx = Math.imul(w, -2048 - x),
      dy = Math.imul(h, y - 2048);
    tx = (product(a, dx, 8, -c, dy) + w * 32768) | 0;
    ty = (product(b, dx, 8, d, dy) + h * 32768) | 0;
  } else {
    // Lower-left pivot. Round the rotated offset before applying scale.
    const dx = Math.floor((x * cos + y * sin) / 4096);
    const dy = flags & 2 ? -y | 0 : Math.floor((x * sin - y * cos) / 4096);
    tx = Math.imul(w * 16, c - product(sx, dx));
    ty = Math.imul(h * 16, 4096 - d - product(sy, dy));
  }

  // Aspect correction uses a rounded ratio and a 32-bit product.
  const sign = type === 0 ? -1 : 1;
  out[to] = product(a, u);
  out[to + 1] = product(Math.imul(sign * b, Math.round((h * 4096) / w)) >> 12, u);
  out[to + 4] = product(Math.imul(-sign * c, Math.round((w * 4096) / h)) >> 12, v);
  out[to + 5] = product(d, v);
  out[to + 12] = product(tx, u);
  out[to + 13] = product(ty, v);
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
    else if (at < begin || after > end || (kind !== config && kind !== texture))
      throw Error("Invalid command inside Hero");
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
    to = 0,
    setup = -1;
  for (const { at, kind, size } of commands) {
    out.set(raw.subarray(from, at), to);
    to += at - from;
    from = at + 1 + kind.args;
    if (kind === config) setup = to;
    kind.draw(raw, at, out, to, setup);
    to += size;
  }
  out.set(raw.subarray(from), to);
  return out;
}

// A precomposed message already has its texture offset in eight-byte units.
function drawMessage(raw: Uint32Array, at: number, out: Uint32Array, to: number) {
  const texture = 0x6e500000 | (raw[at + 1] ?? 0);
  out.set(messageQuad(0, 116, 0, 256, 128, texture, raw[at + 2] ?? 0, 0x7fff, 31, 0), to);
}

/** One visible 16x16 message letter. The texture and palette are offsets
 * in the viewer's display banks, populated from the viewer's own ROM. */
function drawGlyph(raw: Uint32Array, at: number, out: Uint32Array, to: number) {
  const x = raw[at + 1] ?? 0;
  const y = (raw[at + 2] ?? 0) | 0;
  const z = raw[at + 3] ?? 0;
  const texture = 0x6c900000 | ((raw[at + 4] ?? 0) >>> 3);
  const palette = raw[at + 5] ?? 0;
  const colour = raw[at + 6] ?? 0;
  const alpha = raw[at + 7] ?? 0;
  const top = (raw[at + 8] ?? 0) | 0;
  const hidden = Math.max(0, Math.min(16, top - y));
  out.set(messageQuad(x, y, z, 16, 16, texture, palette, colour, alpha, hidden), to);
}

// Scroll clips the texture and the unit quad, anchored at its bottom edge.
function messageQuad(
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  texture: number,
  palette: number,
  colour: number,
  alpha: number,
  hidden: number,
) {
  const top = hidden << 20,
    right = w << 4,
    bottom = h << 20;
  const height = (((h - hidden) * 4096) / h) << 16;
  // biome-ignore format: one transform or vertex per line
  return [
    0x11, 0x31c, x << 12, y << 12, (z + 1024) << 12, 0x31b, 4096, 4096, 4096,
    0x11, 0x31c, 0, h << 12, 0, 0x31b, 4096, -4096, 4096,
    0x11, 0x130, 0x7fffffff, 0x131, 0x4210,
    0x12a, texture, 0x12b, palette >>> 4,
    0x129, 0x3e0000c0 | (alpha << 16), 0x31b, w << 12, h << 12, 4096,
    0x140, 1, 0x120, colour,
    0x122, top, 0x223, height, 0,
    0x122, top | right, 0x223, height | 4096, 0,
    0x122, bottom | right, 0x223, 4096, 0,
    0x122, bottom, 0x223, 0, 0,
    0x41, 0x112, 1, 0x112, 1, 0x112, 1,
  ];
}

// An NPC can face either way. Reflect each piece about the full frame
// and reverse its texture coordinates without changing vertex order.
function npcPiece(raw: Uint32Array, at: number, out: Uint32Array, to: number) {
  const style = raw[at + 4] ?? 0;
  const position = raw[at + 5] ?? 0;
  const dimensions = raw[at + 6] ?? 0;
  const bounds = raw[at + 7] ?? 0;
  const w = dimensions & 65535,
    h = dimensions >>> 16;
  const x = position & 65535,
    y = position >>> 16;
  const flipX = style & 0x20000,
    flipY = style & 0x40000;
  const left = flipX ? (bounds & 65535) - w - x : x;
  const top = flipY ? (bounds >>> 16) - h - y : y;
  const u = (w << 4) & 65535,
    v = h << 20;
  const u0 = flipX ? u : 0,
    u1 = flipX ? 0 : u;
  const v0 = flipY ? 0 : v,
    v1 = flipY ? v : 0;
  // biome-ignore format: one transform or vertex per line
  out.set([
    0x11, 0x12a, raw[at + 1] ?? 0, 0x12b, raw[at + 2] ?? 0, 0x129, raw[at + 3] ?? 0,
    0x31c, left << 12, top << 12, 0, 0x31b, w << 12, h << 12, 4096,
    0x140, 1, 0x120, style & 65535,
    0x122, u0 | v0, 0x125, 0x10000000,
    0x122, u1 | v0, 0x125, 0x10001000,
    0x122, u1 | v1, 0x125, 0x1000,
    0x122, u0 | v1, 0x125, 0,
    0x41, 0x112, 1,
  ], to);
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

// A window always has a 32-word fill. When bordered, each of the eight
// placements costs 11 words plus a 15-word transform and 42-word sprite
// for tiles that have loaded. The low eight bits run clockwise from top left.
function windowSize(raw: Uint32Array, at: number) {
  const mask = raw[at + 6] ?? 0;
  if (!mask) return 32;
  if (mask >>> 8 !== 1) throw Error("Invalid window border");
  let size = 32 + 8 * 11;
  for (let bits = mask & 255; bits; bits &= bits - 1) size += 57;
  return size;
}

function drawWindow(raw: Uint32Array, at: number, out: Uint32Array, to: number) {
  const pixel = 4096;
  const x = raw[at + 1] ?? 0,
    y = raw[at + 2] ?? 0;
  const w = raw[at + 3] ?? 0,
    h = raw[at + 4] ?? 0;
  const mask = raw[at + 6] ?? 0;
  // biome-ignore format: one transform or vertex per line
  out.set([
    0x12a, 0x20030000, 0x129, 0x3b1200c0,
    0x11, 0x31c, x + 3 * pixel, y + 3 * pixel, 0x400000, 0x31b, w - 6 * pixel, h - 6 * pixel, 4096,
    0x140, 1, 0x120, 0, 0x223, 0, 0, 0x223, 4096, 0,
    0x223, 0x10001000, 0, 0x223, 0x10000000, 0, 0x41, 0x112, 1,
  ], to);
  if (!mask) return;
  to += 32;

  // Stretch the six inner pixels of each edge, snapping its origin to
  // a whole pixel while retaining fractional scale as the window closes.
  const tile = Uint32Array.of(0x7f5, 0, 0, 0, 0x10003, 0, 31, raw[at + 5] ?? 0);
  const stretch = (length: number) => Math.trunc(Math.fround(Math.fround(length - 8 * pixel) / 6));
  const sx = stretch(w),
    sy = stretch(h);
  const left = x - pixel,
    right = x + w - 7 * pixel,
    middle = x + 3 * pixel - (sx & ~4095);
  const top = y - pixel,
    bottom = y + h - 7 * pixel,
    centre = y + 3 * pixel - (sy & ~4095);
  function place(i: number, u: number, v: number, width = 4096, height = 4096) {
    out.set([0x11, 0x31c, u, v, 0x400000, 0x31b, width, height, 4096], to);
    to += 9;
    if (mask & (1 << i)) {
      out.set([0x11, 0x130, 0x7fffffff, 0x131, 0x4210, 0x31c, 0, 32768, 0, 0x31b, 4096, -4096, 4096], to);
      tile[1] = raw[at + 7 + 2 * i] ?? 0;
      tile[2] = raw[at + 8 + 2 * i] ?? 0;
      out.set(sprite(tile, 0), to + 13);
      out.set([0x112, 1], to + 55);
      to += 57;
    }
    out.set([0x112, 1], to);
    to += 2;
  }
  place(0, left, top);
  place(1, middle, top, sx);
  place(2, right, top);
  place(3, right, centre, 4096, sy);
  place(4, right, bottom);
  place(5, middle, bottom, sx);
  place(6, left, bottom);
  place(7, left, centre, 4096, sy);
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
