import { expect, test } from "bun:test";
import { letter, stamp } from "@dqix/wire/tiles";
import { dictionary } from "../language";
import { FlatChip, WIDTH } from "./flat.ts";
import { letterTargets } from "./ink.ts";
import { localize } from "./labels.ts";
import { Fonts } from "./letters.ts";
import { Memory } from "./memory.ts";

function lettering() {
  const memory = new Memory();
  const { registers, backgrounds } = memory.main;
  const finder = new Fonts([
    {
      family: "Test",
      weight: 600,
      glyphs: [{ text: "H", code: "H", width: 3, columns: [127, 8, 127], left: 0, ink: 15 }],
    },
  ]);
  memory.write(0x04000304, Uint8Array.of(2, 0));
  memory.palettes.halves[1] = 31;
  // Same H in two independent tiles on BG1 and BG2, at (8,8).
  for (const i of [1, 2]) {
    backgrounds.tiles.set(i * 32, new Uint32Array(64).fill(stamp(letter(0, 0, 1), 0, 0)));
    registers.halves[4 + i] = i << 8;
    backgrounds.halves[i * 1024 + 33] = i;
    for (let y = 0; y < 7; y++) backgrounds.halves[i * 16 + y * 2] = y === 3 ? 0x111 : 0x101;
  }
  const fresh = () => new FlatChip(memory, memory.main, finder);
  const render = (chip: FlatChip) => {
    chip.draw();
    chip.prepareLetters();
    return chip.picture;
  };
  return { memory, registers, backgrounds, finder, fresh, render };
}

test("unknown ink adjacent to a label blocks translation of a recognised prefix", () => {
  const { registers, backgrounds, fresh, finder } = lettering();
  registers.words[0] = 0x10200;
  backgrounds.halves[1024 + 34] = 3;
  backgrounds.tiles.set(
    32,
    new Uint32Array(64).map((_, i) => stamp(letter(0, 0, 1), i & 4, 0)),
  );
  backgrounds.tiles.set(96, new Uint32Array(64).fill(stamp(letter(0, 0, 1), 0, 0)));
  const book = dictionary("HHH\t茶");
  function row(stroke: number) {
    for (let y = 0; y < 7; y++) {
      const col = y === 3 ? 0x111 : 0x101;
      backgrounds.halves[16 + y * 2 + 1] = col;
      backgrounds.halves[48 + y * 2] = col;
      backgrounds.halves[48 + y * 2 + 1] = stroke;
      backgrounds.halves[1024 + 35] = 4;
      backgrounds.halves[64 + y * 2] = stroke >> 16;
    }
    const chip = fresh();
    chip.draw();
    chip.prepareLetters(true);
    expect(chip.picture.letters).toHaveLength(3);
    return localize(chip.picture.letters, finder, book, new Set())
      .map((l) => l.label ?? finder.glyphOf(l).text)
      .join("");
  }
  expect(row(0)).toBe("茶");
  for (const gap of [2, 4, 7]) expect(row(1 << ((gap - 1) * 4))).toBe("HHH");
  expect(row(1 << 28)).toBe("茶");
});

test("removing a clipped letter restores the lower letter even on unchanged rows", () => {
  const { memory, registers, backgrounds, fresh, render } = lettering();
  registers.words[0] = 0x12600;
  registers.halves[0x40 / 2] = (8 << 8) | 9;
  registers.halves[0x44 / 2] = (8 << 8) | 15;
  registers.halves[0x48 / 2] = 6;
  registers.halves[0x4a / 2] = 4;
  const chip = fresh();
  const at = 9 * WIDTH + 10;
  expect(render(chip).order[at]).toBe(0);
  backgrounds.write(32, Uint8Array.of(0, 0), ++memory.now);
  const updated = render(chip);
  const expected = render(fresh());
  expect(expected.order[at]).toBe(3);
  expect(updated.order[at]).toBe(expected.order[at]);
  expect(updated.letters).toEqual(expected.letters);
});

