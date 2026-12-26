import { expect, test } from "bun:test";
import { GLYPH_SIZE } from "@dqix/rom/glyph";
import { ArtReader } from "@dqix/wire/art";
import { Reader, Writer } from "@dqix/wire/bytes";
import {
  DISPLAY,
  TextureReader,
  type Textures,
  textureBytes,
  textureGlyph,
  writeTextures,
} from "@dqix/wire/textures";
import { Console, loadProgram } from "./console.ts";

const { DQIX_ROM } = process.env;

test.skipIf(!DQIX_ROM)("partial uploads, clears and slot changes leave queued materials intact", () => {
  if (!DQIX_ROM) throw Error("Missing ROM");
  const program = loadProgram(DQIX_ROM);
  const c = new Console(program, { bootTime: 1760000000 });
  const reader = new TextureReader(new ArtReader(program.rom));
  const { textures, memory } = c;
  const bank = 0x06820000,
    scratch = 0x02000000;
  memory[0x04000241] = 0x83;
  c.view.setUint32(0x04000000, 6 << 16, true);
  function upload(at: number, size: number, value: number) {
    memory.fill(value, scratch, scratch + size);
    textures.upload(scratch, bank + at, size);
  }
  function send(previous: Textures = []) {
    const packet = new Writer();
    writeTextures(packet, textures.bindings(), previous);
    return reader.read(new Reader(packet.bytes), previous, true);
  }
  upload(0, 16, 2);
  const original = send();
  upload(4, 4, 3);
  textures.clear(bank + 8, 4);
  const edited = send(original);
  const expected = Uint8Array.of(2, 2, 2, 2, 3, 3, 3, 3, 0, 0, 0, 0, 2, 2, 2, 2);
  expect(textureBytes(edited, 0, 16)).toEqual(expected);
  expect(textureBytes(edited, DISPLAY, 16)).toEqual(expected);
  expect(textureBytes(original, 0, 16)).toEqual(new Uint8Array(16).fill(2));
  expect(edited[0]?.bytes).toBe(original[0]?.bytes);
  expect(send()).toEqual(edited);
  expect(send(edited)).toBe(edited);
  memory[0x04000241] = 0x93;
  const moved = send(edited);
  expect(textureBytes(moved, 0, 16)).toEqual(new Uint8Array(16));
  expect(textureBytes(moved, 0x40000, 16)).toEqual(expected);
  expect(textureBytes(moved, DISPLAY, 16)).toEqual(expected);
  textures.clear(bank, 16);
  expect(send(moved)).toEqual([]);
});

test.skipIf(!DQIX_ROM)(
  "only whole letters survive a clipped ROM source or partial texture replacement",
  () => {
    if (!DQIX_ROM) throw Error("Missing ROM");
    const { rom } = loadProgram(DQIX_ROM);
    const font = rom.paths.get("data/pack_lv5/fi_s7.bin");
    if (font === undefined) throw Error("Missing font");
    const reader = new TextureReader(new ArtReader(rom));
    const size = 2 * GLYPH_SIZE;
    const recipe = (n: number) => {
      const out = new Writer();
      for (const word of [2 * n + 1, font, 0, 1, 0]) out.number(word);
      if (n < size) for (const word of [0, size - n, 0]) out.number(word);
      return reader.resolve({
        start: 0,
        end: size,
        size,
        offset: 0,
        name: Buffer.from(out.bytes).toString("base64"),
      });
    };
    const full = recipe(size);
    expect(textureGlyph([full], GLYPH_SIZE)?.glyph).toBe(1);
    expect(textureGlyph([recipe(size - 4)], GLYPH_SIZE)).toBeUndefined();
    expect(textureGlyph([{ ...full, end: 4 }], 0)).toBeUndefined();
    expect(textureGlyph([{ ...full, start: 4, offset: 4 }], 0)).toBeUndefined();
    expect(textureGlyph([{ ...full, start: 4, offset: 4 }], GLYPH_SIZE)?.glyph).toBe(1);
  },
);
