import { expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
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
  const overlays = routine === "save" ? ["ov002"] : ["ov000", routine === "turn" ? "ov024" : "ov023"];
  for (const id of ["main", "ov017", ...overlays]) {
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
    IsConditionMet_0205faf4(flags: number, condition: number, extra: number): number;
    WriteSaveData_020a9eb8(progress: number, scratch: number, options: number, quick: number): number;
    ProcessCombatTurn(battle: number, allocator: number): void;
    CollectObjectIndicesBySelector_ov000_021820bc(
      battle: number,
      action: number,
      selector: number,
      out: number,
    ): number;
    UpdateBattleEndRewardsPhase_ov023_021edf54(scene: number): number;
    ReadLevelEntries_02082490(...args: number[]): number;
  };
  const [at, allocator] = values;
  if (!at) throw Error(name);
  switch (routine) {
    case "save": {
      const [, scratch, options, quick, ticks] = values;
      if (!scratch || options === undefined || !quick || !ticks) throw Error(name);
      c.view.setBigUint64(c.game.gHost.value, (BigInt(ticks) - 1n) << 6n, true);
      const buffer = word(at + 4);
      expect(game.WriteSaveData_020a9eb8(at, scratch, options, quick)).toBe(1);
      compare("Quick Save", buffer, 0x7000);
      break;
    }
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
      if (frame === "0010285") {
        // The captured Hero's style scores tie for first at indices 0 and 2.
        // Style 5 exceeds charm by 28 - 9.
        const condition = 0x027e2000;
        function check(...fields: number[]) {
          new Uint16Array(c.memory.buffer, condition, fields.length).set(fields);
          return game.IsConditionMet_0205faf4(0, condition, 0);
        }
        expect(check(45, 0)).toBe(1);
        expect(check(45, 2)).toBe(1);
        expect(check(45, 5)).toBe(0);
        expect(check(46, 5, 18, 1)).toBe(0);
        expect(check(46, 5, 19, 1)).toBe(1);

        // The first actor is an enemy targeting the party. The battle script
        // uses the returned count to visit the objects written by each selector.
        const out = 0x027e2000;
        const party = [0, 1];
        const enemies = [0xc0, 0xc1, 0xc2];
        for (const [selector, expected] of [
          [0x26, party],
          [0x27, enemies],
          [0, enemies],
          [1, party],
          [2, party],
          [3, enemies],
        ] as const) {
          c.memory.fill(0xff, out, out + 48);
          const count = game.CollectObjectIndicesBySelector_ov000_021820bc(at, at + 0x821c, selector, out);
          expect(count).toBe(expected.length);
          expect(Array.from(new Int32Array(c.memory.buffer, out, count))).toEqual(expected);
        }
      }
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
  "cartridge battle turns, rewards, levels and Quick Save",
  () => {
    const program = loadProgram(DQIX_ROM, "");
    const names = readdirSync(DQIX_CARTRIDGE)
      .filter((n) => n.endsWith(".before.gz"))
      .sort();
    for (const routine of ["turn", "reward", "level", "save"])
      expect(names.some((n) => n.includes(`-${routine}-`))).toBe(true);
    for (const name of names) replay(program, name.slice(0, -10));
  },
  120000,
);

// ARM9 QueueSoundCommand captures use archive/file/offset, independent of
// which free player each driver picked. A prepare alone makes no sound.
function starts() {
  const prepared = new Map<number, string>();
  const cues: string[] = [];
  const requests: string[] = [];
  return {
    cues,
    requests,
    queue(op: number, player: number, id: string) {
      if (op === 0 || op === 2) requests.push(id);
      if (op === 2) prepared.set(player, id);
      if (op === 0) cues.push(id);
      if (op === 3) {
        const cue = prepared.get(player);
        if (!cue) throw Error("Missing prepared sequence");
        cues.push(cue);
      }
    },
  };
}

// Both cold boots stop on field control. The emulator can interrupt a move
// between displacement and collision resolution. Sample its settled updates,
// then compare changes only, including the final position after loading.
test.skipIf(!DQIX_ROM || !DQIX_CARTRIDGE)(
  "cartridge field routes",
  () => {
    const program = loadProgram(DQIX_ROM, "");
    const bleeps = readFileSync(join(DQIX_CARTRIDGE, "field", "bleeps"), "utf8")
      .trim()
      .split("\n");
    for (const route of ["menu", "chest", "stairs", "shop", "inn", "command"]) {
      const dir = join(DQIX_CARTRIDGE, "field", route);
      const lines = (file: string) => readFileSync(join(dir, file), "utf8").trim().split("\n");
      const original = starts(),
        server = starts();
      for (const line of lines("cues")) {
        const [, op, player, archive, file, offset] = line.split(" ").map(Number);
        if (op === undefined || player === undefined) throw Error(route);
        original.queue(op, player, `${["bgm", "se_btl", "se_norm"][archive ?? -1]} ${file} ${offset}`);
      }
      const controls = lines("controls");
      const rows = lines("field.tsv");
      expect(rows.length).toBe(controls.length);
      const c = new Console(program, { bootTime, save: readFileSync(join(dir, "input.sav")) });
      for (let i = 0; i < 2400 && !c.game.party_ready(0); i++) c.frame({ buttons: i % 24 < 4 ? 1 : 0 });
      expect(c.game.party_ready(0)).toBe(1);
      if (route === "inn") checkMemberInfo(c.copy());
      if (route === "inn") checkCanvassingTitle(c.copy());
      c.view.setBigUint64(0x02108ddc, 2n, true);
      const word = (at: number) => c.view.getUint32(at, true);
      const xyz = (at: number) => [word(at + 68) | 0, word(at + 72) | 0, word(at + 76) | 0];
      const actual: string[] = [],
        expected: string[] = [];
      function append(track: string[], row: number[]) {
        const entry = row.join(" ");
        if (track.at(-1) !== entry) track.push(entry);
      }
      const triggers: string[] = [],
        referenceTriggers: string[] = [];
      // On the chest route DeSmuME interrupts the collision step on even VBlanks.
      const settled = route === "chest" ? 1 : 0;
      let loading = false;
      const first = c.view.getUint16(0x020fb3f0, true);
      for (const [i, input] of controls.entries()) {
        c.frame({ buttons: Number.parseInt(input, 10) });
        for (const m of c.sound.messages) {
          if (m.type === "startPrepared") server.queue(3, m.player, "");
          if (m.type === "prepare" || m.type === "start")
            server.queue(m.type === "prepare" ? 2 : 0, m.player, `${m.archive} ${m.sequence} ${m.offset}`);
        }
        const map = c.view.getUint16(0x020fb3f0, true);
        const row = rows[i]?.split("\t");
        if (!row?.[2]) throw Error(route);
        const [, place, , fighting, , , , progress, x, y, z, , , gold] = row;
        const resources = word(state);
        if (route === "menu" && (i === 409 || i === 509)) {
          // The cartridge shows the equipped weapon and its attack in both cursor modes.
          const menu = word(word(resources + 0x3708) + 0x1c);
          const ui = word(menu);
          const panel = ui + 0x1244;
          const layout = panel + 0xcc;
          const game = c.game as typeof c.game & {
            GetItemDataId_020de56c(item: number): number;
            FindLayoutGroup_ov023_021db4e4(layout: number, id: number): number;
            FindLayoutGroupFirstElement_ov023_021e2418(layout: number, id: number): number;
          };
          expect(c.memory[ui + 0x3db8]).toBe(i === 409 ? 0 : 3);
          expect(c.memory[ui + 0x3dbb]).toBe(0);
          expect(game.GetItemDataId_020de56c(word(panel + 0x4c))).toBe(c.view.getInt16(ui + 0x2d90, true));
          for (const id of [0x2d, 0x2e]) {
            const group = game.FindLayoutGroup_ov023_021db4e4(layout, id);
            expect(group).toBeTruthy();
            expect(c.view.getUint8(group + 0x16) & 1).toBe(id === 0x2d ? 1 : 0);
          }
          const attack = game.FindLayoutGroupFirstElement_ov023_021e2418(
            layout,
            c.view.getInt16(0x021fd5f6, true),
          );
          expect(word(attack + 0xc)).toBe(16);
        }
        const task = word(resources + 0x3734);
        const manager = word(resources + 0x3718);
        const event = task && c.memory[task + 3] ? c.view.getUint16(task + 8, true) : 0;
        const battle = Number(!!(manager && word(manager + 0x6ac)));
        append(triggers, [event, battle]);
        append(referenceTriggers, [Number.parseInt(row[2], 16), Number(fighting)]);
        // During a warp the old actor continues sliding after the map ID
        // changes. Compare the destination and the landing once it settles.
        const end = i === controls.length - 1;
        loading ||= map !== first;
        if (!loading || end)
          append(actual, [map, ...xyz(word(state + 8)), word(state + 0x5cbc), word(state + 0x3970)]);
        if ((i % 2 === settled && Number(place) === first) || end)
          append(expected, [place, x, y, z, progress, gold].map(Number));
      }
      // A script can hand off to battle within one tick, or leave one idle VBlank.
      const started = (events: string[]) => events.filter((entry) => entry !== "0 0");
      expect(started(triggers), route).toEqual(started(referenceTriggers));
      expect(actual, route).toEqual(expected);
      // The dialogue requests match exactly. At the end of a run the game
      // can stop the last bleep before the sound update starts it.
      expect(server.requests, route).toEqual(original.requests);
      const ordered = (cues: string[]) =>
        cues.filter((cue, i) => cue !== cues[i - 1] || !bleeps.includes(cue));
      expect(ordered(server.cues), route).toEqual(ordered(original.cues));
      const dump = readDump(join(dir, `${controls.length - 1}.bin.gz`));
      for (const [at, size] of [
        [0x02108844, 0x333],
        [state + 0x5cb0, 16],
        [state + 0x5cd0, 12],
        [state + 0x2a10, 0xf60],
        [state + 0x474 + 0x454, 0x112],
      ] as const) {
        expect(
          Buffer.compare(c.memory.subarray(at, at + size), dump.subarray(at - ram, at - ram + size)),
          route,
        ).toBe(0);
      }
      if (route === "command") {
        checkTransform(c.copy());
        checkActionPlayback(c, dump);
      }
      if (route === "shop" || route === "stairs") {
        for (let i = 4; i < 0xe9; i++) {
          const ptr = state + 8 + i * 4;
          const ref = dump.readUInt32LE(ptr - ram);
          if (ref)
            expect(xyz(word(ptr)), `${route} actor ${i}`).toEqual(
              [68, 72, 76].map((off) => dump.readInt32LE(ref - ram + off)),
            );
        }
      }
    }
  },
  120000,
);

function checkActionPlayback(c: Console, dump: Buffer) {
  const word = (at: number) => c.view.getUint32(at, true);
  const manager = word(word(state) + 0x3718);
  const scene = word(manager + 0x6ac);
  const battle = word(manager + 0x6b0);
  // Match the timestamp seed at the command menu once, before the first turn.
  const seed = dump.readUInt32LE(battle - ram);
  c.view.setUint32(battle, seed, true);
  c.view.setUint32(scene + 0x6e40, seed, true);

  // DeSmuME VBlanks from playback step 3 until the action index advances.
  // A bad skip label truncates one action and runs extra commands in another.
  const durations = [235, 126, 126, 237, 126, 160];
  let start = 0;
  let index = 0;
  let completed = 0;
  for (let tick = 1; tick <= 2000 && completed < durations.length; tick++) {
    c.frame({ buttons: (tick - 1) % 60 < 4 ? 1 : 0 });
    const current = word(scene + 0x55d8);
    if (start && current !== index) {
      expect(Math.abs(tick - start - (durations[completed] ?? 0))).toBeLessThanOrEqual(3);
      completed++;
      start = 0;
    }
    if (!start && word(scene + 0xea8) === 8 && word(scene + 0xeac) === 3) {
      index = current;
      start = tick;
    }
  }
  expect(completed).toBe(durations.length);
}

test.skipIf(!DQIX_ROM || !DQIX_CARTRIDGE)("breath resistance has its own five-turn timer", () => {
  const c = new Console(loadProgram(DQIX_ROM, ""), { bootTime });
  const game = c.game as typeof c.game & {
    ChangeBreathResistanceBuff_02087e6c(stats: number, stages: number): number;
  };
  c.memory.fill(0, ram, ram + 0x100);
  c.memory[ram + 0x74] = 2;
  c.memory[ram + 0x97] = 3;
  c.memory[ram + 0x98] = 4;
  expect(game.ChangeBreathResistanceBuff_02087e6c(ram, 1)).toBe(1);
  expect(c.view.getUint16(ram + 0x74, true)).toBe(0x0502);
  expect(c.view.getUint16(ram + 0x97, true)).toBe(3);
  expect(game.ChangeBreathResistanceBuff_02087e6c(ram, -1)).toBe(0);
  expect(c.memory[ram + 0x75]).toBe(0);
});

test.skipIf(!DQIX_ROM || !DQIX_CARTRIDGE)("battle script branches pass the command label", () => {
  const c = new Console(loadProgram(DQIX_ROM, ""), { bootTime });
  const game = c.game as typeof c.game & {
    RunBACTBranchCommand_ov025_021e3178(command: number, action: number): number;
    RunBACTLabelCommand_ov025_021e3c3c(command: number): number;
  };
  const command = ram,
    action = ram + 0x20,
    script = ram + 0x100;
  c.view.setUint32(0x021ef988 + 0xc, script, true);
  c.view.setUint16(command + 8, 123, true);
  c.view.setUint16(action + 0x18, 0x1ef, true);
  for (const condition of [0, 22]) {
    c.view.setUint16(command + 0xa, condition, true);
    expect(game.RunBACTBranchCommand_ov025_021e3178(command, action)).toBe(1);
    expect(c.view.getUint16(script + 0x57c, true)).toBe(123);
    game.RunBACTLabelCommand_ov025_021e3c3c(command);
    expect(c.view.getUint16(script + 0x57c, true)).toBe(0);
  }
});

test.skipIf(!DQIX_ROM || !DQIX_CARTRIDGE)(
  "wireless state and command parameters survive variadic calls",
  () => {
    const c = new Console(loadProgram(DQIX_ROM, ""), { bootTime });
    const game = c.game as typeof c.game & { func_020d51a8(callback: number, value: number): number };
    // A started driver with a single free command buffer. No wireless peer is needed.
    const ipc = 0x021142e0,
      queue = ipc + 8,
      driver = ram,
      status = ram + 0x200,
      buffer = ram + 0x300;
    c.view.setUint16(ipc, 1, true);
    c.view.setUint32(ipc + 4, driver, true);
    c.view.setUint32(driver + 4, status, true);
    c.view.setUint16(status, 2, true);
    c.view.setUint32(queue + 0x10, status + 4, true);
    c.view.setUint32(queue + 0x14, 1, true);
    c.view.setUint32(queue + 0x1c, 1, true);
    c.view.setUint32(status + 4, buffer, true);
    c.view.setUint16(buffer, 0x8000, true);
    expect(game.func_020d51a8(0, 0x1234)).toBe(2);
    expect(c.view.getUint16(buffer, true)).toBe(8);
    expect(c.view.getUint32(buffer + 4, true)).toBe(0x1234);
  },
);

function checkTransform(c: Console) {
  // At movie frame 1246583 the cartridge has loaded both the original
  // monster (319) and the form named by its transformation action (751).
  const word = (at: number) => c.view.getUint32(at, true);
  const manager = word(word(state) + 0x3718);
  const battle = word(manager + 0x6b0);
  const game = c.game as typeof c.game & {
    LoadBattleMonsters_ov000_02165490(scene: number): void;
    FindMonsterBattleData_02070fd0(table: number, id: number): number;
  };
  c.view.setUint16(battle + 0x81b2, 319, true);
  c.view.setUint16(battle + 0x81b4, 319, true);
  c.memory[battle + 0x81b1] = (c.view.getUint8(battle + 0x81b1) & 0xcf) | 0x10;
  game.LoadBattleMonsters_ov000_02165490(word(manager + 0x6ac));
  const table = word(battle + 0x8e18) + 0x684;
  for (const id of [319, 751]) expect(game.FindMonsterBattleData_02070fd0(table, id)).toBeTruthy();
}

function checkCanvassingTitle(c: Console) {
  // Accept the default profile. Its title occupies bits 19..29 of the second word.
  const reception = 0x027e2000;
  const word = (at: number) => c.view.getUint32(at, true);
  const message = word(0x0210781c);
  const member = word(word(state + 8 + 4 * word(state + 0x3ac)) + 0x150);
  const title = 700 + 50 * (word(member + 0x49c) & 1) + word(member + 0x950);
  const profile = state + 0x569c;
  const before = word(profile + 4);
  c.memory.fill(0, reception, reception + 0x1400);
  c.view.setUint16(reception + 6, 2, true);
  c.view.setUint32(message + 0x954, 1, true);
  c.view.setUint32(message + 0x9a0, 0, true);
  const game = c.game as typeof c.game & { UpdateInnReceptionCanvassing_ov003_0216c00c(at: number): void };
  game.UpdateInnReceptionCanvassing_ov003_0216c00c(reception);
  expect(word(profile + 4)).toBe(((before & ~(2047 << 19)) | (title << 19)) >>> 0);
}

function checkMemberInfo(c: Console) {
  // Give the original panel twelve text entries. The inn save has a real
  // party and equipment, so the panel recalculates all the displayed stats.
  const panel = 0x027e2000;
  const layout = panel + 0x100;
  const entries = panel + 0x200;
  c.memory.fill(0, panel, panel + 0x500);
  c.view.setUint32(panel + 0x10, layout, true);
  c.view.setUint32(layout + 4, entries, true);
  c.view.setUint16(layout + 8, 12, true);
  for (let i = 0; i < 12; i++) c.view.setUint16(entries + 0x30 * i + 4, 0x13 + i, true);
  const game = c.game as typeof c.game & { func_ov003_02167b34(panel: number): void };
  game.func_ov003_02167b34(panel);
  const word = (at: number) => c.view.getUint32(at, true);
  const stats = word(word(state + 8) + 0x150);
  for (let i = 0; i < 10; i++) {
    const packed = word(stats + 4 * Math.floor(i / 3));
    const row = i === 9 ? 11 : i; // Attack and defence precede style.
    expect(word(entries + 0x30 * row)).toBe((packed >>> ((i % 3) * 10)) & 1023);
  }
}

test.skipIf(!DQIX_ROM || !DQIX_CARTRIDGE)("stream error flag follows the state word and EOF byte", () => {
  const c = new Console(loadProgram(DQIX_ROM, ""), { bootTime });
  const game = c.game as typeof c.game & { FlushStream_02001878(stream: number): number };
  c.memory.fill(0, ram, ram + 0x48);
  c.memory[ram + 4] = 0x84; // Open for reading, nonzero stream kind.
  c.memory[ram + 0xa] = 1;
  expect(game.FlushStream_02001878(ram)).toBe(0);
  c.memory[ram + 0xa] = 0;
  c.memory[ram + 0xd] = 1;
  expect(game.FlushStream_02001878(ram)).toBe(-1);
});
