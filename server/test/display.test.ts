import { expect, test } from "bun:test";
import { ArtReader } from "@dqix/wire/art";
import { Decoder, Encoder } from "@dqix/wire/stream";
import { border, letter, Tiles } from "@dqix/wire/tiles";
import { FlatChip } from "../../client/src/render/flat.ts";
import { readGlyphs } from "../../client/src/render/fonts.ts";
import { Fonts } from "../../client/src/render/letters.ts";
import { Memory } from "../../client/src/render/memory.ts";
import { Console, loadProgram } from "../src/console.ts";
import { shownBy, takePicture } from "../src/picture.ts";

const rom = process.env.DQIX_ROM;
test.skipIf(!rom)("video writes survive skipped frames, changing readers and restoring clean pages", () => {
  const program = loadProgram(rom ?? "");
  const c = new Console(program, { bootTime: 0 });
  const first = new Encoder(program.art);
  const second = new Encoder(program.art);
  const full = new Encoder(program.art);
  const pages = c.video?.pages;
  if (!pages) throw Error("No display tracking");
  const { MoveBytes, FillBytes, Store64, Store8 } = c.game as Record<string, unknown>;
  if (
    typeof MoveBytes !== "function" ||
    typeof FillBytes !== "function" ||
    typeof Store64 !== "function" ||
    typeof Store8 !== "function"
  )
    throw Error("No stores");
  let frame = 0;
  function compare() {
    const shown = shownBy(c, ++frame);
    const { video, ...untracked } = shown;
    const packet = first.encode(shown, [], 0);
    const expected = full.encode(untracked, [], 0);
    return Buffer.compare(packet, expected) === 0;
  }
  const bank = 0x06000000;
  const page = bank >>> 16;
  expect(compare()).toBe(true);
  const clean = c.state();
  // Scalar stores through an immediate offset can cross page boundaries.
  // These synthetic stores bypass the game routines that name the fills.
  c.origins.mapRow(0, bank + 65532, 8, 255);
  Store64(bank, -1n, 65532, 0);
  expect([...pages.subarray(page, page + 2)]).toEqual([1, 1]);
  FillBytes(bank + 0x20000, 0xff, 0x20000);
  MoveBytes(bank + 0x40000, bank + 0x20000, 0x20000);
  expect([...pages.subarray(page + 2, page + 6)]).toEqual([1, 1, 1, 1]);
  expect(compare()).toBe(true);
  expect(pages[page]).toBe(0);
  c.origins.mapRow(0, bank, 1, 255);
  Store8(bank, 255, 0, 0);
  second.encode(shownBy(c, frame), [], 0);
  expect(pages[page]).toBe(0);
  expect(compare()).toBe(true);
  c.restore(clean);
  expect(compare()).toBe(true);
  // A deliberately lost write must be detectable by the independent stream.
  FillBytes(bank, 255, 32);
  pages.fill(0);
  expect(compare()).toBe(false);
});

test.skipIf(!rom)(
  "a live background keeps the same letters as a fresh picture when only the stamp changed",
  () => {
    const program = loadProgram(rom ?? "");
    const c = new Console(program, { bootTime: 0 });
    const read = (kind: string) => program.rom.file(`data/pack_lv5/${kind}_s7.bin`);
    const glyphs = readGlyphs(read("fi"), read("fd"));
    const fonts = new Fonts([{ family: "Test", weight: 600, glyphs }]);
    const tiles = new Tiles(program.rom);
    const bg = 0x06000000;
    c.view.setUint16(0x04000304, 2, true);
    c.view.setUint32(0x04000000, 0x10200, true);
    c.view.setUint16(0x0400000a, 0x100, true);
    c.memory.fill(17, 0x05000000, 0x05000020);
    // Two vertically adjacent tiles in the first background map.
    for (const row of [0, 1]) {
      const at = bg + 2048 + row * 64;
      c.view.setUint16(at, 1 + row, true);
      c.origins.tileRun(at, 1, 1 + row, false);
    }
    function viewer() {
      const memory = new Memory();
      const chip = new FlatChip(memory, memory.main, fonts);
      const encoder = new Encoder(program.art),
        decoder = new Decoder(new ArtReader(program.rom));
      return (background = false) => {
        const update = decoder.decode(
          background ? encoder.background(takePicture(c)) : encoder.encode(shownBy(c, 1), [], 0),
        );
        memory.now++;
        for (const { address, data, paint } of update.memory) memory.write(address, data, paint);
        chip.draw();
        chip.prepareLetters();
        return {
          letters: chip.picture.letters.map((l) => fonts.glyphOf(l).text).join(""),
          tiles: memory.main.backgrounds.tiles,
          art: memory.main.backgrounds.art,
        };
      };
    }
    const live = viewer(),
      full = viewer();
    function draw(text: string, colour = 1) {
      const canvas = 0x02200000;
      c.view.setUint32(canvas + 8, bg + 32, true);
      c.view.setUint16(canvas + 0xa8, 1, true);
      c.view.setUint16(canvas + 0xaa, 2, true);
      c.memory.fill(0, bg + 32, bg + 96);
      c.origins.copy(0, bg + 32, 64);
      if (text === "window") {
        for (const y of [0, 8]) c.origins.paint(c.view, canvas, 0, y, border(0), 8, 8, true);
      } else if (text !== " ") {
        const glyph = glyphs.findIndex((g) => g.text === text);
        c.origins.paint(c.view, canvas, 0, 3, letter(0, glyph, colour), 8, 12, true);
      }
      for (const { start, tile } of c.origins.overlapping(bg + 32, bg + 96))
        if (tile) c.memory.set(tiles.draw(tile), start);
      c.video.pages[bg >>> 16] = 1;
      const fresh = viewer()(true);
      expect(live()).toEqual(fresh);
      expect(full(true)).toEqual(fresh);
      expect(fresh.letters).toBe(text === "window" || text === " " ? "" : text);
    }
    draw("8");
    const top = c.memory.slice(bg + 32, bg + 64);
    draw("9");
    expect(c.memory.slice(bg + 32, bg + 64)).toEqual(top);
    draw("9", 2);
    draw(" ");
    draw(" ");
    draw("8");
    draw("window");
  },
);
