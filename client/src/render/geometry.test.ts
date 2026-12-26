import { expect, test } from "bun:test";
import { FADE, GLYPH, MESSAGE, NPC_PIECE, QUAD, SPRITE, WINDOW } from "@dqix/wire/commands";
import { Geometry } from "./geometry.ts";

const pixel = 4096;
// Let the full UI depth range through the far plane.
const draw = (...entries: number[]) =>
  new Geometry().run({
    drawing: Uint32Array.of(
      0x110,
      0,
      0x1016,
      pixel,
      0,
      0,
      0,
      0,
      pixel,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      pixel,
      0x110,
      2,
      ...entries,
    ),
    models: new Map(),
  });

test("a scrolling glyph clips its top while the next message stays at full height", () => {
  const p = draw(GLYPH, -3, -5, -12, 0x10000, 0x120, 0x3333, 18, 1, MESSAGE, 0x1234, 0x220);
  expect(p.count).toBe(2);
  expect([...p.positions.slice(0, 2)]).toEqual([-3 * pixel, pixel]);
  expect(p.positions[9]).toBe(11 * pixel);
  expect([...p.coordinates.slice(0, 8)]).toEqual([0, 96, 256, 96, 256, 256, 0, 256]);
  expect(p.positions[17]).toBe(116 * pixel);
  expect(p.positions[25]).toBe(244 * pixel);
  expect([...p.textures.slice(0, 2)]).toEqual([0x6c902000, 0x6e501234]);
  expect([...p.palettes.slice(0, 2)]).toEqual([18, 34]);
});

test("a sprite carries its palette units, tint and dimensions", () => {
  const p = draw(SPRITE, 0x100, 0x80, 0x42810021, 0x10002, 7, 45, 0x4321);
  expect(p.textures[0]).toBe(0x29100020);
  expect(p.palettes[0]).toBe(16);
  expect(p.attributes[0]).toBe(0x070d80c0);
  expect([...p.colours.slice(0, 3)]).toEqual([1, 25, 16]);
  expect([...p.coordinates.slice(4, 6)]).toEqual([256, 512]);
  expect([...p.positions.slice(0, 2)]).toEqual([129 * pixel, 98 * pixel]);
});

test("an NPC mirrors within its frame at the preceding vertex depth", () => {
  const p = new Geometry().run({
    drawing: Uint32Array.of(
      QUAD,
      0x1f00c0,
      0,
      0,
      0,
      0,
      pixel,
      0,
      0,
      pixel,
      pixel,
      0,
      0,
      pixel,
      57,
      NPC_PIECE,
      0x2c000000,
      4,
      0x1f00c0,
      0x67fff,
      3 | (5 << 16),
      8 | (16 << 16),
      24 | (20 << 16),
    ),
    models: new Map(),
  });
  expect(p.count).toBe(2);
  expect([...p.positions.slice(16, 19)]).toEqual([13 * pixel, 15 * pixel, 57]);
  expect([...p.coordinates.slice(8, 14)]).toEqual([128, 0, 0, 0, 0, 256]);
});

test("a window stretches only loaded border tiles, after the fill", () => {
  const p = draw(
    WINDOW,
    2 * pixel,
    20 * pixel,
    128 * pixel,
    38 * pixel,
    31,
    0x180,
    ...new Uint32Array(14),
    0x100,
    0x80,
  );
  expect(p.count).toBe(2);
  expect([...p.positions.slice(0, 2)]).toEqual([5 * pixel, 23 * pixel]);
  expect([...p.positions.slice(16, 18)]).toEqual([pixel, 18 * pixel]);
  expect(p.positions[25]).toBe(58 * pixel);
  expect(p.textures[1]).toBe(0x2c000020);
  expect(p.palettes[1]).toBe(8);
});

test("only an opaque scene fade adds a second pass", () => {
  const p = draw(FADE, 0, 31, 30, FADE, 0, 31, 31, FADE, 1, 31, 31, FADE, 2, 31, 31);
  expect([...p.attributes.slice(0, p.count)]).toEqual([
    0x3a1e80c0, 0x3a1f80c0, 0x3a0080c0, 0x1f00c0, 0x1f00c0,
  ]);
});
