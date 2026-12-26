import { expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { decodeDrawing } from "@dqix/wire/stream";
import { BUTTONS, Console, type Input, type Language, loadProgram, type Program } from "./console.ts";
import { Party } from "./party.ts";
import { shownBy } from "./picture.ts";
import { hasQuickSave, SLOT, storable, summarize } from "./save.ts";

// Single-Hero saves from make-test-save, players 0..3. f0..f3 start
// in Western Stornway and 1..3 at the inn. p1 starts in the field
// with three companions.
const { DQIX_ROM = "", DQIX_PARTY_SAVES = "" } = process.env;
const withSaves = test.skipIf(!DQIX_ROM || !DQIX_PARTY_SAVES);
const { right, left, up, down, a, x } = BUTTONS;

function hero(c: Console) {
  const word = (at: number) => c.view.getUint32(at, true);
  const state = 0x020f33d8;
  const slot = word(state + 0x3ac);
  const object = word(state + 8 + slot * 4);
  const data = word(object + 0x150);
  return {
    slot,
    zone: c.view.getUint16(0x020fb3f0, true),
    position: [word(object + 0x44), word(object + 0x48), word(object + 0x4c)],
    roster: c.memory.slice(0x020f8af5, 0x020f8af5 + c.view.getUint8(0x020f8af9)),
    hp: c.view.getUint16(data + 0x1c, true),
    gold: word(state + 0x2a04 + 0xf6c),
    xp: word(data + 0x138 + 4 * word(data + 0x950)),
    // Chapter, step, substep and progress, then the records and flags
    // serialized by WriteSaveData_020a9eb8.
    story: c.memory.slice(state + 0x5cb0, state + 0x5cc0),
    flags: c.memory.slice(0x02108844, 0x02108844 + 0x333),
  };
}

function boot(program: Program, save: Uint8Array, language: Language) {
  const player = new Console(program, { save, bootTime: 1760000000, language });
  expect(player.game.party_ready(1)).toBe(0);
  for (let i = 0; i < 2000 && !player.game.party_ready(0); i++)
    player.frame({ buttons: i >= 600 && i % 200 < 5 ? a : 0 });
  expect(player.game.party_ready(0)).toBe(1);
  return player;
}

function load(program: Program, name: string, slot: number) {
  const language: Language = ([2, 3, 4, 5] as const)[slot] ?? 1;
  const save = readFileSync(join(DQIX_PARTY_SAVES, `${name}.sav`));
  const player = boot(program, save, language);
  // Stand somewhere different from the saved spot before accepting.
  if (slot && hero(player).zone === 20002) {
    for (let f = 0; f < 70; f++) player.frame({ buttons: f < slot * 10 ? left : 0 });
  }
  return { player, home: hero(player), save, language };
}

const path = [left, left | up, right | up, right | down, right, right | up, right, up];
function walkInput(frame: number) {
  return { buttons: path[Math.floor(frame / 80) % path.length] ?? 0 };
}

function fightInput(frame: number, slot: number) {
  return { buttons: (frame + slot * 7) % 20 < 5 ? a : 0 };
}

function visit(guests: string[], walk: number) {
  const program = loadProgram(DQIX_ROM);
  const host = load(program, "f0", 0);
  const players = [host];
  const party = new Party(host.player);
  let frame = 0;
  for (const [index, name] of guests.entries()) {
    const i = index + 1;
    const guest = load(program, name, i);
    players.push(guest);
    expect(party.join(guest.player)).toBe(i);
    const ready = () =>
      players.every(
        ({ player }) =>
          player.memory[0x020f8af9] === i + 1 &&
          (i === guests.length ? frame === walk : player.game.party_ready(i + 1)),
      );
    while (frame < walk && !ready()) {
      party.frame([]);
      frame++;
    }
    expect(ready()).toBe(true);
    for (const [slot, { player, language }] of players.entries()) {
      expect(hero(player)).toMatchObject({ slot, zone: 20002 });
      expect(player.memory[0x020f33d8 + 5]).toBe(language);
    }
  }

  const owner = () => host.player.memory[0x02108ea8 + 4];
  for (; frame < walk + 800 && owner() === 255; frame++) {
    party.frame(players.map(() => walkInput(frame - walk)));
  }
  expect(owner()).toBeLessThan(players.length);
  function fight(frames: number) {
    for (let f = 0; f < frames; f++, frame++) party.frame(players.map((_, slot) => fightInput(frame, slot)));
  }
  return { program, host, players, party, owner, fight };
}

withSaves(
  "four Heroes playing in different languages fight, lose the battle owner and go home",
  () => {
    const { players, party, owner, fight } = visit(["1", "2", "3"], 700);
    expect(owner()).toBe(1);
    fight(195);
    expect(owner()).toBe(1);
    party.leave(1);
    fight(905);
    for (const [slot, { player, home }] of players.entries()) {
      if (slot === 1) {
        expect(hero(player)).toEqual(home);
        continue;
      }
      expect(player.memory[0x020f8af9]).toBe(3);
      const earned = hero(player);
      expect(earned.gold).toBeGreaterThan(home.gold);
      expect(earned.xp).toBeGreaterThan(home.xp);
      if (slot) {
        party.leave(slot);
        expect(hero(player)).toEqual({ ...home, gold: earned.gold, xp: earned.xp });
      }
    }
    for (let f = 0; f < 100; f++) party.frame([]);
    for (const { player, save, language } of players) {
      expect(player.memory[0x020f8af9]).toBe(1);
      expect(player.memory[0x020f33d8 + 5]).toBe(language);
      expect(Buffer.compare(player.save, save)).toBe(0);
    }
  },
  20000,
);

function quickSave(player: Console) {
  // X, Misc., Quick Save, then confirm the prompts in each language.
  for (const button of [x, right, up, a, up, a, a, a, a, a, a]) {
    const frames = button === a || button === x ? 90 : 25;
    for (let f = 0; f < frames; f++) player.frame({ buttons: f < 4 ? button : 0 });
    if (hasQuickSave(player.save)) return player.save.slice();
  }
  throw new Error("Quick Save did not finish");
}

for (const guests of [["p1"], ["f1", "f2"], ["f1", "f2", "f3"]]) {
  withSaves(
    `${guests.length + 1} Heroes join in the field, win, leave and reload their own saves`,
    () => {
      const { program, host, players, party, owner, fight } = visit(guests, 600);
      fight(1200);
      expect(owner()).toBe(255);
      const expected = players.map(({ player, home, language, save }, slot) => {
        const earned = hero(player);
        expect(earned.gold).toBeGreaterThan(home.gold);
        expect(earned.xp).toBeGreaterThan(home.xp);
        if (slot) {
          expect(earned.position).not.toEqual(home.position);
          party.leave(slot);
        }
        const position = slot ? home.position : earned.position;
        return { player, language, save, result: { ...home, position, gold: earned.gold, xp: earned.xp } };
      });
      for (let f = 0; f < 100 && host.player.receiveParty; f++) party.frame([]);
      for (const { player, language, save, result } of expected) {
        expect(player.receiveParty).toBeUndefined();
        expect(player.game.party_ready(0)).toBe(1);
        expect(hero(player)).toEqual(result);
        const saved = quickSave(player);
        expect(storable(saved, save)).toBe(true);
        expect(Buffer.compare(saved.subarray(0, SLOT), save.subarray(0, SLOT))).toBe(0);
        expect(summarize(saved)?.name).toBe(summarize(save)?.name);
        const fresh = boot(program, saved, language);
        // The game restores the full field order just after control returns.
        for (let f = 0; f < 20; f++) fresh.frame({ buttons: 0 });
        expect(hero(fresh)).toEqual(result);
      }
    },
    20000,
  );
}

withSaves(
  "Visit checkpoints replay the join, field, battle rewards and explicit returns byte for byte",
  () => {
    const program = loadProgram(DQIX_ROM);
    const host = load(program, "f0", 0);
    const first = load(program, "f1", 1);
    const second = load(program, "f2", 2);
    const party = new Party(host.player);

    function replay(run: (visit: Party) => void) {
      const checkpoint = party.checkpoint();
      const original = new Map(party.players);
      const restored = Party.restore(program, checkpoint);
      const fresh = new Map(restored.players);
      expect([...fresh.keys()]).toEqual([...original.keys()]);
      run(party);
      const resumed = restored.checkpoint();
      expect(resumed.records).toEqual(checkpoint.records);
      expect(resumed.lastGuest).toBe(checkpoint.lastGuest);
      for (const [i, guest] of resumed.guests.entries()) {
        const saved = checkpoint.guests[i];
        if (!saved) throw new Error("unexpected restored guest");
        expect(Buffer.compare(guest.home, saved.home)).toBe(0);
      }
      run(restored);
      // Include players that went home or finished hosting during this interval.
      for (const [slot, player] of original) {
        const copy = fresh.get(slot);
        if (!copy) throw new Error("missing restored player");
        expect(copy).not.toBe(player);
        expect(Boolean(copy.receiveParty)).toBe(Boolean(player.receiveParty));
        expect(Buffer.compare(copy.state(), player.state())).toBe(0);
      }
    }

    let frame = 0;
    function advance(to: number, input?: (frame: number, slot: number) => Input) {
      replay((visit) => {
        for (let f = frame; f < to; f++) visit.frame(input ? [0, 1, 2].map((slot) => input(f, slot)) : []);
      });
      frame = to;
    }

    party.join(first.player);
    for (; frame < 148; frame++) party.frame([]);
    party.join(second.player);
    for (; frame < 160; frame++) party.frame([]);
    expect(second.player.memory[0x020f8af9]).toBeLessThan(3);
    // The local map marker exists before the rebuilt party panel does.
    const joining = shownBy(second.player, frame).scene;
    expect(joining.vitals).toBeNull();
    expect(joining.mapHero).toBe(2);
    advance(600);
    expect(hero(second.player).slot).toBe(2);
    for (const [slot, player] of party.players) {
      expect(shownBy(player, frame).scene.mapHero ?? 0).toBe(slot);
    }
    advance(1204, (f) => walkInput(f - 600));
    expect(host.player.memory[0x02108ea8 + 4]).toBe(1);
    advance(1400, fightInput);
    advance(1812, fightInput);
    // The battle owner gets the award two frames before the other players.
    expect(hero(first.player).gold).toBeGreaterThan(first.home.gold);
    expect(hero(second.player).gold).toBe(second.home.gold);
    advance(2404, fightInput);
    expect(hero(second.player).xp).toBeGreaterThan(second.home.xp);
    replay((visit) => visit.leave(1));
    expect([...party.players.keys()]).toEqual([0, 2]);
    advance(frame + 20);
    expect(shownBy(second.player, frame).scene.mapHero).toBe(2);
    replay((visit) => {
      visit.leave(2);
      visit.frame([]);
    });
    expect(host.player.receiveParty).toBeDefined();
    advance(frame + 100);
    expect(host.player.receiveParty).toBeUndefined();
    expect(host.player.game.party_ready(0)).toBe(1);
    expect(() => party.checkpoint()).toThrow("party has ended");
  },
  20000,
);

// Inspect the game's resolved actions, including passive round effects.
function battle(c: Console) {
  const word = (at: number) => c.view.getUint32(at, true);
  const half = (at: number) => c.view.getUint16(at, true);
  const resources = word(0x020f33d8);
  const scene = word(word(resources + 0x3718) + 0x6ac);
  if (!scene) throw new Error("expected an active battle");
  const current = word(scene + 0x29c);
  return {
    owner: c.memory[word(scene + 0x2a0) + 0x2a],
    turn: word(current + 0x8e20),
    actions: Array.from({ length: word(current + 0x8e24) }, (_, index) => {
      const action = current + 0x821c + index * 0x28;
      return [half(action), half(word(action + 0x10) + 0x20)];
    }),
  };
}

function confirm(party: Party, frames: number, ...slots: number[]) {
  for (let f = 0; f < frames; f++) {
    const inputs: Input[] = [];
    for (const slot of slots) inputs[slot] = fightInput(f, slot);
    party.frame(inputs);
  }
}

function defend(party: Party, ...slots: number[]) {
  for (const buttons of [a, up, a]) {
    for (let f = 0; f < 24; f++) {
      const inputs: Input[] = [];
      for (const slot of slots) inputs[slot] = { buttons: f < 4 ? buttons : 0 };
      party.frame(inputs);
    }
  }
}

withSaves(
  "the host and battle owner can miss a turn, recover a checkpoint and command their Heroes again",
  () => {
    const { program, party, players, owner } = visit(["f1", "f2"], 600);
    expect(owner()).toBe(1);
    expect(party.suspend([0, 1])).toBe(false);
    for (let f = 0; f < 400; f++) party.frame([]);
    defend(party, 2);
    for (let f = 0; f < 100; f++) party.frame([]);
    expect(party.suspend([])).toBe(false);
    expect(party.suspend([1])).toBe(false);
    expect(party.suspend([0, 1, 2])).toBe(false);
    expect(party.canSuspend([0, 1])).toBe(true);
    expect(owner()).toBe(1);
    expect(party.suspend([0, 1])).toBe(true);
    expect(party.suspend([0, 1])).toBe(false);
    expect(owner()).toBe(2);

    const restored = Party.restore(program, party.checkpoint());
    for (const run of [party, restored]) {
      // Start the recording after the attack script's additional 96 ticks.
      for (let f = 0; f < 156; f++) run.frame([]);
      for (const player of run.players.values()) {
        // Defend, the monster's attack and passive HP recovery. No other Hero action.
        expect(battle(player)).toEqual({
          owner: 2,
          turn: 1,
          actions: [
            [3, 2],
            [1, 192],
            [0x3a3, 0],
          ],
        });
      }
      // Compare the absent host's popup animation and the single-picture target
      // cursor with the original sprite commands, including their display ticks.
      const host = run.players.get(0);
      if (!host) throw Error("missing host");
      const sprites = createHash("sha256");
      let previous = -1;
      const sample = (tick: number) => {
        const { drawing, drawingNumber } = shownBy(host, tick);
        if (previous === drawingNumber) return;
        previous = drawingNumber;
        for (let i = 0; i < drawing.length; i += 1 + ((drawing[i] ?? 0) >>> 8)) {
          if (drawing[i] === 0x7f5)
            sprites.update(Uint32Array.of(tick)).update(decodeDrawing(drawing.subarray(i, i + 8)).drawing);
        }
      };
      for (let f = 1; f <= 500; f++) {
        run.frame([]);
        sample(f);
      }
      for (const [slot, player] of run.players) {
        const original = players[slot];
        if (!original) throw new Error("unexpected seat");
        expect(hero(player).hp).toBe(original.home.hp + 25);
      }
      // Seat 2 and the returning host defend. Only the returning owner can win.
      defend(run, 0, 2);
      expect(run.canSuspend([1])).toBe(true);
      for (let f = 0; f < 100; f++) {
        run.frame([{ buttons: 0 }, fightInput(f, 1)]);
        sample(500 + 3 * 24 + f + 1);
      }
      expect(sprites.digest("hex")).toBe("af9e4b4f59f3e72448505fd4267a824cb510cf0f49c5073ebdca87cabd2e8f75");
      for (const player of run.players.values()) {
        expect(battle(player).turn).toBe(2);
        expect(battle(player).actions).toContainEqual([1, 1]);
      }
      confirm(run, 800, 0, 1, 2);
    }
    for (const [slot, { player, home }] of players.entries()) {
      const copy = restored.players.get(slot);
      if (!copy) throw new Error("missing restored seat");
      expect(Buffer.compare(copy.state(), player.state())).toBe(0);
      expect(hero(player)).toMatchObject({ slot, hp: home.hp + 25, gold: home.gold + 25, xp: home.xp + 10 });
    }
    party.leave(1);
    party.leave(2);
    for (let f = 0; f < 100; f++) party.frame([]);
    for (const { player, home, language } of players) {
      const fresh = boot(program, quickSave(player), language);
      expect(hero(fresh)).toMatchObject({ hp: home.hp + 25, gold: home.gold + 25, xp: home.xp + 10 });
    }
  },
  20000,
);

for (const missing of [0, 1]) {
  withSaves(
    `seat ${missing} earns once while the guest can go home without waiting for the host`,
    () => {
      const { players, party, owner } = visit(["f1"], 600);
      const present = 1 - missing;
      confirm(party, 550, present);
      expect(party.suspend([missing])).toBe(true);
      expect(owner()).toBe(present);
      confirm(party, 700, present);
      expect(party.suspend([missing])).toBe(false);
      for (const [slot, { player, home }] of players.entries()) {
        // The host can stay on results. An offline guest must finish the
        // passive recap for the host to be able to end the Visit.
        expect(player.game.party_field_ready()).toBe(Number(slot === present || slot === 1));
        expect(hero(player)).toMatchObject({ slot, gold: home.gold + 20, xp: home.xp + 15 });
      }
      // The absent guest can already be back in the field. Further presses
      // there can start another encounter while the host is reading results.
      for (let f = 0; f < 700 && !players[missing]?.player.game.party_field_ready(); f++) {
        const inputs: Input[] = [];
        inputs[missing] = fightInput(f, missing);
        party.frame(inputs);
      }
      for (const [slot, { player, home }] of players.entries()) {
        expect(player.game.party_field_ready()).toBe(1);
        expect(hero(player)).toMatchObject({ slot, gold: home.gold + 20, xp: home.xp + 15 });
      }
    },
    20000,
  );
}

withSaves(
  "suspension keeps an absent Hero's already submitted action in a four-player battle",
  () => {
    const { party, players, owner } = visit(["f1", "f2", "f3"], 600);
    expect(owner()).toBe(1);
    for (let f = 0; f < 500; f++) party.frame([]);
    defend(party, 2);
    confirm(party, 120, 1);
    // The owner picked Attack before disconnecting. Only seats 0 and 3 need skipping.
    expect(party.canSuspend([0, 3])).toBe(true);
    expect(party.suspend([0, 1, 3])).toBe(true);
    expect(owner()).toBe(2);
    for (let f = 0; f < 70; f++) party.frame([]);
    for (const { player } of players) {
      expect(battle(player).actions).toContainEqual([1, 1]);
    }
    confirm(party, 800, 0, 1, 2, 3);
    for (const { player } of players) expect(player.game.party_field_ready()).toBe(1);
  },
  20000,
);
