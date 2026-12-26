import { expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { decodeDrawing } from "@dqix/wire/stream";
import { Console, loadProgram } from "../src/console.ts";
import { bootTime } from "./replay.ts";

const { DQIX_ROM = "" } = process.env;

const program = DQIX_ROM ? loadProgram(DQIX_ROM, "") : null;
const debug = program && WebAssembly.Module.exports(program.code).some((e) => e.name === "StartGeometry");

// Feed the same packed lists as a short mesh, outside the test model's memory.
function drawList(c: Console) {
  const chip = c.game as typeof c.game & { SubmitDrawList(at: number, bytes: number): void };
  const words = new Uint32Array(c.memory.buffer, 0x02310000, 33);
  return (commands: number, ...args: number[]) => {
    words.set([commands, ...args]);
    chip.SubmitDrawList(words.byteOffset, (args.length + 1) * 4);
  };
}

test.skipIf(!debug)("the game reads geometry and seed bits without DS status or matrix registers", () => {
  if (!program) throw Error("Missing debug program");
  const c = new Console(program, { bootTime });
  const send = drawList(c);
  const chip = c.game as typeof c.game & {
    DrawGlyphQuad_020417b0(slot: number, colour: number, bounds: number, alpha: number): void;
    _Z32Nitro3D_GetCurrentPosDirMatricesP9Matrix4x3P9Matrix3x3(position: number, direction: number): void;
    ResolveBone(slot: number, bind: number, result: number): void;
    DrawWindowFrame_0202f404(frame: number, border: number, pass: number): void;
    StartGeometry(): void;
    GeometrySeedBits(): number;
    func_020c56b0(out: number): number;
    ResetMatrixStacks_020c5414(): void;
    func_020c54fc(out: number): number;
    func_020c552c(out: number): number;
  };
  const status = 0x04000600;
  const registers = c.memory.subarray(status, status + 0xa4);
  registers.fill(0xab);
  const out = 0x02300000;
  const clip = new Int32Array(c.memory.buffer, out, 16);
  const direction = new Int32Array(c.memory.buffer, out + 64, 9);
  function read() {
    expect(chip.func_020c54fc(out)).toBe(0);
    expect(chip.func_020c552c(out + 64)).toBe(0);
    expect(registers.every((b) => b === 0xab)).toBe(true);
  }
  chip.StartGeometry();
  expect(chip.GeometrySeedBits() >>> 0).toBe(0x86008000);
  const one = 4096;
  send(0x10, 0);
  send(0x15);
  send(0x10, 2);
  send(0x15);
  // A message must leave both the live matrix and the three addressable
  // stack entries intact, even when the next command explicitly restores one.
  const slot = out + 128;
  c.view.setInt32(slot + 12, 14, true);
  c.view.setInt32(slot + 16, -3, true);
  c.view.setInt16(slot + 20, -9, true);
  chip.DrawGlyphQuad_020417b0(slot, 0x7fff, 0, 31);
  expect(chip.GeometrySeedBits() >>> 0).toBe(0x86008000);
  read();
  expect([...clip.slice(12)]).toEqual([0, 0, 0, one]);
  send(0x14, 2);
  read();
  expect([...clip.slice(12)]).toEqual([14 * one, 13 * one, 1015 * one, one]);
  expect(clip[5]).toBe(-one);
  expect(direction[4]).toBe(one);
  send(0x14, 1);
  read();
  expect([...clip.slice(12)]).toEqual([14 * one, -3 * one, 1015 * one, one]);
  send(0x14, 0);
  read();
  expect([...clip.slice(12)]).toEqual([0, 0, 0, one]);
  // Compare direct bone reads with the former restore/multiply/readback
  // sequence. A bind transform must not replace the live matrices.
  const bind = out + 256,
    resolved = out + 384;
  const pos = [0, one, 0, -one, 5, 0, 0, 0, one, -100, 200, 300];
  const normal = [one, 7, -3, 5, one, 2, -1, 0, -one];
  new Int32Array(c.memory.buffer, bind, 21).set([...pos, ...normal]);
  send(0x17, one, 17, -31, -42, -one, 2, 3, 9, one, 700, -107, 3);
  send(0x1b, one - 20, -one, one + 13);
  send(0x13, 7);
  send(0x15);
  chip.ResolveBone(7, bind, resolved);
  read();
  expect([...clip]).toEqual([one, 0, 0, 0, 0, one, 0, 0, 0, 0, one, 0, 0, 0, 0, one]);
  expect([...direction]).toEqual([one, 0, 0, 0, one, 0, 0, 0, one]);
  send(0x14, 7);
  send(0x10, 1);
  send(0x19, ...pos);
  read();
  expect(new Int32Array(c.memory.buffer, resolved, 16)).toEqual(clip);
  send(0x10, 2);
  send(0x1a, ...normal);
  read();
  expect(new Int32Array(c.memory.buffer, resolved + 64, 9)).toEqual(direction);
  send(0x15);
  // Only the left edge is loaded. It stretches by (38 - 8) / 6 = 5,
  // then flips its 8-pixel tile inside the saved placement.
  const frame = out + 256,
    rect = frame + 0x448,
    tile = frame + 7 * 0x88,
    texture = rect + 32;
  c.memory.fill(0, frame, texture + 16);
  c.view.setUint32(frame + 0x440, rect, true);
  new Int16Array(c.memory.buffer, rect, 4).set([2, 20, 128, 38]);
  new Int32Array(c.memory.buffer, rect + 8, 4).set([2, 0, one, one]);
  c.view.setUint32(tile + 8, texture, true);
  new Int32Array(c.memory.buffer, tile + 0x34, 3).fill(one);
  c.view.setInt16(tile + 0x82, 31, true);
  c.memory[tile + 0x84] = 3;
  new Uint8Array(c.memory.buffer, texture, 3).set([8, 8, 1]);
  c.view.setUint32(texture + 4, texture + 8, true);
  chip.DrawWindowFrame_0202f404(frame, 1, 0);
  expect(chip.GeometrySeedBits() >>> 0).toBe(0x86008000);
  for (const [index, y, scale] of [
    [2, 58, -5],
    [1, 18, 5],
    [0, 0, 1],
  ] as const) {
    send(0x14, index);
    read();
    expect([...clip.slice(12)]).toEqual([index ? one : 0, y * one, index ? 0x400000 : 0, one]);
    expect(clip[5]).toBe(scale * one);
    expect(direction[4]).toBe(one);
  }
  function visible(x: number) {
    send(0x70, x & 0xffff, one << 16, one | (one << 16));
    expect(chip.func_020c56b0(out)).toBe(0);
    const result = c.view.getUint32(out, true);
    expect(chip.GeometrySeedBits() & 2).toBe(result);
    return result === 2;
  }
  expect(visible(0)).toBe(true);
  expect(visible(-3 * one)).toBe(true);
  expect(visible(-3 * one - 1)).toBe(false);
  expect(visible(2 * one + 1)).toBe(false);
  send(0x10, 0);
  send(0x1b, 2 * one, one, -one);
  send(0x10, 2);
  send(0x11);
  send(0x17, 0, one, 0, -one, 0, 0, 0, 0, one, 0, 0, 0);
  send(0x1b, one + 1, one - 1, one);
  send(0x1c, -1, 1, one);
  // Texture operations including push/pop must not touch the model's stack.
  send(0x10, 3);
  send(0x15);
  send(0x1b, 0, 0, 0);
  send(0x12, 1);
  send(0x10, 2);
  read();
  expect([...clip]).toEqual([0, 4097, 0, 0, -8190, 0, 0, 0, 0, 0, -4096, 0, -2, -2, -4096, 4096]);
  expect([...direction]).toEqual([0, one, 0, -one, 0, 0, 0, 0, one]);
  send(0x12, 1);
  read();
  expect([...clip]).toEqual([8192, 0, 0, 0, 0, 4096, 0, 0, 0, 0, -4096, 0, 0, 0, 0, 4096]);
  expect([...direction]).toEqual([one, 0, 0, 0, one, 0, 0, 0, one]);
  send(0x11);
  send(0x10, 0);
  send(0x11);
  expect(chip.GeometrySeedBits() >>> 0).toBe(0x8600a100);
  chip.ResetMatrixStacks_020c5414();
  expect(chip.GeometrySeedBits() >>> 0).toBe(0x86008000);
  read();
  // The model reads its position without the camera projection. Scaling
  // changes position but leaves the direction from the preceding rotation.
  send(0x10, 0);
  send(0x15);
  send(0x1b, one * 2, one, one);
  send(0x10, 2);
  send(0x17, ...pos);
  send(0x1b, one, 3 * one, one);
  chip._Z32Nitro3D_GetCurrentPosDirMatricesP9Matrix4x3P9Matrix3x3(resolved, resolved + 48);
  expect([...new Int32Array(c.memory.buffer, resolved, 12)]).toEqual([
    ...pos.slice(0, 3),
    -3 * one,
    15,
    0,
    ...pos.slice(6),
  ]);
  expect([...new Int32Array(c.memory.buffer, resolved + 48, 9)]).toEqual(pos.slice(0, 9));
  read();
  expect(clip[4]).toBe(-6 * one);
  // Zero padding between operations, including an operation with no arguments.
  send(0x1c001510, 2, 1, 2, 3);
  read();
  expect([...clip.slice(12)]).toEqual([2, 2, 3, one]);
  expect(() => send(0x1c, 1, 2)).toThrow("the game halted (6)");
  expect(() => send(0x2c, 1)).toThrow("the game halted (6)");
});

test.skipIf(!debug)("non-map geometry preserves immediate matrix reads and the DMA threshold", () => {
  if (!program) throw Error("Missing debug program");
  const c = new Console(program, { bootTime });
  const chip = c.game as typeof c.game & {
    StartGeometry(): void;
    _Z26Nitro3Di_SendRawDataToFifoPKjj(at: number, bytes: number): void;
    func_020c54fc(out: number): number;
    gDrawing: WebAssembly.Global<"i32">;
  };
  chip.StartGeometry();
  const address = 0x02300000;
  const list = new Uint32Array(c.memory.buffer, address, 64);
  list.fill(0);
  list.set([0x1c, 1, 2, 3]);
  const drawing = c.view.getUint32(chip.gDrawing.value, true);
  const length = () => c.view.getUint32(drawing, true);
  const begin = length();
  chip._Z26Nitro3Di_SendRawDataToFifoPKjj(address, 16);
  const clip = address + 256;
  expect(chip.func_020c54fc(clip)).toBe(0);
  expect([...new Int32Array(c.memory.buffer, clip + 48, 4)]).toEqual([1, 2, 3, 4096]);
  list.fill(0);
  chip._Z26Nitro3Di_SendRawDataToFifoPKjj(address, 256);
  const words = new Uint32Array(c.memory.buffer, drawing + 4 + 4 * begin, length() - begin);
  expect([...words]).toEqual([0x31c, 1, 2, 3, 0x2f0, address, 256]);
});

test.skipIf(!debug)("Hero transforms preserve geometry, repeated draws and the next buffer", () => {
  if (!program) throw Error("Missing debug program");
  const c = new Console(program, { bootTime });
  const send = drawList(c);
  const chip = c.game as typeof c.game & {
    BeginHero(body: number, cloth: number): void;
    EndHero(drawn: number): void;
    SubmitModelConfig(config: number): void;
    SubmitJoint(model: number, joint: number, mode: number): void;
    SubmitSkin(model: number, normal: number, position: number, slot: number): void;
    func_020c54fc(out: number): number;
    func_020c552c(out: number): number;
  };
  const at = 0x02300000;
  const config = new Int32Array(c.memory.buffer, at, 63);
  const model = at + 256,
    body = at + 512,
    joint = at + 768;
  const one = 4096,
    identity = [one, 0, 0, 0, one, 0, 0, 0, one];
  config.fill(0);
  config.set([one, 0, 0, 0, 0, one, 0, 0, 0, 0, one, 0, 0, 0, 0, one], 2);
  config.set([...identity, 2, 3, 4], 19);
  config.set([...identity, 5, 6, 7], 47);
  config.set([2 * one, one, one], 59);
  c.memory.fill(0, body, body + 128);
  c.view.setUint32(body + 4, model, true);
  c.view.setUint32(body + 16, body + 32, true);
  c.view.setUint32(joint, 0x19, true);
  new Int32Array(c.memory.buffer, joint + 40, 12).set([...identity, 9, 10, 11]);
  const read = () => {
    chip.func_020c54fc(at + 1024);
    chip.func_020c552c(at + 1088);
    return new Int32Array(c.memory.buffer, at + 1024, 25);
  };
  const swap = () => send(0x50, 0);
  chip.SubmitModelConfig(at);
  expect([...read().slice(12)]).toEqual([7, 9, 11, one, ...identity]);
  chip.BeginHero(body, 0);
  chip.SubmitModelConfig(at);
  chip.SubmitJoint(model, joint, 0);
  expect([...read().slice(12)]).toEqual([25, 19, 22, one, ...identity]);
  chip.SubmitSkin(model, at + 19 * 4, at + 47 * 4, 7);
  expect([...read().slice(12)]).toEqual([5, 6, 7, one, ...identity]);
  chip.EndHero(1);
  chip.BeginHero(body, 0);
  chip.SubmitModelConfig(at);
  chip.EndHero(1);
  // A new placement can share the setup, a changed light cannot.
  config[56] = 13;
  chip.SubmitModelConfig(at);
  expect([...read().slice(12)]).toEqual([15, 9, 11, one, ...identity]);
  config[42] = 55;
  chip.SubmitModelConfig(at);
  swap();
  const drawn = () => c.view.getUint32(chip.gDrawn.value, true);
  const header = (i: number) => c.view.getUint32(drawn() + 4 + 4 * i, true);
  expect(header(242)).toBe(0xfe);
  expect(header(262)).toBe(0x10f4);
  // The skin now owns its surrounding projection and bone store commands.
  // Two setups, a joint and the complete 43-word blend precede the second Hero.
  expect([...new Uint32Array(c.memory.buffer, chip.DrawnHero(), 2)]).toEqual([180, 242]);
  send(0x14, 7); // Restore the blended bone after another model.
  expect([...read().slice(12)]).toEqual([5, 6, 7, one, ...identity]);
  chip.SubmitModelConfig(at);
  swap();
  expect(header(2)).toBe(0x10f4);
  expect([...new Uint32Array(c.memory.buffer, chip.DrawnHero(), 2)]).toEqual([0, 0]);
});

test.skipIf(!debug)("joint scale modes preserve submitted words and live clip and direction matrices", () => {
  if (!program) throw Error("Missing debug program");
  const c = new Console(program, { bootTime });
  const send = drawList(c);
  const chip = c.game as typeof c.game & {
    gDrawing: WebAssembly.Global;
    StartGeometry(): void;
    SubmitJoint(model: number, joint: number, mode: number): void;
    func_020c54fc(out: number): number;
    func_020c552c(out: number): number;
  };
  chip.StartGeometry();
  const joint = 0x02300000;
  const data = new Int32Array(c.memory.buffer, joint, 22);
  // Synthetic joint, including negative scale and non-integral translations.
  data.set([
    0, 4711, 3096, -4096, 2367, 8193, -4095, 4741, 1361, 2550, 3000, 1096, 12, 4096, 700, 17, 99, -4, 4096,
    -10004, 22005, 7161,
  ]);
  const addr = c.view.getUint32(chip.gDrawing.value, true);
  const end = () => addr + 4 + 4 * c.view.getUint32(addr, true);
  const hash = createHash("sha256");
  for (let mode = 0; mode < 3; mode++)
    for (let flags = 0; flags < 64; flags++) {
      send(0x10, 2);
      send(0x15);
      data[0] = flags;
      const before = end();
      chip.SubmitJoint(joint + 256, joint, mode);
      chip.func_020c54fc(joint + 128);
      chip.func_020c552c(joint + 192);
      hash.update(c.memory.subarray(before, end()));
      hash.update(c.memory.subarray(joint + 128, joint + 228));
    }
  // Recorded using the three separate FIFO routines before retiring their dispatch table.
  expect(hash.digest("hex")).toBe("e1812b1c8c24ed14f665cac88f92c5439e6ffe06efc86e84ef7730ac4bf4f033");
});

test.skipIf(!debug)("billboards preserve the saved projection and the next bone read", () => {
  if (!program) throw Error("Missing debug program");
  const c = new Console(program, { bootTime });
  const send = drawList(c);
  const chip = c.game as typeof c.game & {
    StartGeometry(): void;
    gDrawing: WebAssembly.Global;
    func_020e2fdc(handler: number): void;
    func_020c54fc(clip: number): number;
    func_020c552c(normal: number): number;
  };
  const handler = 0x02300000,
    context = handler + 256,
    model = context + 256,
    result = model + 256;
  c.memory.fill(0, handler, result + 100);
  c.view.setUint32(handler + 4, context, true);
  c.view.setUint32(context + 4, model, true);
  chip.StartGeometry();
  const one = 4096;
  send(0x10, 0);
  send(0x1b, 2 * one, one, one);
  send(0x10, 2);
  send(0x17, 0, -one, 0, 2 * one, 0, 0, 0, 0, 3 * one, 7, -4, 42);
  const draw = c.view.getUint32(chip.gDrawing.value, true);
  const start = c.view.getUint32(draw, true);
  chip.func_020e2fdc(handler);
  const words = new Uint32Array(c.memory.buffer, draw + 4 + 4 * start, c.view.getUint32(draw, true) - start);
  expect(words.length).toBe(8);
  const matrix = [one, 0, 0, 0, 2 * one, 0, 0, 0, 3 * one, 7, -4, 42];
  expect(decodeDrawing(words).drawing).toEqual(
    Uint32Array.of(0x110, 0, 0x11, 0x15, 0x112, 1, 0x110, 2, 0xc17, ...matrix, 0x31b, one, one, one),
  );
  expect(c.view.getUint32(handler + 8, true)).toBe(0x40);
  send(0x10, 0);
  send(0x15);
  send(0x14, 1);
  chip.func_020c54fc(result);
  chip.func_020c552c(result + 64);
  // biome-ignore format: matrix rows
  expect([...new Int32Array(c.memory.buffer, result, 16)]).toEqual([
    2 * one, 0, 0, 0,
    0, 2 * one, 0, 0,
    0, 0, 3 * one, 0,
    14, -4, 42, one,
  ]);
  expect([...new Int32Array(c.memory.buffer, result + 64, 9)]).toEqual(matrix.slice(0, 9));
  c.view.setUint32(handler + 8, 0x100, true);
  const end = c.view.getUint32(draw, true);
  chip.func_020e2fdc(handler);
  expect(c.view.getUint32(draw, true)).toBe(end);
  expect(c.view.getUint32(handler + 8, true)).toBe(0x140);
});

test.skipIf(!debug)("sky fades follow the horizon across the midpoint and past the screen", () => {
  if (!program) throw Error("Missing debug program");
  const c = new Console(program, { bootTime });
  const chip = c.game as typeof c.game & {
    StartGeometry(): void;
    gDrawing: WebAssembly.Global;
    DrawSkyGradient(outer: number, inner: number, scale: number, center: number): void;
  };
  chip.StartGeometry();
  const draw = c.view.getUint32(chip.gDrawing.value, true);
  function colours(center: number, scale = 4096) {
    const start = c.view.getUint32(draw, true);
    chip.DrawSkyGradient(0x7fff, 31, scale, center);
    const count = c.view.getUint32(draw, true) - start;
    expect(count).toBe(4);
    const raw = new Uint32Array(c.memory.buffer, draw + 4 + 4 * start, count);
    const { drawing } = decodeDrawing(raw);
    expect(drawing.length).toBe(44);
    expect(drawing[22]).toBe(((center << 16) | 4096) >>> 0);
    expect(drawing[28]).toBe((center << 16) >>> 0);
    return [drawing[12], drawing[20], drawing[34]];
  }
  expect(colours(1800)).toEqual([32767, 31, 28543]);
  expect(colours(4096 - 1800)).toEqual([28543, 31, 32767]);
  expect(colours(2048, 2048)).toEqual([15855, 15, 15855]);
  expect(colours(-512)).toEqual([32767, 31, ((249 << 10) | (249 << 5) | 31) & 65535]);
});

test.skipIf(!debug)(
  "the advance arrow precedes the message texture and leaves its saved transforms readable",
  () => {
    if (!program) throw Error("Missing debug program");
    const c = new Console(program, { bootTime });
    const chip = c.game as typeof c.game & {
      StartGeometry(): void;
      gDrawing: WebAssembly.Global;
      DrawMessageWindowContents_02066cf0(window: number, pass: number): void;
      runMatrixCommand(command: number, words: number): void;
      func_020c54fc(out: number): number;
    };
    chip.StartGeometry();
    const draw = c.view.getUint32(chip.gDrawing.value, true);
    const start = c.view.getUint32(draw, true);
    const window = 0x02300000,
      arena = window + 0x2000;
    c.memory.fill(0, window, arena + 0x54);
    // Open, with one code already scrolled off the top.
    for (const offset of [0x998, 0x54, 0x58, 0x6c, 0x74, 0x78]) c.view.setUint32(window + offset, 1, true);
    c.memory[window + 0x19af] = 1;
    c.memory[window + 0x19ce] = 1;
    new Int16Array(c.memory.buffer, window + 0x914, 4).set([-40, 20, 61, -211]);
    c.view.setUint32(window + 0x1e28, arena, true);
    c.view.setUint32(arena + 0x50, 0xdead9234, true);
    c.view.setUint32(0x021077fc, 0x345f, true);
    chip.DrawMessageWindowContents_02066cf0(window, 0);
    expect(c.view.getUint32(window + 0x40, true)).toBe(1);
    const raw = new Uint32Array(c.memory.buffer, draw + 4 + 4 * start, c.view.getUint32(draw, true) - start);
    expect(raw.slice(-3)).toEqual(Uint32Array.of(0x2fb, 0x9234, 0x345f));
    // All 96 words from the original pair of draws, including the flip and vertex order.
    expect(createHash("sha256").update(decodeDrawing(raw).drawing).digest("hex")).toBe(
      "b7baa86daee2901946a815678c816ae62aeb95e21e7df244176e1f2afed643a0",
    );
    for (const [slot, y] of [
      [0, 0],
      [1, 116],
      [2, 244],
    ] as const) {
      c.view.setUint32(arena, slot, true);
      chip.runMatrixCommand(0x14, arena);
      chip.func_020c54fc(arena);
      const clip = new Int32Array(c.memory.buffer, arena, 16);
      expect(clip[5]).toBe(slot === 2 ? -4096 : 4096);
      expect([...clip.slice(12)]).toEqual([0, y << 12, slot ? 0x400000 : 0, 4096]);
    }
  },
);
