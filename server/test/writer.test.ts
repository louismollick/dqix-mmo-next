import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Console, loadProgram } from "../src/console.ts";

const { DQIX_ROM, DQIX_PARTY_SAVES } = process.env;

test.skipIf(!DQIX_ROM || !DQIX_PARTY_SAVES)(
  "alternating Heroes export the same Quick Saves as fresh instances, including after a refused write",
  () => {
    if (!DQIX_ROM || !DQIX_PARTY_SAVES) throw Error("Missing fixtures");
    const program = loadProgram(DQIX_ROM);
    function open(file: string) {
      const save = readFileSync(join(DQIX_PARTY_SAVES ?? "", file));
      const c = new Console(program, { save, bootTime: 1760000000 });
      for (let i = 0; i < 2000 && !c.game.party_ready(0); i++) c.frame({ buttons: i % 60 < 4 ? 1 : 0 });
      for (let i = 0; i < 60; i++) c.frame({ buttons: 0 });
      const fresh = new Console(program, { bootTime: 0 });
      fresh.memory.set(c.memory.subarray(0x01f00000, 0x02c00000), 0x01f00000);
      // Detect a new write outside the reset ranges, including any use of
      // suspended thread stacks, movie buffers or graphics memory.
      const untouched = () => [
        Bun.hash(fresh.memory.subarray(0x100000, 0x01f00000)),
        Bun.hash(fresh.memory.subarray(0x02c00000, 0x04000000)),
        Bun.hash(fresh.memory.subarray(0x04004000)),
      ];
      const original = untouched();
      expect(fresh.game.write_portable()).toBe(1);
      expect(fresh.game.__stack_pointer.value).toBe(0x100000);
      expect(untouched()).toEqual(original);
      const before = c.state();
      const result = c.portable(save);
      if (!result) throw Error("Expected an export");
      expect(Buffer.compare(fresh.save, result)).toBe(0);
      expect(Buffer.compare(before, c.state())).toBe(0);
      return { c, save, result, fresh };
    }
    const a = open("f0.sav");
    const b = open("t0.sav");
    expect(Buffer.compare(a.result, b.result)).not.toBe(0);
    // The writer refuses to interrupt an in-game save already in progress.
    a.fresh.view.setUint32(0x02108e00, 1, true);
    expect(program.writeQuickSave(a.fresh.memory)).toBeUndefined();
    expect(() => program.writeQuickSave(b.save)).toThrow("Incomplete Quick Save memory");
    for (const { c, save, result } of [a, b, a]) {
      const next = c.portable(save);
      if (!next) throw Error("Expected another export");
      expect(Buffer.compare(next, result)).toBe(0);
    }
  },
  15000,
);
