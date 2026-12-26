import { expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { decodeDrawing } from "@dqix/wire/stream";
import { Console, loadProgram } from "../src/console.ts";
import { bootTime } from "./replay.ts";

const { DQIX_ROM } = process.env;
const program = DQIX_ROM && loadProgram(DQIX_ROM, "");
const debug = program && WebAssembly.Module.exports(program.code).some((e) => e.name === "StartGeometry");

test.skipIf(!debug)("sprite placements preserve piece order and every saved matrix", () => {
  if (!program) throw Error("Missing debug program");
  const c = new Console(program, { bootTime });
  const chip = c.game as typeof c.game & {
    StartGeometry(): void;
    _Z18SubmitModelCommandjPKv(command: number, at: number): void;
    GeometrySeedBits(): number;
    gDrawing: WebAssembly.Global<"i32">;
    func_020c54fc(out: number): void;
    func_020c552c(out: number): void;
    _ZN9SPRSprite24DrawAnimatedWithRotationEb(sprite: number, transparent: number): void;
    _ZN9SPRSprite22DrawAnimatedNoRotationEb(sprite: number, transparent: number): void;
    _ZN9SPRSprite31DrawTextureScaleRotateTranslateEib(
      sprite: number,
      index: number,
      transparent: number,
    ): void;
    _ZN9SPRSprite25DrawTextureScaleTranslateEib(sprite: number, index: number, transparent: number): void;
    _ZN9SPRSprite17DrawTextureStaticEib(sprite: number, index: number, transparent: number): void;
  };
  chip.StartGeometry();
  const list = new Uint32Array(c.memory.buffer, 0x02310000, 2);
  const send = (command: number, value: number) => {
    list.set([command, value]);
    chip._Z18SubmitModelCommandjPKv(command, list.byteOffset + 4);
  };
  const sprite = 0x02300000,
    textures = sprite + 0x88,
    pieces = textures + 16,
    animation = pieces + 16,
    out = animation + 32;
  c.memory.fill(0, sprite, out);
  const words = (at: number, ...data: number[]) => new Int32Array(c.memory.buffer, at, data.length).set(data);
  // Odd width distinguishes a half-pixel origin from centring before scale.
  words(sprite, 7, 0x20003, textures, animation, 0x80);
  words(sprite + 0x1c, 4511, -8970, 43, 333, -768, 1111, -2039, 4999, 4096);
  words(animation, 1, animation + 8, 0, 1, 1);
  words(textures + 8, 0x21819, pieces);
  words(pieces, 0x100, 0x10000011, 0x280, 0x00100010);

  const buffer = c.view.getUint32(chip.gDrawing.value, true);
  const length = () => c.view.getUint32(buffer, true);
  const hash = createHash("sha256");
  function read() {
    chip.func_020c54fc(out);
    chip.func_020c552c(out + 64);
    hash.update(c.memory.subarray(out, out + 100));
  }
  for (const draw of [
    () => chip._ZN9SPRSprite24DrawAnimatedWithRotationEb(sprite, 1),
    () => chip._ZN9SPRSprite22DrawAnimatedNoRotationEb(sprite, 0),
    () => chip._ZN9SPRSprite31DrawTextureScaleRotateTranslateEib(sprite, 1, 0),
    () => chip._ZN9SPRSprite25DrawTextureScaleTranslateEib(sprite, 1, 1),
    () => chip._ZN9SPRSprite17DrawTextureStaticEib(sprite, 1, 1),
  ]) {
    c.memory[textures + 10] = 2;
    const before = length();
    for (const [alpha, flags] of [
      [17, 1],
      [17, 2],
      [0, 3],
      [-1, 3],
    ] as const) {
      words(sprite + 0x80, (alpha << 16) | 0x4321, flags);
      draw();
      expect(length()).toBe(before);
    }
    words(sprite + 0x80, (17 << 16) | 0x4321, 3);
    for (const mode of [0, 1, 2, 3]) {
      // Projection pushes alias. Position pushes save distinct slots. Texture
      // commands must leave the game's matrices alone.
      chip.StartGeometry();
      send(0x10, mode);
      for (const count of [2, 0]) {
        c.memory[textures + 10] = count;
        const begin = length();
        draw();
        const raw = new Uint32Array(c.memory.buffer, buffer + 4 + 4 * begin, length() - begin);
        const { drawing, commands } = decodeDrawing(raw);
        expect(commands.map(({ at }) => raw[at + 1])).toEqual(count ? [0x100, 0x280] : []);
        hash.update(drawing);
        expect(chip.GeometrySeedBits() >>> 0).toBe(0x86008000);
        read();
        for (const slot of [2, 1, 0]) {
          send(0x14, slot);
          read();
        }
      }
    }
  }
  // From the original register writes, including the second Y rotation.
  expect(hash.digest("hex")).toBe("04b2ab8e8a2f32107dbbdd927a76f91c2afffacfa5d6d8a67e92b94265b2f405");
});

test.skipIf(!debug)("touch arrows distinguish a held tap from an eight-pixel drag", () => {
  if (!program) throw Error("Missing debug program");
  const c = new Console(program, { bootTime });
  const chip = c.game as typeof c.game & {
    IsTouchDragged_020968d0(arrow: number, distance: number): number;
  };
  const arrow = 0x02300000,
    distance = arrow + 0x240;
  c.view.setInt32(distance, -1, true);
  c.memory.set([255, 31, 247, 31, 0], arrow + 0x220);
  expect(chip.IsTouchDragged_020968d0(arrow, distance)).toBe(0);
  expect(c.view.getInt32(distance, true)).toBe(-1);
  c.memory[arrow + 0x224] = 1;
  expect(chip.IsTouchDragged_020968d0(arrow, distance)).toBe(1);
  expect(c.view.getInt32(distance, true)).toBe(8 * 4096);
  c.memory[arrow + 0x222] = 248;
  expect(chip.IsTouchDragged_020968d0(arrow, distance)).toBe(0);
  expect(c.view.getInt32(distance, true)).toBe(7 * 4096);
});
