import { expect, test } from "bun:test";
import { Rom } from "@dqix/rom/rom";
import { ArtIndex, ArtReader, UnclassifiedArt } from "./art.ts";
import { Reader, Writer } from "./bytes.ts";
import { rectangle, Tiles } from "./tiles.ts";

function emptyRom(bytes: Uint8Array) {
  new DataView(bytes.buffer).setUint32(0x44, 8, true);
  return new Rom((start, length) => bytes.subarray(start, start + length));
}

test("a clipped tile must still match through the last uploaded byte", () => {
  const rom = emptyRom(new Uint8Array(512));
  const index = new ArtIndex(rom);
  const tile = { fill: 0, stamps: [rectangle(3, 1, 0, 6, 8)] };
  const origin = { start: 4, end: 20, archive: 0, offset: 3, tile };
  const bytes = new Uint8Array(20);
  bytes.set(new Tiles(rom).draw(tile).subarray(3, 19), 4);
  const words = new Uint32Array(bytes.buffer);
  const writer = new Writer();
  index.upload(writer, words, 0, [origin]);
  expect(new ArtReader(rom).read(new Reader(writer.bytes), bytes.length)).toEqual(bytes);

  bytes[19] = 255;
  expect(() => index.upload(new Writer(), words, 0, [origin])).toThrow(UnclassifiedArt);
});

test("dense tiles use verified clipped recipes within the original stamp limit", () => {
  const bytes = new Uint8Array(544);
  const rom = emptyRom(bytes);
  rom.paths.set("data/background", 0);
  rom.files.push({ id: 0, start: 512, end: 544 });
  const background = bytes.subarray(512);
  for (let i = 0; i < background.length; i++) background[i] = i + 32;
  const index = new ArtIndex(rom);
  const reader = new ArtReader(rom);
  // Sixteen visible marks, with an earlier overlapping mark and some
  // untouched background. The low and high pixels can have different writers.
  const stamps = [rectangle(1, 0, 0, 8, 4)];
  for (let i = 0; i < 16; i++) stamps.push(rectangle(2 + (i % 12), i % 8, (i >> 3) * 2, 1, 2));
  for (const patterned of [false, true]) {
    const tile = { fill: 0, stamps, ...(patterned && { base: { archive: 0, offset: 512 } }) };
    const pixels = new Tiles(rom).draw(tile, patterned ? background : undefined);
    for (const [offset, length] of [
      [0, 32],
      [3, 20],
    ] as const) {
      const origin = { start: 0, end: length, archive: 0, offset, tile };
      const visible = pixels.slice(offset, offset + length);
      const words = new Uint32Array(visible.buffer);
      const writer = new Writer();
      index.upload(writer, words, 0, [origin]);
      const input = new Reader(writer.bytes);
      expect(reader.read(input, length)).toEqual(visible);
      expect(input.isDone).toBe(true);
      visible[length - 1] = (visible[length - 1] ?? 0) ^ 1;
      expect(() => index.upload(new Writer(), words, 0, [origin])).toThrow(UnclassifiedArt);
    }
  }
});

test("even a known texture needs its own verified source", () => {
  const bytes = new Uint8Array(576);
  const rom = emptyRom(bytes);
  for (const id of [0, 1]) {
    const start = 512 + 32 * id;
    rom.paths.set(`data/tile${id}`, id);
    rom.files.push({ id, start, end: start + 32 });
    for (let i = 0; i < 32; i++) bytes[start + i] = 50 + i;
  }
  // The old buffer contents match on either side of one changed word.
  bytes.fill(0, 524, 528);
  const index = new ArtIndex(rom);
  const texture = bytes.slice(544);
  const words = new Uint32Array(texture.buffer);
  const origin = { start: 0, end: 32, archive: 0, offset: 512 };
  const writer = new Writer();
  expect(() => index.upload(new Writer(), words, 0, [])).toThrow(UnclassifiedArt);
  expect(() => index.upload(new Writer(), words, 0, [origin])).toThrow(UnclassifiedArt);
  origin.offset = 544;
  index.upload(writer, words, 0, [origin]);
  const reader = new Reader(writer.bytes);
  expect(new ArtReader(rom).read(reader, 32)).toEqual(texture);
  expect(reader.isDone).toBe(true);
  texture[12] = 255;
  expect(() => index.upload(new Writer(), words, 0, [origin])).toThrow(UnclassifiedArt);
});

test("a MODEL can recolour a vertex without changing the next binding or the ROM", () => {
  const bytes = new Uint8Array(532);
  const rom = emptyRom(bytes);
  rom.paths.set("data/model", 0);
  rom.files.push({ id: 0, start: 512, end: bytes.length });
  const words = new Uint32Array(bytes.buffer, 512);
  words.set([0x30444d42, 0x41242040, 1, 0x7fff, 123]);
  const art = new ArtReader(rom);
  const ref = { file: 0, member: 0, part: 0, offset: 4, length: 16 };
  const bind = (...changes: number[]) => new Uint32Array(art.model({ ...ref, changes }).buffer);
  expect(bind(2, 0x1234)).toEqual(Uint32Array.of(0x41242040, 1, 0x1234, 123));
  expect(bind()[2]).toBe(0x7fff);
  expect(words[3]).toBe(0x7fff);
  expect(() => bind(4, 1)).toThrow("Invalid model patch");
});
