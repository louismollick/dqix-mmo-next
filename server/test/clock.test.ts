import { expect, test } from "bun:test";
import { Console, loadProgram } from "../src/console.ts";

const rom = process.env.DQIX_ROM;
const program = rom && loadProgram(rom, "");
const debug =
  program && WebAssembly.Module.exports(program.code).some((e) => e.name === "GetCurrentDate_020cf0fc");

function clock(c: Console) {
  const game = c.game as typeof c.game & {
    _Z20AddContextSwitchLockv(): number;
    _Z10SetTimeoutP5AlarmyPFvPP16ProcessorContextES3_(
      alarm: number,
      ticks: bigint,
      callback: number,
      arg: number,
    ): void;
    GetCurrentDate_020cf0fc(date: number): number;
    GetCurrentTime_020cf1a8(time: number): number;
    GatherRandomSeed_020c9b10(seed: number): void;
    GetNextClockSeededSequenceNumber_020d4dd4(): number;
    gClockSeededSequenceNumber_020f2304: WebAssembly.Global<"i32">;
  };
  // These debug calls run between frames. Allow interrupts, but keep them
  // from resuming the main context on the test's stack.
  game._Z20AddContextSwitchLockv();
  return game;
}

// Scratch space below the game's main memory.
const out = 0x01000000;
const second = 33513982n;

test.skipIf(!debug)(
  "each clock read samples before its 100 cycles, including across a restored midnight",
  () => {
    if (!program) throw new Error("Missing debug program");
    const original = new Console(program, { bootTime: Date.UTC(2024, 1, 29, 23, 59, 59) / 1000 });
    original.frame({ buttons: 0 });
    original.view.setBigUint64(original.game.gHost.value, second - 150n, true);
    for (const c of [original, original.copy()]) {
      const game = clock(c);
      const words = new Uint32Array(c.memory.buffer, out, 4);
      expect(game.GetCurrentDate_020cf0fc(out)).toBe(0);
      expect([...words]).toEqual([24, 2, 29, 4]);
      expect(game.GetCurrentTime_020cf1a8(out)).toBe(0);
      expect([...words.slice(0, 3)]).toEqual([23, 59, 59]);
      expect(c.view.getBigUint64(game.gHost.value, true)).toBe(second + 50n);

      // The seed uses the last sample, even though the next day has started.
      game.GatherRandomSeed_020c9b10(out);
      expect([...c.memory.slice(out + 12, out + 20)]).toEqual([0x24, 2, 0x29, 4, 0x63, 0x59, 0x59, 0]);
      expect(game.GetCurrentDate_020cf0fc(out)).toBe(0);
      expect([...words]).toEqual([24, 3, 1, 5]);
      expect(game.GetCurrentTime_020cf1a8(out)).toBe(0);
      expect([...words.slice(0, 3)]).toEqual([0, 0, 0]);
    }
  },
);

test.skipIf(!debug)("the two-digit year wraps for weekdays while the seed retains the host weekday", () => {
  if (!program) throw new Error("Missing debug program");
  const c = new Console(program, { bootTime: Date.UTC(2100, 0, 1, 12, 34, 56) / 1000 });
  c.frame({ buttons: 0 });
  const game = clock(c);
  expect(game.GetCurrentDate_020cf0fc(out)).toBe(0);
  expect([...new Uint32Array(c.memory.buffer, out, 4)]).toEqual([0, 1, 1, 6]);
  game.GatherRandomSeed_020c9b10(out);
  expect([...c.memory.slice(out + 12, out + 20)]).toEqual([0, 1, 1, 5, 0x52, 0x34, 0x56, 0]);
  c.view.setUint32(game.gClockSeededSequenceNumber_020f2304.value, 0x10000, true);
  expect(game.GetNextClockSeededSequenceNumber_020d4dd4()).toBe((34 << 8) + 57);
  expect(game.GetNextClockSeededSequenceNumber_020d4dd4()).toBe((34 << 8) + 58);
});

test.skipIf(!debug)("an alarm due during a clock read fires before it returns", () => {
  if (!program) throw new Error("Missing debug program");
  const c = new Console(program, { bootTime: 0 });
  c.frame({ buttons: 0 });
  const game = clock(c);
  const start = c.view.getBigUint64(game.gHost.value, true);
  game._Z10SetTimeoutP5AlarmyPFvPP16ProcessorContextES3_(out + 64, 1n, 0, 0);
  // Registering the alarm and handling its interrupt each read the 64-cycle timer.
  expect(c.view.getBigUint64(game.gHost.value, true)).toBe(start + 64n);
  expect(game.GetCurrentTime_020cf1a8(out)).toBe(0);
  expect(c.view.getBigUint64(game.gHost.value, true)).toBe(start + 64n + 100n + 64n);
});
