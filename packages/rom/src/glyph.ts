import { type Rom, view } from "./rom.ts";

export const ROWS = 12;

/** Reads one font's letters from its two files. */
export function readFont(table: Uint8Array, sheet: Uint8Array) {
  const t = view(table);
  const s = view(sheet);
  const count = t.getUint32(4, true);
  const list = t.getUint32(16, true);
  if (list + count * 8 > table.byteLength) throw new Error("Invalid font table");
  const stride = s.getUint16(4, true) >> 3;
  const dots = s.getUint32(12, true);
  return Array.from({ length: count }, (_, i) => {
    const at = list + i * 8;
    const nameAt = t.getUint32(at, true);
    const name = String.fromCharCode(...table.subarray(nameAt, nameAt + (t.getUint8(at + 5) & 0x3f)));
    const width = t.getInt8(at + 4);
    const from = t.getInt16(at + 6, true);
    const columns: number[] = [];
    let ink = 0;
    for (let x = from; x < from + width; x++) {
      let column = 0;
      for (let y = 0; y < ROWS; y++)
        if (((sheet[dots + y * stride + (x >> 3)] ?? 0) >> (7 - (x & 7))) & 1) {
          column |= 1 << y;
          ink++;
        }
      columns.push(column);
    }
    const left = Math.max(0, columns.findIndex(Boolean));
    while (columns.length && !columns[columns.length - 1]) columns.pop();
    return { code: name, width, columns: columns.slice(left), left, ink };
  });
}

/** Each message character occupies one 16 by 16, four-bit texture. Build the
 * three styles locally from the two one-bit font sheets. No text is needed. */
export const faces = ["s7", "me"] as const;
export const GLYPH_SIZE = 128;

/** Negative origins cannot collide with cartridge file addresses. */
export function glyphOrigin(font: number, style: number) {
  return -(1 + font + faces.length * style);
}

// The encoder and message staging use the same immutable texture sheets.
type Face = (typeof faces)[number];
const sheets = new WeakMap<Rom, Partial<Record<Face, Uint8Array[]>>>();

export function glyphTextures(rom: Rom, face: Face) {
  let fonts = sheets.get(rom);
  if (!fonts) {
    fonts = {};
    sheets.set(rom, fonts);
  }
  fonts[face] ??= buildTextures(rom, face);
  return fonts[face];
}

function buildTextures(rom: Rom, face: Face) {
  const glyphs = readFont(rom.file(`data/pack_lv5/fi_${face}.bin`), rom.file(`data/pack_lv5/fd_${face}.bin`));
  const size = glyphs.length * GLYPH_SIZE;
  const plain = new Uint8Array(size);
  const shadow = new Uint8Array(size);
  const outline = new Uint8Array(size);
  for (const [id, glyph] of glyphs.entries()) {
    const dots: number[] = [];
    for (const [x, column] of glyph.columns.entries()) {
      if (x + glyph.left >= 16) break;
      for (let y = 0; y < ROWS; y++) if (column & (1 << y)) dots.push(x + glyph.left + 16 * y);
    }
    function stamp(texture: Uint8Array, dx: number, dy: number, colour: number) {
      for (const dot of dots) {
        if ((dot % 16) + dx >= 16) continue;
        const pixel = dot + dx + 16 * dy;
        const at = id * GLYPH_SIZE + (pixel >>> 1);
        const shift = (pixel & 1) * 4;
        texture[at] = ((texture[at] ?? 0) & ~(15 << shift)) | (colour << shift);
      }
    }
    stamp(plain, 1, 1, 15);
    stamp(shadow, 2, 2, 1);
    stamp(shadow, 1, 1, 15);
    stamp(outline, 1, 2, 1);
    stamp(outline, 3, 2, 1);
    stamp(outline, 2, 1, 1);
    stamp(outline, 2, 3, 1);
    stamp(outline, 2, 2, 15);
  }
  return [plain, shadow, outline];
}

export const SMALL_FONT = "data/pack_lv5/font_lv5.gp2";
export const SMALL_GLYPHS = -257;

/** The menu's eight-dot font has one byte per row, low bit on the left. */
export function smallTiles(font: Uint8Array) {
  const header = view(font);
  const count = header.getUint16(6, true);
  const start = header.getUint32(12, true);
  if (header.getUint16(0, true) !== 8 || start + count * 8 > font.length)
    throw new Error("Invalid small font");
  const tiles = new Uint8Array(count * 32);
  for (let i = 0; i < count * 8; i++) {
    const row = font[start + i] ?? 0;
    for (let pair = 0; pair < 4; pair++) {
      const bits = row >> (pair * 2);
      tiles[i * 4 + pair] = (bits & 1) | ((bits & 2) << 3);
    }
  }
  return tiles;
}
