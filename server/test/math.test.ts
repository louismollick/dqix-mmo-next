import { expect, test } from "bun:test";
import { Console, loadProgram } from "../src/console.ts";
import { bootTime } from "./replay.ts";

const rom = process.env.DQIX_ROM;
const program = rom && loadProgram(rom, "");
const debug = program && WebAssembly.Module.exports(program.code).some((e) => e.name === "FastIntDivide");

test.skipIf(!debug)("fixed-point results survive a restore without DS registers", () => {
  if (!program) throw Error("Missing debug program");
  const c = new Console(program, { bootTime });
  const math = c.game as typeof c.game & {
    FastIntDivide(n: number, d: number): number;
    FastIntModulus(n: number, d: number): number;
    fix32_QueueComputeQuotient(n: number, d: number): void;
    GetHardwareDividerResult(): bigint;
    fix32_GetDivisionResult(): number;
    fix32_Sqrt(x: number): number;
    fix32_GetSqrtResult(): number;
    Vector3fix_Normalize(v: number, out: number): void;
    Vector3fix_Length(v: number): number;
  };
  const registers = c.memory.subarray(0x04000280, 0x040002c0);
  registers.fill(0xa5);
  expect(math.FastIntDivide(-7, 0)).toBe(1);
  expect(math.GetHardwareDividerResult()).toBe(-0xffffffffn);
  expect(math.FastIntModulus(7, 0)).toBe(7);
  expect(math.GetHardwareDividerResult()).toBe(0xffffffffn);
  expect(math.FastIntDivide(-0x80000000, -1)).toBe(-0x80000000);
  expect(math.GetHardwareDividerResult()).toBe(0x80000000n);
  math.fix32_QueueComputeQuotient(-0x80000000, -1);
  expect(math.GetHardwareDividerResult()).toBe(-(1n << 63n));
  math.fix32_QueueComputeQuotient(-1, 0);
  expect(math.GetHardwareDividerResult()).toBe(1n);

  math.fix32_QueueComputeQuotient(-3, 8192);
  expect(math.fix32_Sqrt(8192)).toBe(5793);
  expect(math.fix32_Sqrt(-1)).toBe(0);
  const state = c.state();
  const v = new Int32Array(c.memory.buffer, 0x02300000, 3);
  v.set([3, -4, 0]);
  math.Vector3fix_Normalize(v.byteOffset, v.byteOffset);
  expect([...v]).toEqual([2458, -3277, 0]);
  expect(math.GetHardwareDividerResult()).toBe((1n << 56n) / 25n);
  v.set([0x40000000, 0, 0]);
  expect(math.Vector3fix_Length(v.byteOffset)).toBe(-0x40000000);
  expect(registers.every((b) => b === 0xa5)).toBe(true);

  c.restore(state);
  expect(math.fix32_GetSqrtResult()).toBe(5793);
  expect(math.GetHardwareDividerResult()).toBe(-0x180000n);
  expect(math.fix32_GetDivisionResult()).toBe(-1);
});
