import { MODEL } from "./model.ts";
import { MAX_DRAWING } from "./picture.ts";

// The low byte names the entry. The remaining bits count its payload words.
export const TRIANGLE = 0xbf2,
  QUAD = 0xef2,
  GLYPH = 0x8f3,
  MODEL_CONFIG = 0x25f4,
  SPRITE = 0x7f5,
  FADE = 0x3f6,
  WINDOW = 0x16f9,
  MESSAGE = 0x2fb,
  SKY = 0x3fc,
  NPC_PIECE = 0x7fd;

const entries = new Set([
  0x110,
  0x11,
  0x112,
  0x113,
  0x114,
  0x15,
  0x1016,
  0xc17,
  0x1018,
  0xc19,
  0x91a,
  0x31b,
  0x31c,
  0x150,
  0x160,
  TRIANGLE,
  QUAD,
  GLYPH,
  MODEL_CONFIG,
  SPRITE,
  FADE,
  WINDOW,
  MESSAGE,
  SKY,
  NPC_PIECE,
]);

export function validateDrawing(drawing: Uint32Array) {
  if (drawing.length > MAX_DRAWING) throw Error("Oversized drawing");
  for (let i = 0; i < drawing.length; ) {
    const header = drawing[i] ?? 0;
    const next = i + 1 + (header >>> 8);
    if (next > drawing.length || ((header & 255) !== MODEL && !entries.has(header)))
      throw Error("Invalid drawing command");
    if (header === WINDOW) {
      const border = drawing[i + 6] ?? 0;
      if (border && border >>> 8 !== 1) throw Error("Invalid window border");
    }
    if (header === FADE && (drawing[i + 1] ?? 0) > 2) throw Error("Invalid fade");
    i = next;
  }
}
