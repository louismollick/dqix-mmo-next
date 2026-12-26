import { expect, test } from "bun:test";
import { Encoder } from "@dqix/wire/stream";
import { Console, loadProgram } from "../src/console.ts";
import { shownBy } from "../src/picture.ts";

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
