import { expect, test } from "bun:test";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { Console, loadProgram, type Program } from "../src/console.ts";
import { readDump } from "./harvest.ts";
import { bootTime } from "./replay.ts";

const { DQIX_ROM = "", DQIX_CARTRIDGE = "" } = process.env;
const ram = 0x02000000;
const state = 0x020f33d8;

// Trusted DeSmuME main RAM immediately before the ARM call and at its return.
// Names encode movie frame, routine and arguments in ABI order (hex).
// Run only the named synchronous routine. A frame needs stacks and devices
// that aren't in these dumps.
function replay(program: Program, name: string) {
  const [frame, routine, ...args] = name.split("-");
  const values = args.map((arg) => Number.parseInt(arg, 16));
  const before = readDump(join(DQIX_CARTRIDGE, `${name}.before.gz`));
  const after = readDump(join(DQIX_CARTRIDGE, `${name}.after.gz`));
  const c = new Console(program, { bootTime });
  // The loader singleton lives in a C++ static outside DS RAM. Bind it
  // before restoring the captured queue and its loaded experience table.
  const loader = c.game as typeof c.game & { _ZN16BackgroundLoader17InitializeOrResetEv(at: number): void };
  loader._ZN16BackgroundLoader17InitializeOrResetEv(before.readUInt32LE(0x104308));
  c.memory.set(before, ram);
  c.memory[0x01ffd364] = 0;
  c.view.setUint32(c.game.gHost.value + 812, 17, true);
  const word = (at: number) => c.view.getUint32(at, true);
  // Keep pointers the game has already changed. Only rebind original
  // function references from the overlays live at this call.
  for (const id of ["main", "ov000", "ov017", routine === "turn" ? "ov024" : "ov023"]) {
    const module = program.modules.find((m) => m.name === id);
    if (!module) throw Error(id);
    const rom = new DataView(module.bytes.buffer, module.bytes.byteOffset, module.bytes.byteLength);
    for (const [at, index] of program.build.fixups[id] ?? []) {
      if (word(at) === rom.getUint32(at - module.base, true))
        c.view.setUint32(at, index < 0 ? 0 : word(c.game.ds_functions.value + 4 * index), true);
    }
  }
  function compare(label: string, at: number, size: number) {
    const offset = at - ram;
    if (offset < 0 || offset + size > after.length) throw Error(`Invalid ${label}`);
    const diff = after.subarray(offset, offset + size).findIndex((byte, i) => c.memory[at + i] !== byte);
    if (diff >= 0)
      throw Error(
        `${frame} ${routine} ${label} +0x${diff.toString(16)} expected ${after[offset + diff]}, got ${c.memory[at + diff]}`,
      );
  }
  const game = c.game as typeof c.game & {
    ProcessCombatTurn(battle: number, allocator: number): void;
    UpdateBattleEndRewardsPhase_ov023_021edf54(scene: number): number;
    ReadLevelEntries_02082490(...args: number[]): number;
  };
  const [at, allocator] = values;
  if (!at) throw Error(name);
  switch (routine) {
    case "turn":
      if (!allocator) throw Error(name);
      game.ProcessCombatTurn(at, allocator);
      // Compare the ordered action graph in place, including every link.
      compare("RNG", at, 8);
      compare("actors", at + 0x20, 0xea0);
      compare("targets", at + 0xec0, 0x1320);
      compare("effects", at + 0x21e0, 0x5fd0);
      compare("encounter", at + 0x81b0, 0x6c);
      compare("actions", at + 0x821c, 0xb40);
      compare("defeats and outcome", at + 0x8d5c, 0x158);
      for (let i = 0; i < 0xe9; i++) {
        const actor = word(state + 8 + i * 4);
        if (actor && word(actor) & 0x80) compare(`combatant ${i} stats`, word(actor + 0x138), 0x5c);
      }
      break;
    case "reward":
      expect(game.UpdateBattleEndRewardsPhase_ov023_021edf54(at)).toBe(2);
      compare("experience and gold", at + 0x5758, 0x14);
      compare("totals and drops", at + 0x58c0, 0x42);
      compare("treasure map", at + 0x6e24, 6);
      break;
    case "level":
      expect(values.length).toBe(5);
      game.ReadLevelEntries_02082490(...values);
      compare("level and stat gains", at, 0x54);
      break;
    default:
      throw Error(name);
  }
  compare("party", state + 0x474, 4 * 0x964);
}

test.skipIf(!DQIX_ROM || !DQIX_CARTRIDGE)(
  "cartridge battle turns, rewards and levels",
  () => {
    const program = loadProgram(DQIX_ROM, "");
    const names = readdirSync(DQIX_CARTRIDGE)
      .filter((n) => n.endsWith(".before.gz"))
      .sort();
    for (const routine of ["turn", "reward", "level"])
      expect(names.some((n) => n.includes(`-${routine}-`))).toBe(true);
    for (const name of names) replay(program, name.slice(0, -10));
  },
  120000,
);
