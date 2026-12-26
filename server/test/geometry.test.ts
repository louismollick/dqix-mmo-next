import { expect, test } from "bun:test";
import { Console, loadProgram } from "../src/console.ts";
import { bootTime } from "./replay.ts";

const { DQIX_ROM = "" } = process.env;

const program = DQIX_ROM ? loadProgram(DQIX_ROM, "") : null;
const debug = program && WebAssembly.Module.exports(program.code).some((e) => e.name === "WriteGeometry");

test.skipIf(!debug)("the game reads geometry and seed bits without DS status or matrix registers", () => {
  if (!program) throw Error("Missing debug program");
  const c = new Console(program, { bootTime });
  const chip = c.game as typeof c.game & {
    DrawGlyphQuad_020417b0(slot: number, colour: number, bounds: number, alpha: number): void;
    StartGeometry(): void;
    GeometrySeedBits(): number;
    func_020c56b0(out: number): number;
    ResetMatrixStacks_020c5414(): void;
    WriteGeometry(port: number, value: number, offset: number): void;
    func_020c54fc(out: number): number;
    func_020c552c(out: number): number;
  };
  function send(command: number, ...args: number[]) {
    for (const word of args.length ? args : [0]) chip.WriteGeometry(0x04000400 + command * 4, word, 0);
  }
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
