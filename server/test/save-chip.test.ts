import { expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const path = join(process.env.DQIX_BUILD ?? join(import.meta.dir, "../../game/build"), "game.wasm");
const code = existsSync(path) && new WebAssembly.Module(readFileSync(path));
const debug = code && WebAssembly.Module.exports(code).some(({ name }) => name === "func_020d05ec");

// Exercise the synchronous SDK path without a ROM or a running scheduler.
function chip() {
  if (!code) throw Error("Missing debug build");
  const env = Object.fromEntries(
    WebAssembly.Module.imports(code).map(({ name }) => [
      name,
      () => {
        if (name !== "host_copy") throw Error(`Unexpected import ${name}`);
      },
    ]),
  );
  const game = new WebAssembly.Instance(code, { env }).exports as {
    memory: WebAssembly.Memory;
    gSaveMemory: WebAssembly.Global<"i32">;
    gHost: WebAssembly.Global<"i32">;
    func_020d05ec(...args: number[]): number;
    AwaitCardReadManagerIdle_020d0834(): number;
  };
  const ram = game.memory.buffer;
  const manager = new Uint32Array(ram, 0x021118e0, 0x120 / 4);
  const shared = new Uint32Array(ram, 0x02111880, 24);
  manager[0] = shared.byteOffset;
  const save = new Uint8Array(ram, game.gSaveMemory.value, 0x10000);
  const buffer = new Uint8Array(ram, 0x02300000, save.length);
  const host = new DataView(ram, game.gHost.value);
  const writes = () => host.getUint32(796, true);
  function transfer(command: number, offset: number, length: number) {
    const read = command === 6;
    const from = read ? offset : buffer.byteOffset;
    const to = read ? buffer.byteOffset : offset;
    const result = game.func_020d05ec(from, to, length, 0, 0, 0, command, 1, read ? 0 : 2);
    expect(game.AwaitCardReadManagerIdle_020d0834()).toBe(result);
    expect(host.getUint32(16, true)).toBe(0); // interrupts restored
    return result;
  }
  return { save, buffer, transfer, writes, manager, shared };
}

test.skipIf(!debug)("invalid chip ranges fail before the first page or verification", () => {
  const { save, buffer, transfer, writes, manager, shared } = chip();
  save.fill(0x55);
  buffer.fill(0xaa);
  const before = save.slice();
  const original = buffer.slice();
  for (const command of [6, 7, 8]) {
    for (const [offset, length] of [
      [save.length + 1, 0],
      [save.length, 1],
      [save.length - 256, 257],
      [0xffffffff, 2],
      [1, 0xffffffff],
    ] as const) {
      shared[0] = 0;
      expect(transfer(command, offset, length)).toBe(0);
      expect(shared[0]).not.toBe(0);
      expect(manager[0x24 / 4]).toBe(length);
      expect(writes()).toBe(0);
      expect(Buffer.compare(save, before)).toBe(0);
      expect(Buffer.compare(buffer, original)).toBe(0);
    }
  }
});

test.skipIf(!debug)("chip transfers include the last byte and count each 256-byte write", () => {
  const { save, buffer, transfer, writes } = chip();
  for (const [length, count] of [
    [0, 1],
    [1, 1],
    [256, 1],
    [257, 2],
    [save.length, 256],
  ] as const) {
    const offset = save.length - length;
    const before = writes();
    save.fill(0);
    buffer.fill(0x5a);
    expect(transfer(7, offset, length)).toBe(1);
    expect(save.subarray(0, offset).every((b) => b === 0)).toBe(true);
    buffer.fill(0);
    expect(transfer(6, offset, length)).toBe(1);
    expect(buffer.subarray(0, length).every((b) => b === 0x5a)).toBe(true);
    expect(buffer.subarray(length).every((b) => b === 0)).toBe(true);
    expect(writes()).toBe(before + count);
  }
});

test.skipIf(!debug)("a cancelled chip write finishes with cancellation and allows the next write", () => {
  const { save, buffer, transfer, writes, manager, shared } = chip();
  manager[0x114 / 4] = 0x40;
  buffer[0] = 42;
  expect(transfer(8, 0, 1)).toBe(0);
  expect(shared[0]).toBe(7);
  expect(save[0]).toBe(0);
  expect(writes()).toBe(0);
  expect(transfer(8, 0, 1)).toBe(1);
  expect(save[0]).toBe(42);
  expect(writes()).toBe(1);
});