test("letter blending keeps both weights and only uses an enabled backdrop", () => {
  const { registers, fresh, render } = lettering();
  registers.words[0] = 0x10308;
  registers.halves[4] = 1;
  registers.halves[0x52 / 2] = 0x0608;
  const chip = fresh();
  for (const [targets, backdrop] of [
    [0x2142, 0],
    [0x0142, null],
  ] as const) {
    registers.halves[0x50 / 2] = targets;
    const picture = render(chip);
    expect(picture.letters[0]?.shown).toBe(62);
    expect(picture.letters[0]?.blend).toEqual({ own: 8, other: 6, backdrop });
  }
});

test("two strokes of the same letter can have different blend targets", () => {
  const { registers, backgrounds, fresh, render } = lettering();
  registers.words[0] = 0x10708;
  registers.halves[4] = 1;
  registers.halves[6] = 0x202;
  registers.halves[0x50 / 2] = 0x2142;
  registers.halves[0x52 / 2] = 0x0608;
  // Only the right stroke has BG2 behind it. BG2 is not a blend target.
  for (let row = 0; row < 7; row++) backgrounds.halves[32 + row * 2] = 0x100;
  const picture = render(fresh());
  const targets = new Uint32Array(picture.order.length);
  letterTargets(picture, targets);
  expect(picture.letters[0]?.blend?.backdrop).toBe(0);
  expect((targets[8 * WIDTH + 8] ?? 0) >>> 8).toBe(0);
  expect((targets[8 * WIDTH + 10] ?? 0) >>> 8).toBe(255);
});

test("sharp letters keep their own priority in the gaps between original dots", () => {
  const { registers, fresh, render } = lettering();
  registers.words[0] = 0x10308;
  registers.halves[4] = 3;
  const chip = fresh();
  const picture = render(chip);
  const on = picture.letters[0]?.place ?? 0;
  expect(on).toBeGreaterThan(0);
  expect(on).toBeLessThan(picture.worldPlace);
  registers.halves[4] = 0;
  expect(render(chip).worldPlace).toBeLessThan(on);
});

test("the last writer wins even if the new ink has the same colour", () => {
  const { memory, registers, backgrounds, fresh, render } = lettering();
  registers.words[0] = 0x10200;
  const chip = fresh();
  expect(render(chip).letters).toHaveLength(1);
  const bytes = backgrounds.bytes.slice(32, 64);
  memory.now++;
  memory.write(0x06000020, bytes);
  expect(render(chip).letters).toHaveLength(0);
  memory.now++;
  memory.write(0x06000020, bytes, [
    { address: 0x06000020, writers: new Uint32Array(64).fill(stamp(letter(0, 0, 1), 0, 0)) },
  ]);
  memory.write(0x04000014, Uint8Array.of(3, 0));
  expect(render(chip).letters).toMatchObject([{ x: 5, y: 8 }]);
});

test("printed labels follow their original tiles through movement, recolouring and partial erasure", () => {
  const { memory, registers, backgrounds, fresh, render } = lettering();
  registers.words[0] = 0x10200;
  const bytes = backgrounds.bytes.slice(32, 64);
  for (let y = 0; y < 7; y++) bytes.set(bytes.slice(y * 4, y * 4 + 2), y * 4 + 2);
  const base = { address: 0x06000020, sheet: "test", offset: 0, length: 32 };
  memory.write(base.address, bytes, [base]);
  const chip = fresh();
  expect(render(chip).letters).toMatchObject([
    { x: 8, y: 8 },
    { x: 12, y: 8 },
  ]);
  memory.now++;
  memory.write(0x05000002, Uint8Array.of(0xe0, 3));
  memory.write(0x04000014, Uint8Array.of(2, 0));
  expect(render(chip).letters).toMatchObject([
    { x: 6, shown: 62 << 8 },
    { x: 10, shown: 62 << 8 },
  ]);
  memory.now++;
  const writers = new Uint32Array(64);
  writers[0] = 1 << 24;
  const edited = bytes.slice();
  edited[0] = 0;
  memory.write(base.address, edited, [
    { ...base, base: new Uint32Array(bytes.buffer) },
    { address: base.address, writers },
  ]);
  expect(render(chip).letters).toMatchObject([{ x: 10 }]);
});
