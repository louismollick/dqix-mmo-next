import { expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { faces, GLYPH_SIZE, glyphOrigin, readFont } from "@dqix/rom/glyph";
import { Rom } from "@dqix/rom/rom";
import { ArtIndex, ArtReader } from "@dqix/wire/art";
import { Reader, Writer } from "@dqix/wire/bytes";
import { border, rectangle, stamp, Tiles, WINDOW_TILES } from "@dqix/wire/tiles";
import { Console, loadProgram } from "../src/console.ts";
import { Origins } from "../src/origins.ts";

test("mixed copies, overwrites and overlapping moves retain the correct file offsets", () => {
  const marks = new Origins();
  marks.read(10, 12, 100);
  marks.read(15, 4, 0, 500);
  marks.copy(12, 30, 9);
  marks.copy(0, 34, 2);
  marks.copy(30, 31, 9);
  const bytes = Array.from({ length: 10 }, (_, i) => {
    const at = i + 30;
    const [o] = marks.overlapping(at, at + 1);
    return o ? [o.archive, o.offset + at - o.start] : null;
  });
  expect(bytes).toEqual([
    [0, 102],
    [0, 102],
    [0, 103],
    [0, 104],
    [500, 0],
    null,
    null,
    [500, 3],
    [0, 109],
    [0, 110],
  ]);
});

test("a backward move copies gaps and keeps both fragments and the following range", () => {
  const marks = new Origins();
  marks.read(10, 12, 100);
  marks.read(30, 4, 300);
  marks.copy(40, 14, 2); // An untracked source clears the middle.
  marks.copy(13, 11, 7);
  const spans = () => marks.ranges.map(({ start, end, offset }) => [start, end, offset]);
  expect(spans()).toEqual([
    [10, 11, 100],
    [11, 12, 103],
    [14, 18, 106],
    [18, 22, 108],
    [30, 34, 300],
  ]);
  marks.copy(0, 11, 11);
  expect(spans()).toEqual([
    [10, 11, 100],
    [30, 34, 300],
  ]);
});

function fixture() {
  const bytes = new Uint8Array(1024);
  new DataView(bytes.buffer).setUint32(0x44, 8, true); // empty file name table
  const rom = new Rom((offset, length) => bytes.subarray(offset, offset + length));
  rom.paths.set("data/art", 0);
  rom.files.push({ id: 0, start: 512, end: 528 });
  bytes.set(
    Array.from({ length: 16 }, (_, i) => i + 30),
    512,
  );
  // A synthetic GPC archive with a single stored 16-byte member.
  rom.paths.set("data/packed", 1);
  rom.files.push({ id: 1, start: 600, end: 656 });
  const v = new DataView(bytes.buffer, 600);
  v.setUint32(0, 0x32435047, true);
  v.setUint16(4, 1, true);
  v.setUint16(8, 9, true);
  v.setUint16(10, 9, true);
  v.setUint32(20, 12 << 3, true);
  v.setUint32(32, 20, true);
  v.setUint32(36, 16 << 3, true);
  bytes.set(
    Array.from({ length: 16 }, (_, i) => i + 70),
    640,
  );
  return rom;
}

test("short, unaligned parts of a mixed upload reference the local ROM and reject unclassified edits", () => {
  const rom = fixture();
  const index = new ArtIndex(rom),
    reader = new ArtReader(rom);
  const marks = new Origins();
  marks.read(20, 16, 512);
  marks.read(50, 16, 0, 636);
  marks.copy(23, 100, 6);
  marks.copy(54, 106, 10);
  const pixels = Uint8Array.of(33, 34, 35, 36, 37, 38, 74, 75, 76, 77, 78, 79, 80, 81, 82, 83);
  const out = new Writer();
  index.upload(out, new Uint32Array(pixels.buffer), 100, marks.ranges);
  const packet = new Reader(out.bytes);
  const reference = (length: number, file: number, offset: number) => {
    expect([packet.number(), packet.number(), packet.number(), packet.number(), packet.number()]).toEqual([
      length * 2 + 1,
      file,
      0,
      0,
      offset,
    ]);
  };
  reference(6, 0, 3);
  reference(10, 1, 4);
  expect(packet.isDone).toBe(true);
  expect(reader.read(new Reader(out.bytes), 16)).toEqual(pixels);
  pixels[2] = 250; // direct edit with no bulk-copy notification
  expect(() => index.upload(new Writer(), new Uint32Array(pixels.buffer), 100, marks.ranges)).toThrow(
    "Unclassified art",
  );
  expect(() => reader.read(new Reader(Uint8Array.of(8, 1, 2, 3, 4)), 4)).toThrow("Literal art");
});

test("reject empty pieces and references outside a file even by one byte", () => {
  const reader = new ArtReader(fixture());
  for (const packet of [
    [0],
    [1],
    [1, 29, 4, 0, 1, 1],
    [1, 0, 0, 0, 1, 1],
    [1, 0, 4, 0, 0],
    [1, 0, 4, 0, 13],
    [9, 0, 0, 0, 13],
    [10],
  ])
    expect(() => reader.read(new Reader(Uint8Array.from(packet)), 4)).toThrow();
});

const packed = Uint8Array.of(0x10, 16, 0, 0, 0x08, 3, 5, 7, 9, 0x90, 3);
test("a short upload from a decoded BIOS stream names its file and offset", () => {
  const rom = fixture();
  rom.paths.set("data/lz", 2);
  rom.files.push({ id: 2, start: 700, end: 700 + packed.length });
  rom.file(2).set(packed);
  const marks = new Origins();
  marks.read(10, packed.length, 700);
  marks.copy(10, 25, 2);
  marks.copy(12, 27, packed.length - 2);
  marks.decompress(25, 40, 16);
  marks.copy(45, 100, 4);
  const out = new Writer();
  new ArtIndex(rom).upload(out, new Uint32Array(Uint8Array.of(5, 7, 9, 3).buffer), 100, marks.ranges);
  expect([...out.bytes]).toEqual([9, 2, 0, 0, 5]);
  expect([...new ArtReader(rom).read(new Reader(out.bytes), 4)]).toEqual([5, 7, 9, 3]);
  marks.copy(11, 27, 2);
  marks.decompress(25, 100, 4);
  expect([...marks.overlapping(100, 104)]).toEqual([]);
  marks.copy(45, 100, 4);
  marks.decompress(90, 100, 4);
  expect([...marks.overlapping(100, 104)]).toEqual([]);
});

const { DQIX_ROM = "" } = process.env;
const program = DQIX_ROM ? loadProgram(DQIX_ROM) : null;
const debug = program && WebAssembly.Module.exports(program.code).some((e) => e.name === "CpuSet");
test.skipIf(!debug)("the host repeats origins along with overlapping byte, halfword and word copies", () => {
  if (!program) throw new Error("Missing debug program");
  const c = new Console(program, { bootTime: 1760000000 });
  // Only the debug build exports the private memory calls.
  const calls = c.game as typeof c.game & {
    memcpy(dst: number, src: number, size: number): number;
    CpuSet(src: number, dst: number, control: number): void;
    LZ77UnCompReadNormalWrite8bit(src: number, dst: number): void;
  };
  const src = 0x02200000,
    dst = 0x06000000;
  c.memory.set(packed, src);
  c.origins.read(src, packed.length, 700);
  for (const width of [1, 2, 4]) {
    calls.LZ77UnCompReadNormalWrite8bit(src, dst);
    if (width === 1) expect(calls.memcpy(dst + width, dst, 3)).toBe(dst + width);
    else calls.CpuSet(dst, dst + width, (width === 4 ? 1 << 26 : 0) | 3);
    const rows = [...c.origins.overlapping(dst, dst + 4 * width)];
    expect(rows.map((o) => o.offset)).toEqual([0, 0, 0, 0]);
    for (const o of rows) {
      expect(o.archive).toBe(2 ** 28 + 700);
      expect(c.memory.slice(o.start, o.end)).toEqual(Uint8Array.of(3, 5, 7, 9).slice(0, width));
    }
  }
});

test.skipIf(!debug)("loading backdrops record direct fills in sprite memory", () => {
  if (!program) throw new Error("Missing debug program");
  const c = new Console(program, { bootTime: 1760000000 });
  for (let frame = 0; frame < 1000; frame++) c.frame({ buttons: 0 });
  const calls = c.game as typeof c.game & {
    MapVRAMBanksToMainObj(banks: number): void;
    ShowLoadingIndicator_020db3f4(indicator: number): void;
  };
  const indicator = 0x01000000;
  calls.MapVRAMBanksToMainObj(1 << 5); // bank F, 16 KiB
  const end = 0x06404000;
  for (const [brightness, fill] of [
    [-16, 255],
    [0, 0],
    [16, 238],
  ] as const) {
    c.memory.fill(0, indicator, indicator + 0x100);
    c.memory[indicator + 0x53] = 1; // blank the screen behind the indicator
    c.view.setInt16(indicator + 0x6a, brightness, true);
    calls.ShowLoadingIndicator_020db3f4(indicator);
    const [origin] = c.origins.overlapping(end - 0x800, end);
    expect(origin).toMatchObject({ start: end - 0x800, end, map: { fill } });
    expect(c.memory.subarray(end - 0x800, end).every((byte) => byte === fill)).toBe(true);
  }
});

test.skipIf(!debug)("message staging matches every original letter in all three styles", () => {
  if (!program) throw new Error("Missing debug program");
  const c = new Console(program, { bootTime: 1760000000 });
  for (let frame = 0; frame < 1000; frame++) c.frame({ buttons: 0 });
  const game = c.game as typeof c.game & {
    GetFontGlyph_020425b4(index: number, font: number): number;
    AddMessageGlyph_020459b8(window: number, index: number, glyph: number, font: number): number;
  };
  const window = 0x02200000;
  c.memory.fill(0, window, window + 0x2100);
  c.view.setUint32(window + 0x1e28, window + 0x2000, true);
  const dst = c.view.getUint32(0x02107800, true);
  const hash = createHash("sha256");
  for (const font of faces.keys()) {
    for (let id = 0; ; id++) {
      const glyph = game.GetFontGlyph_020425b4(id, font);
      if (!glyph) break;
      for (const [style, flags] of [0, 2, 0x80].entries()) {
        c.memory[window + 0x195b] = flags;
        c.memory[window + 0x2cc] = 0; // Reuse the first bitmap and slot.
        c.memory[window + 0x17b8] = 0;
        game.AddMessageGlyph_020459b8(window, id, glyph, font);
        const [origin] = c.origins.overlapping(dst, dst + GLYPH_SIZE);
        expect(origin?.archive).toBe(glyphOrigin(font, style));
        expect(origin?.offset).toBe(id * GLYPH_SIZE);
        hash.update(c.memory.subarray(dst, dst + GLYPH_SIZE));
      }
    }
  }
  // Frozen from the original game's per-letter rasterizer.
  expect(hash.digest("hex")).toBe("3a077842651c00bd5d9e1d11e2e841ad1c49a4f32bf0476d31b09d6e594c1f34");
});

test.skipIf(!debug)(
  "each tiled glyph, overlapped colours and partial copies draw from the player's fonts",
  () => {
    if (!program) throw new Error("Missing debug program");
    const c = new Console(program, { bootTime: 1760000000 });
    for (let frame = 0; frame < 1000; frame++) c.frame({ buttons: 0 });
    const game = c.game as typeof c.game & {
      GetFontGlyph_020425b4(index: number, font: number): number;
      func_0204df9c(canvas: number, glyph: number, x: number, y: number, colour: number, font: number): void;
    };
    const canvas = 0x02200000,
      pixels = canvas + 256;
    c.view.setUint32(canvas + 8, pixels, true);
    c.view.setUint16(canvas + 0xa8, 4, true);
    c.view.setUint16(canvas + 0xaa, 4, true);
    const index = new ArtIndex(program.rom),
      reader = new ArtReader(program.rom),
      out = new Writer();
    const encode = (address: number, length: number) => {
      out.clear();
      const words = new Uint32Array(c.memory.buffer, address, length / 4);
      index.upload(out, words, address, c.origins.ranges);
      const input = new Reader(out.bytes);
      expect(reader.read(input, length)).toEqual(c.memory.slice(address, address + length));
      expect(input.isDone).toBe(true);
      return new Reader(out.bytes);
    };
    const paint = (font: number, id: number, colour: number) => {
      const glyph = game.GetFontGlyph_020425b4(id, font);
      game.func_0204df9c(canvas, glyph, 5, 7, colour, font);
    };
    for (const [font, key] of faces.entries()) {
      const glyphs = readFont(
        program.rom.file(`data/pack_lv5/fi_${key}.bin`),
        program.rom.file(`data/pack_lv5/fd_${key}.bin`),
      );
      for (const [id, glyph] of glyphs.entries()) {
        if (!glyph.ink) continue;
        c.memory.fill(0x33, pixels, pixels + 512);
        c.origins.copy(0, pixels, 512);
        paint(font, id, 6);
        let ink = 0;
        for (let at = pixels; at < pixels + 512; at += 32) {
          const bytes = c.memory.subarray(at, at + 32);
          if (bytes.every((b) => b === 0x33)) continue;
          ink++;
          expect(encode(at, 32).number()).toBe(1);
        }
        expect(ink).toBeGreaterThan(0);
      }
    }
    c.memory.fill(0, pixels, pixels + 512);
    paint(0, 65, 6);
    paint(1, 66, 8);
    const both = [...c.origins.overlapping(pixels, pixels + 512)].find((o) => o.tile?.stamps.length === 2);
    if (!both) throw new Error("No shared tiles");
    const dst = 0x06000000;
    c.memory.copyWithin(dst, both.start + 3, both.start + 23);
    c.origins.copy(both.start + 3, dst, 20);
    const fragment = encode(dst, 20);
    expect([fragment.number(), fragment.number(), fragment.number()]).toEqual([1, 3, 20]);
    c.memory[dst] = 0xff;
    expect(() => encode(dst, 20)).toThrow("Unclassified art");
  },
);

test("display references cannot select unnamed overlays or non-art files", () => {
  const rom = fixture();
  rom.paths.delete("data/art");
  rom.paths.delete("data/packed");
  rom.paths.set("data/scenario/scene", 1);
  const reader = new ArtReader(rom);
  for (const id of [0, 1])
    expect(() => reader.read(new Reader(Uint8Array.of(9, id, 0, 0, 0)), 4)).toThrow("Not an art file");
});

test.skipIf(!program)("the initial dialogue palette is a fixed local table even for a short fragment", () => {
  if (!program) throw new Error("Missing program");
  const c = new Console(program, { bootTime: 1760000000 });
  for (let i = 0; i < 4; i++) c.frame({ buttons: 0 });
  const dst = 0x06897c00;
  const bytes = c.memory.slice(dst, dst + 32);
  expect(bytes.some(Boolean)).toBe(true);
  const index = new ArtIndex(program.rom),
    reader = new ArtReader(program.rom),
    out = new Writer();
  for (const start of [0, 12]) {
    out.clear();
    const length = start ? 4 : 32;
    index.upload(out, new Uint32Array(bytes.buffer, start, length / 4), dst + start, c.origins.ranges);
    const packet = new Reader(out.bytes);
    expect([packet.number(), packet.number(), packet.number(), packet.number(), packet.number()]).toEqual([
      length * 2 + 1,
      program.rom.files.length,
      0,
      2,
      start,
    ]);
    expect(packet.isDone).toBe(true);
    expect(reader.read(new Reader(out.bytes), length)).toEqual(bytes.slice(start, start + length));
  }
});

test.skipIf(!debug)("window corners and edges cross tiles, overlap and survive a checkpoint", () => {
  if (!program) throw new Error("Missing debug program");
  const c = new Console(program, { bootTime: 1760000000 });
  for (let i = 0; i < 1000; i++) c.frame({ buttons: 0 });
  const game = c.game as typeof c.game & {
    DrawTextWindowTile_0204e1c8(
      window: number,
      tile: number,
      x: number,
      y: number,
      width: number,
      height: number,
      odd: number,
      even: number,
    ): void;
    GetWindowTile_020421b0(id: number): number;
  };
  const window = 0x02200000,
    pixels = window + 256;
  c.view.setUint32(window + 8, pixels, true);
  c.view.setUint16(window + 0xa8, 4, true);
  c.view.setUint16(window + 0xaa, 4, true);
  c.memory.fill(0x33, pixels, pixels + 512);
  for (const [id, x, y] of [
    [0, 3, 5],
    [1, 11, 5],
    [3, 3, 13],
  ] as const)
    game.DrawTextWindowTile_0204e1c8(window, game.GetWindowTile_020421b0(id), x, y, 8, 8, 240, 15);
  const resumed = new Console(program, { bootTime: 1760000000 });
  resumed.restore(c.state());
  const index = new ArtIndex(program.rom),
    reader = new ArtReader(program.rom);
  let checked = 0;
  for (let at = pixels; at < pixels + 512; at += 32) {
    const bytes = c.memory.slice(at, at + 32);
    if (bytes.every((b) => b === 0x33)) continue;
    const out = new Writer();
    index.upload(out, new Uint32Array(bytes.buffer), at, resumed.origins.ranges);
    expect(new Reader(out.bytes).number()).toBe(1);
    expect(reader.read(new Reader(out.bytes), 32)).toEqual(bytes);
    checked++;
  }
  expect(checked).toBeGreaterThan(2);
});

test("repeat draws reuse one stamp and leave room for an overlapping border", () => {
  const rom = fixture();
  rom.files.push({ id: 2, start: 700, end: 780 });
  rom.paths.set(WINDOW_TILES, 2);
  rom.file(2)[16] = 0x35;
  rom.file(2)[48] = 0x70;
  const marks = new Origins(),
    pixels = new Uint8Array(512),
    view = new DataView(pixels.buffer);
  view.setUint32(8, 256, true);
  view.setUint16(0xa8, 1, true);
  view.setUint16(0xaa, 1, true);
  for (let n = 0; n < 15; n++) {
    marks.paint(view, 0, 0, 0, border(0), 8, 8, true);
    pixels[256] = 0x35;
  }
  marks.paint(view, 0, 0, 0, border(1), 8, 8, true);
  pixels[256] = 0x75;
  expect(marks.ranges[0]?.tile?.stamps).toEqual([stamp(border(0), 0, 0), stamp(border(1), 0, 0)]);
  const packet = new Writer();
  new ArtIndex(rom).upload(packet, new Uint32Array(pixels.buffer, 256, 8), 256, marks.ranges);
  expect(new Reader(packet.bytes).number()).toBe(1);
  expect(new ArtReader(rom).read(new Reader(packet.bytes), 32)).toEqual(pixels.slice(256, 288));
  const tiles = new Tiles(rom);
  for (const mark of [
    stamp(border(0), 8, 0),
    stamp(border(0), -8, 0),
    stamp(border(0), 0, -8),
    stamp(border(0), 0, 0) | 0x1f00,
  ])
    expect(() => tiles.draw({ fill: 0, stamps: [mark] })).toThrow();
});

test("animation curves and virtual palettes cannot masquerade as models", () => {
  const rom = fixture();
  rom.file(0).set(new TextEncoder().encode("BCA0"));
  const reader = new ArtReader(rom);
  expect(() => reader.read(new Reader(Uint8Array.of(9, 0, 0, 0, 0)), 4)).toThrow();
  expect(() => reader.mesh(new Reader(Uint8Array.of(0, 0, 0, 0, 0)), 4)).toThrow("Missing model");
  const bytes = new Uint8Array(0xe8000);
  const header = new DataView(bytes.buffer);
  header.setUint32(0x44, 8, true);
  header.setUint32(0x2c, bytes.length, true);
  bytes.set(new TextEncoder().encode("YDQE"), 12);
  bytes.set([12, 34, 56, 78], 0xe7170);
  const source = new Rom((offset, length) => bytes.subarray(offset, offset + length));
  source.paths.set("data/chara/palette.bin", 0);
  source.paths.set("data/bin/percol.bin", 1);
  source.files.push({ id: 0, start: 512, end: 1184 }, { id: 1, start: 1184, end: 2432 });
  header.setUint32(0x50, 2500, true);
  for (const [overlay, address, size] of [
    [0, 0x02183488, 48],
    [4, 0x02166abc, 2],
    [23, 0x021dd328, 2],
    [28, 0x021d9178, 2],
  ] as const) {
    const at = 2500 + overlay * 32;
    header.setUint32(at + 4, address, true);
    header.setUint32(at + 8, size, true);
  }
  bytes.set([42, 63], 512);
  const local = new ArtReader(source);
  const virtual = source.files.length;
  expect(local.read(new Reader(Uint8Array.of(9, virtual, 0, 0, 0)), 4)).toEqual(
    Uint8Array.of(12, 34, 56, 78),
  );
  // The staff roll uses the last of three local inks. No adjacent data is eligible.
  expect(local.read(new Reader(Uint8Array.of(5, virtual, 0, 6, 4)), 2)).toEqual(Uint8Array.of(42, 63));
  expect(() => local.read(new Reader(Uint8Array.of(5, virtual, 0, 6, 6)), 2)).toThrow();
  expect(() => local.mesh(new Reader(Uint8Array.of(virtual, 0, 0, 0, 0)), 4)).toThrow("palette");
});

test.skipIf(!debug)("partial fills and lines crossing tiles survive copies without sending pixels", () => {
  if (!program) throw new Error("Missing debug program");
  const c = new Console(program, { bootTime: 0 });
  type Fill = (at: number, colour: number, x: number, y: number, right: number, bottom: number) => void;
  const calls = c.game as typeof c.game & {
    FillTextWindowRect_0204f914: Fill;
    FillTextWindowRect_0204cc68: Fill;
    FillCanvasRect_0205b734: Fill;
  };
  const window = 0x02200000,
    canvas = window + 256,
    rect = canvas + 32,
    pixels = canvas + 64;
  c.view.setUint32(window + 8, pixels, true);
  c.view.setUint16(window + 0xa8, 3, true);
  c.view.setUint16(window + 0xaa, 2, true);
  c.view.setUint32(canvas, pixels, true);
  c.view.setUint32(canvas + 4, rect, true);
  c.view.setUint8(canvas + 8, 1);
  c.view.setUint16(rect + 4, 2, true);
  c.view.setUint16(rect + 8, 24, true);
  c.view.setUint16(rect + 10, 16, true);
  c.memory.fill(0x33, pixels, pixels + 192);
  calls.FillTextWindowRect_0204cc68(window, 15, 1, 7, 23, 9);
  calls.FillTextWindowRect_0204f914(window, 0, 6, 6, 10, 10);
  calls.FillCanvasRect_0205b734(canvas, 3, 7, 25, 11, 6);
  const dst = 0x06000000;
  c.memory.copyWithin(dst, pixels, pixels + 192);
  c.origins.copy(pixels, dst, 192);
  const packet = new Writer();
  const index = new ArtIndex(program.rom),
    reader = new ArtReader(program.rom);
  for (let i = 0; i < 6; i++) {
    const start = dst + i * 32;
    packet.clear();
    index.upload(packet, new Uint32Array(c.memory.buffer, start, 8), start, c.origins.ranges);
    const input = new Reader(packet.bytes);
    expect(packet.bytes[0]).toBe(1);
    expect(reader.read(input, 32)).toEqual(c.memory.slice(start, start + 32));
    expect(input.isDone).toBe(true);
  }
  calls.FillTextWindowRect_0204cc68(window, 0, 0, 0, 24, 16);
  const erased = [...c.origins.overlapping(pixels, pixels + 192)];
  expect(erased).toHaveLength(6);
  for (const origin of erased) expect(origin.map).toEqual({ fill: 0 });
  // A reconnect sends adjacent differently coloured tiles together.
  calls.FillTextWindowRect_0204cc68(window, 5, 8, 0, 16, 8);
  c.memory.copyWithin(dst, pixels, pixels + 192);
  c.origins.copy(pixels, dst, 192);
  packet.clear();
  index.upload(packet, new Uint32Array(c.memory.buffer, dst, 48), dst, c.origins.ranges);
  const expected = new Uint8Array(192).fill(0x55, 32, 64);
  expect(reader.read(new Reader(packet.bytes), 192)).toEqual(expected);
  expect(c.memory.slice(dst, dst + 192)).toEqual(expected);
  const tiles = new Tiles(program.rom);
  for (const mark of [
    rectangle(2, 4, 0, 0, 2),
    rectangle(1, 0, 4, 2, 0),
    rectangle(2, 0, 0, 3, 4) | (1 << 20),
  ]) {
    expect(() => tiles.draw({ fill: 0, stamps: [mark] })).toThrow();
  }
});

test("lettering on a patterned panel uses the original file, including after a partial copy", () => {
  const rom = fixture();
  rom.paths.set("data/panel", 2);
  rom.files.push({ id: 2, start: 720, end: 800 });
  const panel = rom.file(2);
  for (let i = 0; i < panel.length; i++) panel[i] = i + 1;
  const art = new ArtIndex(rom),
    reader = new ArtReader(rom);
  const marks = new Origins(),
    pixels = new Uint8Array(512),
    view = new DataView(pixels.buffer);
  const pattern = panel.slice(9, 41);
  pixels.set(pattern, 256);
  marks.read(256, 32, 729);
  view.setUint32(8, 256, true);
  view.setUint16(0xa8, 1, true);
  view.setUint16(0xaa, 1, true);
  marks.paint(view, 0, 2, 1, { colour: 4 }, 4, 2, true);
  pixels.fill(0x44, 261, 263);
  pixels.fill(0x44, 265, 267);
  marks.paint(view, 0, 4, 2, { colour: 8 }, 2, 1, true);
  pixels[266] = 0x88;
  const out = new Writer();
  for (const offset of [0, 3]) {
    const size = offset ? 20 : 32;
    pixels.copyWithin(320, 256 + offset, 256 + offset + size);
    marks.copy(256 + offset, 320, size);
    out.clear();
    art.upload(out, new Uint32Array(pixels.buffer, 320, size / 4), 320, marks.ranges);
    const p = new Reader(out.bytes);
    expect(Array.from({ length: 9 }, () => p.number())).toEqual([1, offset, size, 256, 2, 0, 0, 9, 2]);
    expect(reader.read(new Reader(out.bytes), size)).toEqual(pixels.slice(320, 320 + size));
    expect(panel.slice(9, 41)).toEqual(pattern);
  }
  // A different byte at the same address invalidates the candidate.
  pixels[321] = 0x77;
  out.clear();
  expect(() => art.upload(out, new Uint32Array(pixels.buffer, 320, 5), 320, marks.ranges)).toThrow(
    "Unclassified art",
  );
  for (const [file, start] of [
    [2, 49],
    [0, 0],
    [12, 0],
  ]) {
    out.clear();
    for (const n of [1, 0, 32, 256, file, 0, 0, start, 1, rectangle(0, 0, 0, 1, 1)]) out.number(n ?? 0);
    expect(() => reader.read(new Reader(out.bytes), 32)).toThrow();
  }
});

test("minimap tiles use a local row plus its first tile, including after clipping", () => {
  const rom = fixture(),
    index = new ArtIndex(rom),
    reader = new ArtReader(rom);
  const marks = new Origins();
  marks.read(20, 16, 512);
  marks.mapRow(0, 100, 24, 64);
  marks.mapRow(20, 104, 16, 65);
  const pixels = new Uint8Array(24).fill(64);
  for (let i = 0; i < 16; i++) pixels[4 + i] = 30 + i + (i % 2 === 0 ? 65 : 0);
  const encode = (at: number, data: Uint8Array<ArrayBuffer>) => {
    const out = new Writer();
    index.upload(out, new Uint32Array(data.buffer, data.byteOffset, data.length / 4), at, marks.ranges);
    expect(reader.read(new Reader(out.bytes), data.length)).toEqual(data);
    return new Reader(out.bytes);
  };
  const full = encode(100, pixels);
  expect(Array.from({ length: 13 }, () => full.number())).toEqual([
    0, 4, 64, 0, 16, 321, 0, 0, 0, 0, 0, 4, 64,
  ]);
  expect(full.isDone).toBe(true);
  marks.copy(106, 200, 12);
  const clipped = pixels.slice(6, 18);
  const row = encode(200, clipped);
  expect(Array.from({ length: 7 }, () => row.number())).toEqual([0, 12, 321, 0, 0, 0, 2]);
  expect(row.isDone).toBe(true);
  clipped[3] = 230;
  expect(() => encode(200, clipped)).toThrow("Unclassified art");
  marks.mapRow(300, 200, 12, 65);
  expect([...marks.overlapping(200, 212)]).toEqual([]);
});

test("reject invalid map sizes, overflows and tile indices", () => {
  const reader = new ArtReader(fixture());
  for (const [length, op, bytes] of [
    [0, 0, 4],
    [4097, 0, 4097],
    [8, 0, 4],
    [3, 256, 3],
    [66, 256, 66],
    [4, 1280, 4],
  ] as const) {
    const packet = new Writer();
    for (const n of [0, length, op, 0, 0, 0, 0]) packet.number(n);
    expect(() => reader.read(new Reader(packet.bytes), bytes)).toThrow(/Invalid map/);
  }
});

test.skipIf(!debug)("the game clips the top and left of an image and splits 64-wide maps into blocks", () => {
  if (!program) throw new Error("Missing debug program");
  const c = new Console(program, { bootTime: 1760000000 });
  const game = c.game as typeof c.game & {
    func_0203b97c(
      manager: number,
      screen: number,
      width: number,
      height: number,
      left: number,
      top: number,
      image: number,
      columns: number,
      rows: number,
      first: number,
    ): void;
  };
  const src = 0x02200000,
    dst = src + 0x1000;
  const screen = new Uint16Array(c.memory.buffer, dst, 2048).fill(0);
  new Uint16Array(c.memory.buffer, src, 8).set([1, 2, 3, 4, 5, 6, 7, 0xfffe]);
  c.origins.read(src, 16, 512);
  game.func_0203b97c(0, dst, 64, 32, -2, -1, src, 4, 2, 3);
  game.func_0203b97c(0, dst, 64, 32, 31, 31, src, 4, 2, 65);
  expect([...screen.slice(0, 3)]).toEqual([10, 1, 0]);
  expect([...screen.slice(1022, 1025)]).toEqual([0, 66, 0]);
  expect([...screen.slice(2015, 2020)]).toEqual([0, 67, 68, 69, 0]);
  expect(
    [...c.origins.overlapping(dst, dst + 4096)].map((o) => [o.start - dst, o.end - o.start, o.offset, o.map]),
  ).toEqual([
    [0, 4, 524, { first: 3 }],
    [2046, 2, 512, { first: 65 }],
    [4032, 6, 514, { first: 65 }],
  ]);
});

test.skipIf(!program || !process.env.DQIX_BASE_SAVE)(
  "dialogue has two complete tile maps and cannot display adjacent game state",
  () => {
    if (!program || !process.env.DQIX_BASE_SAVE) throw new Error("Missing game fixture");
    const c = new Console(program, { save: readFileSync(process.env.DQIX_BASE_SAVE), bootTime: 1760000000 });
    for (let frame = 1; frame <= 2085; frame++) {
      c.frame({ buttons: frame % 90 < 5 ? 1 : frame > 1900 && frame < 2030 ? 128 : 0 });
    }
    const screen = c.view.getUint32(0x02107800, true);
    const window = c.view.getUint32(0x0210781c, true);
    const next = c.view.getUint32(window + 0x34, true);
    expect(screen).toBeGreaterThan(0);
    expect(next).toBeGreaterThanOrEqual(screen + 0x1000);
    // Only 24 rows in the second map contain text. No game state belongs below them.
    expect(c.memory.subarray(0x0600fe00, 0x06010000).every((b) => b === 0)).toBe(true);
  },
);

test("numbered window tiles keep their starting index and palette through clipped repaints", () => {
  const rom = fixture(),
    index = new ArtIndex(rom),
    reader = new ArtReader(rom);
  const marks = new Origins();
  marks.tileRun(20, 32, 104, true);
  marks.tileRun(100, 12, 0xc02, false);
  marks.copy(30, 104, 16, 2);
  marks.copy(108, 108, 8, 1);
  const tiles = Uint16Array.of(
    0xc02,
    0xc02,
    0x206d,
    0x206e,
    0x106f,
    0x1070,
    0x1071,
    0x1072,
    0x2073,
    0x2074,
    0xc02,
    0xc02,
  );
  const encode = () => {
    const out = new Writer();
    index.upload(out, new Uint32Array(tiles.buffer), 100, marks.ranges);
    expect(reader.read(new Reader(out.bytes), 24)).toEqual(new Uint8Array(tiles.buffer));
    return new Reader(out.bytes);
  };
  const full = encode();
  for (const [length, step, first] of [
    [4, 0, 0xc02],
    [4, 1, 0x206d],
    [8, 1, 0x106f],
    [4, 1, 0x2073],
    [4, 0, 0xc02],
  ] as const)
    expect([full.number(), full.number(), full.number(), full.number()]).toEqual([
      0,
      length,
      2048 + step,
      first,
    ]);
  expect(full.isDone).toBe(true);
  tiles[0] = 23;
  expect(encode).toThrow("Unclassified art");
  for (const [n, op, tile] of [
    [3, 2048, 0],
    [4, 2048, 65536],
    [4, 2049, 1023],
    [2050, 2048, 1],
  ] as const) {
    const out = new Writer();
    for (const word of [0, n, op, tile]) out.number(word);
    expect(() => reader.read(new Reader(out.bytes), n)).toThrow("Invalid window tiles");
  }
});

test("NPC tints saturate RGB555 separately and survive a clipped copy", () => {
  const rom = fixture(),
    index = new ArtIndex(rom),
    reader = new ArtReader(rom);
  const marks = new Origins();
  marks.read(20, 16, 512);
  // Add red, green and blue to the synthetic palette's ascending byte pairs.
  const tint = 3 | (13 << 5) | (26 << 10);
  marks.tint(20, 100, 16, tint);
  marks.copy(102, 200, 8);
  const bytes = new Uint8Array(8);
  for (let i = 0; i < bytes.length; i += 2) {
    const original = 32 + i + (33 + i) * 256;
    const red = Math.min(31, (original & 31) + 3),
      green = Math.min(31, ((original >> 5) & 31) + 13);
    new DataView(bytes.buffer).setUint16(i, red + green * 32 + 31 * 1024, true);
  }
  const out = new Writer();
  index.upload(out, new Uint32Array(bytes.buffer), 200, marks.ranges);
  const packet = new Reader(out.bytes);
  expect(Array.from({ length: 8 }, () => packet.number())).toEqual([0, 8, 2050, tint, 0, 0, 0, 2]);
  expect(packet.isDone).toBe(true);
  expect(reader.read(new Reader(out.bytes), 8)).toEqual(bytes);
  out.clear();
  bytes[0] = 0;
  expect(() => index.upload(out, new Uint32Array(bytes.buffer), 200, marks.ranges)).toThrow(
    "Unclassified art",
  );
  for (const [length, colour] of [
    [3, tint],
    [8, 32768],
  ] as const) {
    out.clear();
    for (const n of [0, length, 2050, colour, 0, 0, 0, 2]) out.number(n);
    expect(() => reader.read(new Reader(out.bytes), length)).toThrow("Invalid palette tint");
  }
});

test.skipIf(!program || !process.env.DQIX_BASE_SAVE)(
  "the character and party palette scripts produce the same colours as the game",
  () => {
    const save = process.env.DQIX_BASE_SAVE;
    if (!program || !save) throw new Error("Missing fixtures");
    const c = new Console(program, { bootTime: 1760000000, save: readFileSync(save) });
    for (let i = 1; i <= 1100; i++) c.frame({ buttons: i % 90 < 5 ? 1 : 0 });
    const index = program.art,
      reader = new ArtReader(program.rom);
    for (const [at, size, part] of [
      [0x2109928, 296, 3],
      [0x2109dcc, 512, 4],
    ] as const) {
      const out = new Writer();
      index.upload(out, new Uint32Array(c.memory.buffer, at, size / 4), at, c.origins.ranges);
      const packet = new Reader(out.bytes);
      expect(Array.from({ length: 5 }, () => packet.number())).toEqual([
        size * 2 + 1,
        program.rom.files.length,
        0,
        part,
        0,
      ]);
      expect(packet.isDone).toBe(true);
      expect(reader.read(new Reader(out.bytes), size)).toEqual(c.memory.slice(at, at + size));
    }
  },
);

test("screen rows retain local tile numbers while switching palettes in place", () => {
  const rom = fixture(),
    marks = new Origins();
  marks.read(16, 16, 512);
  marks.copy(18, 100, 8, 2);
  marks.copy(100, 100, 8, 4);
  const bytes = rom.file(0).slice(2, 10);
  for (let i = 1; i < 8; i += 2) bytes[i] = ((bytes[i] ?? 0) & 15) | 64;
  const out = new Writer();
  new ArtIndex(rom).upload(out, new Uint32Array(bytes.buffer), 100, marks.ranges);
  const packet = new Reader(out.bytes);
  expect(Array.from({ length: 7 }, () => packet.number())).toEqual([0, 8, 1540, 0, 0, 0, 2]);
  expect(packet.isDone).toBe(true);
  expect(new ArtReader(rom).read(new Reader(out.bytes), 8)).toEqual(bytes);
});

test("scene lighting scales an assembled palette without losing its parts", () => {
  const rom = fixture(),
    marks = new Origins();
  marks.read(100, 4, 512);
  marks.read(104, 4, 520);
  marks.tint(100, 200, 8, 31, true);
  marks.copy(200, 300, 8);
  const bytes = Uint8Array.of(30, 0, 0, 0, 6, 0, 8, 0);
  const out = new Writer();
  new ArtIndex(rom).upload(out, new Uint32Array(bytes.buffer), 300, marks.ranges);
  const packet = new Reader(out.bytes);
  for (const start of [0, 8])
    expect(Array.from({ length: 8 }, () => packet.number())).toEqual([0, 4, 2051, 31, 0, 0, 0, start]);
  expect(packet.isDone).toBe(true);
  expect(new ArtReader(rom).read(new Reader(out.bytes), 8)).toEqual(bytes);
});

test.skipIf(!debug)("NPC palette padding cannot read into the animation record", () => {
  if (!program) throw new Error("Missing debug program");
  const c = new Console(program, { bootTime: 1760000000 });
  for (let frame = 0; frame < 1000; frame++) c.frame({ buttons: 0 });
  const calls = c.game as typeof c.game & {
    _ZN13SafeAllocator11CreateTypeAEPvj(allocator: number, buffer: number, bytes: number): void;
    func_0203fd5c(sprite: number, name: number, allocator: number, source: number): void;
  };
  // Scratch bytes below the game's main memory. Empty sprite with no frames,
  // then the palette, a marked animation header and a count of zero.
  const allocator = 0x01000000,
    src = allocator + 0x200,
    sprite = allocator + 0x900,
    name = allocator + 0x980;
  c.memory.fill(0, allocator, allocator + 0x4000);
  calls._ZN13SafeAllocator11CreateTypeAEPvj(allocator, allocator + 0x1000, 0x3000);
  c.memory.set([114, 0], name);
  for (const count of [1, 16, 17, 255, 256]) {
    const bytes = count * 2,
      bank = count <= 16 ? 32 : 512;
    c.memory.fill(0, src, src + 0x500);
    c.view.setUint32(src + 4, count, true);
    c.memory.fill(23, src + 8, src + 8 + bytes);
    c.memory.fill(77, src + 8 + bytes, src + 8 + bytes + 30);
    c.origins.read(src, 0x500, 700);
    calls.func_0203fd5c(sprite, name, allocator, src);
    const at = c.view.getUint32(sprite + 16, true);
    expect(c.view.getUint32(sprite + 12, true)).toBe(bank / 2);
    expect(c.memory.slice(at, at + bank)).toEqual(new Uint8Array(bank).fill(23, 0, bytes));
    const [colours, padding] = c.origins.overlapping(at, at + bank);
    expect(colours).toMatchObject({ start: at, offset: 708, end: at + bytes });
    if (bytes < bank) expect(padding).toMatchObject({ start: at + bytes, end: at + bank, map: { fill: 0 } });
  }
});

test.skipIf(!debug)(
  "a scratch read returns its length and preserves the caller's loader lock on a miss",
  () => {
    if (!program) throw new Error("Missing debug program");
    const c = new Console(program, { bootTime: 1760000000 });
    for (let frame = 0; frame < 1000; frame++) c.frame({ buttons: 0 });
    const calls = c.game as typeof c.game & {
      _ZN16BackgroundLoader11GetInstanceEv(): number;
      LoadFileToScratchSpace_ov001_0215a750(name: number, output: number): number;
    };
    const loader = calls._ZN16BackgroundLoader11GetInstanceEv();
    expect(loader).toBeGreaterThan(0);
    const name = 0x01000000,
      out = name + 128;
    c.view.setUint32(loader + 0x788, 1, true);
    for (const path of ["data/missing-file", "data/ani/bg_def.bncl"]) {
      c.memory.set(Buffer.from(`${path}\0`), name);
      const size = calls.LoadFileToScratchSpace_ov001_0215a750(name, out);
      expect(c.view.getUint32(loader + 0x788, true)).toBe(1);
      expect(size).toBe(program.rom.paths.has(path) ? program.rom.file(path).length : 0);
    }
  },
);

test("neither the last match nor the block index admits file padding", () => {
  for (const shortFirst of [true, false]) {
    const rom = fixture();
    const prefix = Uint8Array.from({ length: 32 }, (_, i) => i + 10);
    const tile = new Uint8Array(32);
    tile.set([6, 7, 8, 9]);
    for (const short of [shortFirst, !shortFirst]) {
      const id = rom.files.length,
        start = id * 80 + 512;
      rom.paths.set(short ? "data/short" : "data/whole", id);
      rom.files.push({ id, start, end: start + (short ? 36 : 32) });
      if (short) {
        rom.file(id).set(prefix);
        rom.file(id).set(tile.subarray(0, 4), 32);
      } else rom.file(id).set(tile);
    }
    const index = new ArtIndex(rom),
      reader = new ArtReader(rom);
    for (const input of [tile, prefix, tile]) {
      const packet = new Writer();
      index.write(packet, new Uint32Array(input.buffer));
      expect(reader.read(new Reader(packet.bytes), 32)).toEqual(input);
    }
  }
});

test("one tile is valid in a map but cannot introduce a literal palette entry", () => {
  const rom = fixture(),
    index = new ArtIndex(rom),
    reader = new ArtReader(rom);
  const input = Uint32Array.of(0x1234),
    bg = 0x06000000,
    palette = 0x05000000;
  const marks = new Origins();
  for (const at of [bg, palette]) marks.tileRun(at, 1, 0x1234, false);
  const packet = new Writer();
  index.upload(packet, input, bg, marks.ranges);
  expect(reader.read(new Reader(packet.bytes), 4, bg)).toEqual(new Uint8Array(input.buffer));
  expect(() => reader.read(new Reader(packet.bytes), 4, palette)).toThrow("Invalid window tiles");
  expect(() => index.upload(new Writer(), input, palette, marks.ranges)).toThrow("Unclassified art");
});

test("the full local image wins over a duplicate prefix even for repeating multicolour tiles", () => {
  for (const shortFirst of [true, false]) {
    const rom = fixture();
    const words = new Uint32Array(9).fill(0x44332211);
    words[8] = 0x12345678;
    for (const short of [shortFirst, !shortFirst]) {
      const id = rom.files.length,
        start = 512 + id * 80;
      rom.paths.set(short ? "data/tile" : "data/image", id);
      rom.files.push({ id, start, end: start + (short ? 32 : 36) });
      rom.file(id).set(new Uint8Array(words.buffer, 0, short ? 32 : 36));
    }
    const index = new ArtIndex(rom),
      reader = new ArtReader(rom);
    for (const size of [32, 36]) {
      const packet = new Writer();
      index.write(packet, words.subarray(0, size / 4));
      expect(reader.read(new Reader(packet.bytes), size)).toEqual(new Uint8Array(words.buffer, 0, size));
    }
  }
});

test("a longer file may match a prefix of the following tile", () => {
  const rom = fixture();
  const data = Uint8Array.from({ length: 64 }, (_, i) => i + 1);
  for (const bytes of [data.slice(0, 32), data.slice(32), data.slice(0, 36)]) {
    const id = rom.files.length,
      start = 512 + id * 80;
    rom.paths.set(`data/tile${id}`, id);
    rom.files.push({ id, start, end: start + bytes.length });
    rom.file(id).set(bytes);
  }
  const packet = new Writer();
  new ArtIndex(rom).write(packet, new Uint32Array(data.buffer));
  expect(new ArtReader(rom).read(new Reader(packet.bytes), 64)).toEqual(data);
});
