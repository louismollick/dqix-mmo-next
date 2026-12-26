import { expect, setSystemTime, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ArtReader } from "@dqix/wire/art";
import { Decoder, Encoder } from "@dqix/wire/stream";
import { Accounts, openDatabase } from "../src/accounts.ts";
import { BUTTONS, type Console, loadProgram } from "../src/console.ts";
import { Game, resetIncompatibleGames } from "../src/game.ts";
import { Controls, parseMessage } from "../src/input.ts";
import { shownBy } from "../src/picture.ts";
import { crc32, hasQuickSave, SLOT, savedMap, storable } from "../src/save.ts";
import { finishOpening, opening } from "../src/scene.ts";
import { readVitals } from "../src/vitals.ts";

test("preview codes, sessions and Hero ownership", () => {
  const db = openDatabase(":memory:");
  const accounts = new Accounts(db);
  const a = accounts.provision();
  const b = accounts.provision();
  expect(accounts.signIn("bad")).toBeUndefined();
  const token = accounts.signIn(a.code) ?? "";
  expect(accounts.authenticate(token)).toBe(a.id);
  for (let i = 0; i < 4; i++) expect(accounts.create(a.id)).toBeDefined();
  expect(accounts.create(a.id)).toBeUndefined();
  const hero = accounts.list(a.id)[0]?.id ?? "";
  expect(accounts.hero(b.id, hero)).toBeNull();
  expect(accounts.remove(b.id, hero)).toBe(0);
  expect(accounts.remove(a.id, hero)).toBe(1);
  expect(accounts.hero(a.id, hero)).toBeNull();
  expect(accounts.create(a.id)).toBeDefined();
  accounts.signOut(token);
  expect(accounts.authenticate(token)).toBeUndefined();
  db.close();
});

test("press and release survive batching and touch motion is coalesced", () => {
  const keys = new Controls();
  const press = { type: "input", number: 1, buttons: 1 } as const;
  expect(keys.queue(press)).toBe(true);
  expect(keys.queue(press)).toBe(false);
  keys.queue({ ...press, number: 2, buttons: 0 });
  expect(keys.advance().buttons).toBe(1);
  expect(keys.number).toBe(1);
  expect(keys.advance().buttons).toBe(1);
  expect(keys.advance().buttons).toBe(0);
  expect(keys.advance().buttons).toBe(0);
  for (let i = 3; i < 40; i++) keys.queue({ ...press, number: i, touch: { x: i, y: 0 } });
  expect(keys.advance().touch?.x).toBe(3);
  expect(keys.advance().touch?.x).toBe(3);
  expect(keys.advance().touch?.x).toBe(39);
  for (const bad of [
    { buttons: 4096 },
    { buttons: 0.5 },
    { touch: { x: 1, y: 192 } },
    { touch: null },
    { number: -1 },
  ])
    expect(parseMessage(JSON.stringify({ ...press, ...bad }))).toBeUndefined();
  expect(parseMessage("{")).toBeUndefined();
  expect(parseMessage(JSON.stringify(press))).toEqual(press);
});

test("both button sampling phases see rapid taps and cancellation discards queued input", () => {
  const keys = new Controls();
  for (const [i, buttons] of [128, 0, 128, 0, 1].entries())
    keys.queue({ type: "input", number: i + 1, buttons });
  const taps = Array.from({ length: 8 }, () => keys.advance().buttons);
  for (const phase of [0, 1]) expect(taps.filter((_, i) => i % 2 === phase)).toEqual([128, 0, 128, 0]);
  expect(keys.number).toBe(4);
  keys.release();
  expect(keys.advance().buttons).toBe(0);
  expect(keys.number).toBe(4);
});

test("a mouse click spans both touch sampling phases before release is acknowledged", () => {
  const keys = new Controls();
  const down = { type: "input", number: 1, buttons: 0, touch: { x: 226, y: 29 } } as const;
  keys.queue(down);
  keys.queue({ type: "input", number: 2, buttons: 0 });
  expect(keys.advance().touch).toEqual(down.touch);
  expect(keys.advance().touch).toEqual(down.touch);
  expect(keys.number).toBe(1);
  expect(keys.advance().touch).toBeUndefined();
  expect(keys.number).toBe(2);
});

test("both touch sampling phases see the first coordinate and two distinct taps", () => {
  const keys = new Controls();
  [10, 90, 0, 40, 0].forEach(
    (x, i) => void keys.queue({ type: "input", number: i + 1, buttons: 0, ...(x && { touch: { x, y: 1 } }) }),
  );
  const taps = Array.from({ length: 10 }, () => keys.advance().touch?.x ?? 0);
  for (const phase of [0, 1]) {
    const sampled = taps.filter((_, i) => i % 2 === phase);
    expect(sampled.filter((x, i) => x && !sampled[i - 1])).toEqual([10, 40]);
  }
});

const { DQIX_ROM = "", DQIX_BASE_SAVE = "" } = process.env;
test.skipIf(!DQIX_ROM || !DQIX_BASE_SAVE)(
  "reopen the database with a held input and resume the exact game",
  async () => {
    const dir = mkdtempSync(join(tmpdir(), "hero-"));
    const path = join(dir, "test.sqlite");
    let db = openDatabase(path);
    try {
      const p = loadProgram(DQIX_ROM);
      const save = readFileSync(DQIX_BASE_SAVE);
      const accounts = new Accounts(db);
      const account = accounts.provision(save);
      const id = accounts.list(account.id)[0]?.id ?? "";
      const first = await Game.open(db, p, id, save);
      for (let i = 0; i < 803; i++) first.advance({ buttons: i >= 800 ? 32 : i % 80 < 5 ? 1 : 0 });
      const expected = first.console.state();
      db.close();
      db = openDatabase(path);
      let yielded = false;
      setImmediate(() => {
        yielded = true;
      });
      const resumed = await Game.open(db, p, id, save);
      expect(yielded).toBe(true);
      expect(resumed.frame).toBe(803);
      db.exec(
        "CREATE TEMP TRIGGER fail BEFORE INSERT ON snapshots BEGIN SELECT RAISE(ABORT,'disk error'); END",
      );
      expect(() => resumed.checkpoint()).toThrow("disk error");
      db.exec("DROP TRIGGER fail");
      const retry = await Game.open(db, p, id, save);
      expect(Buffer.compare(retry.console.state(), expected)).toBe(0);
      resumed.checkpoint();
      expect(db.query("SELECT 1 FROM inputs").get()).toBeNull();
      expect(Buffer.compare(resumed.console.state(), expected)).toBe(0);
      for (let i = 0; i < 180; i++) {
        const input = { buttons: i % 20 < 4 ? 1 : 0 };
        resumed.advance(input);
        first.console.frame(input);
      }
      expect(Buffer.compare(resumed.console.state(), first.console.state())).toBe(0);
      await expect(Game.open(db, { ...p, version: "other" }, id, save)).rejects.toThrow(
        "Incompatible game checkpoint",
      );
      db.query("DELETE FROM snapshots WHERE hero=?").run(id);
      await expect(Game.open(db, p, id, save)).rejects.toThrow("Missing game snapshot");
      const fresh = new Accounts(db).create(account.id);
      if (!fresh) throw new Error("no slot");
      const next = await Game.open(db, p, fresh.id, null);
      expect(next.console.memory[0x01ffd366]).toBe(21);
      // A nearly empty stack page must survive even when its only byte
      // sits at a boundary. A previously dirty page must clear on restore.
      const memory = next.console.memory;
      const at = 0x03000000 + 59 * 0x40000;
      memory.fill(0, at, at + 0xc000);
      memory[at + 0x3fff] = 7;
      memory[at + 0x4000] = 9;
      const state = next.console.state();
      memory.fill(1, at, at + 0xc000);
      next.console.restore(state);
      expect(memory[at + 0x3fff]).toBe(7);
      expect(memory[at + 0x4000]).toBe(9);
      expect(memory.subarray(at + 0x8000, at + 0xc000).every((b) => !b)).toBe(true);
    } finally {
      db.close();
      rmSync(dir, { recursive: true });
    }
  },
  20000,
);

test.skipIf(!DQIX_ROM || !DQIX_BASE_SAVE)("a church save rotates the previous backup once", async () => {
  const p = loadProgram(DQIX_ROM);
  const save = readFileSync(DQIX_BASE_SAVE);
  const db = openDatabase(":memory:");
  try {
    const accounts = new Accounts(db);
    const { id } = accounts.provision(save);
    const hero = accounts.list(id)[0]?.id ?? "";
    const session = await Game.open(db, p, hero, save);
    for (let i = 0; i < 850; i++) session.advance({ buttons: i % 24 < 5 ? 1 : 0 });
    const row = db
      .query<{ backup: Uint8Array; save: Uint8Array }, [string]>("SELECT backup,save FROM heroes WHERE id=?")
      .get(hero);
    if (!row) throw new Error("missing Hero");
    expect(Buffer.compare(row.save, save)).not.toBe(0);
    expect(Buffer.compare(row.backup, save)).toBe(0);
    expect(Buffer.compare(row.save, session.console.save)).toBe(0);
  } finally {
    db.close();
  }
});

test.skipIf(!DQIX_ROM)(
  "a new Hero can be identified and resumed before a first portable save",
  async () => {
    const db = openDatabase(":memory:");
    try {
      const program = loadProgram(DQIX_ROM);
      const accounts = new Accounts(db);
      const { id } = accounts.provision();
      const slot = accounts.create(id);
      if (!slot) throw new Error("Missing Hero");
      const game = await Game.open(db, program, slot.id, null);
      createHero(game);
      expect(accounts.list(id)[0]).toMatchObject({
        id: slot.id,
        downloadable: false,
        summary: { name: "rune", level: 1 },
      });
      expect(accounts.hero(id, slot.id)?.save).toBeNull();
      const reopened = await Game.open(db, program, slot.id, null);
      expect(Buffer.compare(game.console.state(), reopened.console.state())).toBe(0);
      resetIncompatibleGames(db, "next");
      expect(accounts.list(id)[0]?.summary).toBeNull();
      const fresh = await Game.open(db, { ...program, version: "next" }, slot.id, null);
      expect(fresh.console.memory[0x01ffd366]).toBe(21);
    } finally {
      db.close();
    }
  },
  20000,
);

function createHero(game: Game) {
  // Accept each appearance choice, type a name on the lower screen and confirm.
  const points = [
    { x: 95, y: 88 },
    { x: 143, y: 88 },
    { x: 143, y: 119 },
    { x: 79, y: 88 },
    { x: 219, y: 145 },
  ];
  for (let i = 0; i < 2000; i++) {
    const point = points[Math.floor((i - 820) / 40)];
    const confirm = (i >= 400 && i < 820 && i % 60 < 4) || (i >= 1100 && i < 1105);
    game.advance({
      buttons: confirm ? 1 : 0,
      ...(point && i % 40 >= 20 && i % 40 < 25 ? { touch: point } : {}),
    });
  }
}

test.skipIf(!DQIX_ROM)(
  "a fresh connection during the opening conversation recovers both message palettes",
  async () => {
    const db = openDatabase(":memory:");
    try {
      const program = loadProgram(DQIX_ROM);
      const accounts = new Accounts(db);
      const slot = accounts.create(accounts.provision().id);
      if (!slot) throw new Error("Missing Hero");
      const game = await Game.open(db, program, slot.id, null, 1);
      createHero(game);
      while (game.frame < 7742) game.advance({ buttons: game.frame >= 6470 && game.frame < 6474 ? 1 : 0 });
      const resumed = await Game.open(db, program, slot.id, null);
      const picture = shownBy(resumed.console, resumed.frame);
      const packet = new Encoder(program.art).encode(picture, [], 0);
      const decoded = new Decoder(new ArtReader(program.rom)).decode(packet);
      const start = 0x05000000;
      expect(decoded.scene.vitals).toBeNull();
      expect(decoded.scene.dialogueNames).toEqual(["rune"]);
      const colours = new Uint8Array(64);
      for (const { address, data } of decoded.memory) {
        if (address >= start && address < start + colours.length)
          colours.set(data.subarray(0, start + colours.length - address), address - start);
      }
      expect(colours.subarray(32).some(Boolean)).toBeTrue();
      expect(Buffer.compare(colours, game.console.memory.subarray(start, start + colours.length))).toBe(0);
    } finally {
      db.close();
    }
  },
  20000,
);

// Compare the value fields written by WriteSaveData, excluding time played,
// and the Hero's live field position. Do not compare pointers or animation.
function progress(c: Console) {
  const state = 0x020f33d8;
  const party = state + 0x2a04;
  const word = (at: number) => c.view.getUint32(at, true);
  const object = word(state + 8 + 4 * word(state + 0x3ac));
  const bytes = (at: number, length: number) => c.memory.slice(at, at + length);
  return {
    place: c.view.getUint16(0x020fb3f0, true),
    position: bytes(object + 0x44, 12),
    story: bytes(state + 0x5cb0, 16),
    flags: bytes(0x02108844, 0x333),
    // The title can move the same Hero to a different physical record.
    stats: Array.from({ length: 4 }, (_, i) => state + 0x474 + i * 0x964)
      .filter((at) => c.view.getUint16(at + 0x568, true) === word(state + 0x3ac))
      .map((at) => bytes(at, 0x94)),
    items: bytes(party + 0xc, 0x1c8),
    gear: bytes(party + 0x1d4, 0xbd0),
    gold: bytes(party + 0xf68, 8),
    vitals: readVitals(c),
  };
}

test.skipIf(!DQIX_ROM)(
  "opening skips preserve the battle, field progress and restart in all five languages",
  async () => {
    const program = loadProgram(DQIX_ROM);
    for (const language of [1, 2, 3, 4, 5] as const) {
      const db = openDatabase(":memory:");
      try {
        const accounts = new Accounts(db);
        const slot = accounts.create(accounts.provision().id);
        if (!slot) throw new Error("Missing Hero");
        let game = await Game.open(db, program, slot.id, null, language);
        expect(await game.skip("before", () => true)).toBe(false);
        createHero(game);
        const initial = game.console.state();
        let probes = 0;
        expect(await game.skip("before", () => ++probes < 3)).toBe(false);
        expect(Buffer.compare(game.console.state(), initial)).toBe(0);
        for (const stage of ["before", "after"] as const) {
          expect(opening(game.console)).toBe(stage);
          const watched = game.console.copy();
          for (let i = 0; i < 12000; i++) {
            watched.frame({ buttons: i % 8 < 4 ? 1 : 0 });
            if (stage === "before" ? readVitals(watched)?.battle : watched.game.party_field_ready()) break;
          }
          expect(await game.skip(stage, () => true)).toBe(true);
          expect(progress(game.console)).toEqual(progress(watched));
          expect(opening(game.console)).toBeUndefined();
          const restored = await Game.open(db, program, slot.id, null);
          expect(Buffer.compare(game.console.state(), restored.console.state())).toBe(0);
          game = restored;
          if (stage === "before") {
            expect(readVitals(game.console)?.battle).toBe(true);
            expect(game.console.portable(null)).toBeUndefined();
            expect(await game.skip("after", () => true)).toBe(false);
            for (let i = 0; i < 4000 && !opening(game.console); i++)
              game.advance({ buttons: i % 8 < 4 ? 1 : 0 });
          } else {
            expect(game.console.game.party_field_ready()).toBe(1);
            expect(progress(game.console).place).toBe(4105);
            for (let i = 0; i < 60; i++) game.advance({ buttons: 0 });
            const saved = db
              .query<{ save: Uint8Array | null }, [string]>("SELECT save FROM heroes WHERE id=?")
              .get(slot.id)?.save;
            if (!saved) throw new Error("Missing first automatic save");
            expect(hasQuickSave(saved)).toBe(true);
            expect(savedMap(saved, SLOT)).toBe(4105);
            expect(game.hasLog).toBe(false);
            const account = accounts.provision(saved);
            const id = accounts.list(account.id)[0]?.id ?? "";
            const loaded = await Game.open(db, program, id, saved, language);
            for (let i = 0; i < 2000 && !loaded.console.game.party_ready(0); i++)
              loaded.advance({ buttons: i % 60 < 4 ? 1 : 0 });
            expect(loaded.console.game.party_ready(0)).toBe(1);
            expect(progress(loaded.console)).toEqual(progress(game.console));
            // Dismissing a standby adventurer legitimately reduces the roster.
            const standby = 0x020f33d8 + 0x2a04 + 0x2c8c;
            const count = loaded.console.view.getUint8(standby);
            expect(count).toBeGreaterThan(0);
            loaded.console.view.setUint8(standby, count - 1);
            const dismissed = loaded.console.portable(saved);
            expect(dismissed?.[SLOT + 7572]).toBe(count - 1);
          }
        }
      } finally {
        db.close();
      }
    }
  },
  60000,
);

test("skips keep the last held direction without replaying taps", () => {
  const keys = new Controls();
  const press = { type: "input", number: 1, buttons: 1 } as const;
  keys.queue(press);
  keys.release();
  expect(keys.queue(press, true)).toBe(false);
  for (let number = 2; number < 60; number++)
    expect(keys.queue({ ...press, number, buttons: number % 2 }, true)).toBe(true);
  keys.queue({ ...press, number: 60, buttons: 32 }, true);
  expect(keys.number).toBe(0);
  expect(keys.advance().buttons).toBe(32);
  expect(keys.number).toBe(60);
  expect(keys.advance().buttons).toBe(32);
});

test.skipIf(!DQIX_ROM || !DQIX_BASE_SAVE)(
  "automatic saves defer in menus and preserve the log, backup and exact game",
  async () => {
    const db = openDatabase(":memory:");
    try {
      const program = loadProgram(DQIX_ROM);
      const accounts = new Accounts(db);
      const save = readFileSync(DQIX_BASE_SAVE);
      const account = accounts.provision(save);
      const hero = accounts.list(account.id)[0]?.id ?? "";
      const session = await Game.open(db, program, hero, save);
      const latest = () => accounts.hero(account.id, hero)?.save;
      for (let i = 0; i < 3600; i++)
        session.advance({ buttons: i < 330 && i % 60 < 4 ? 1 : i >= 3450 && i < 3454 ? 1024 : 0 });
      expect(session.console.memory[0x01ffd364]).toBe(2);
      const checkpoint = db
        .query<{ checkpoint: number }, [string]>("SELECT checkpoint FROM games WHERE hero=?")
        .get(hero);
      expect(checkpoint?.checkpoint).toBe(900 + (Number.parseInt(hero.slice(0, 6), 16) % 2400));
      expect(latest()).toEqual(new Uint8Array(save));
      session.console.portable = () => {
        throw new WebAssembly.RuntimeError("test writer failure");
      };
      for (let i = 0; i < 120; i++) session.advance({ buttons: i % 60 < 4 ? 2 : 0 });
      expect(latest()).toEqual(new Uint8Array(save));
      const retry = await Game.open(db, program, hero, save);
      expect(retry.frame).toBe(3720);
      expect(Buffer.compare(session.console.state(), retry.console.state())).toBe(0);
      for (let i = 0; i < 120; i++) retry.advance({ buttons: 0 });
      const output = latest();
      if (!output) throw new Error("Missing save");
      expect(hasQuickSave(output)).toBe(true);
      expect(storable(output, save)).toBe(true);
      expect(Buffer.compare(output.subarray(0, SLOT), save.subarray(0, SLOT))).toBe(0);
      const exact = retry.console.state();
      const copy = retry.console.portable(output);
      expect(copy).toBeDefined();
      expect(Buffer.compare(exact, retry.console.state())).toBe(0);
      const reopened = await Game.open(db, program, hero, output);
      expect(Buffer.compare(exact, reopened.console.state())).toBe(0);
      for (let i = 0; i < 3600; i++) reopened.advance({ buttons: 0 });
      const refreshed = latest();
      if (!refreshed) throw new Error("Missing refreshed save");
      expect(Buffer.compare(refreshed, output)).not.toBe(0);
      const row = db
        .query<{ backup: Uint8Array }, [string]>("SELECT backup FROM heroes WHERE id=?")
        .get(hero);
      if (!row) throw new Error("Missing backup");
      expect(Buffer.compare(row.backup, save)).toBe(0);
    } finally {
      db.close();
    }
  },
  20000,
);

test.skipIf(!DQIX_ROM || !DQIX_BASE_SAVE)(
  "a solo-only map cannot remove hidden companions from a download",
  async () => {
    const db = openDatabase(":memory:");
    try {
      const program = loadProgram(DQIX_ROM);
      const save = readFileSync(DQIX_BASE_SAVE);
      for (const slot of [0, SLOT]) {
        save.writeUInt16LE(1, slot + 11476);
        save.writeUInt32LE(crc32(save.subarray(slot + 136, slot + 28644)), slot + 132);
      }
      const accounts = new Accounts(db);
      const { id } = accounts.provision(save);
      const hero = accounts.list(id)[0]?.id ?? "";
      const game = await Game.open(db, program, hero, save);
      for (let i = 0; i < 3600; i++) game.advance({ buttons: i < 330 && i % 60 < 4 ? 1 : 0 });
      expect(game.console.game.party_ready(0)).toBe(1);
      expect(readVitals(game.console)?.members).toHaveLength(1);
      expect(game.console.portable(save)).toBeUndefined();
      // This can be the first download since recruiting the party.
      expect(game.console.portable(null)).toBeUndefined();
      expect(accounts.hero(id, hero)?.save).toEqual(new Uint8Array(save));
    } finally {
      db.close();
    }
  },
  20000,
);

test.skipIf(!DQIX_ROM)(
  "a new Hero can skip the first offering and the descent to Angel Falls after choosing each",
  async () => {
    const db = openDatabase(":memory:");
    try {
      // NPCs can wander across the path. Use the same game clock as the reference run.
      setSystemTime(new Date(1760000000000));
      const program = loadProgram(DQIX_ROM);
      const accounts = new Accounts(db);
      const slot = accounts.create(accounts.provision().id);
      if (!slot) throw new Error("Missing Hero");
      const game = await Game.open(db, program, slot.id, null);
      createHero(game);
      expect(await game.skip("before", () => true)).toBe(true);
      for (let i = 0; i < 4000 && !game.skippable; i++) game.advance({ buttons: i % 8 < 4 ? BUTTONS.a : 0 });
      expect(await game.skip("after", () => true)).toBe(true);

      const encoder = new Encoder(program.art);
      const { up, down, left, right, a } = BUTTONS;
      function hold(buttons: number, frames: number) {
        for (let i = 0; i < frames; i++) {
          game.advance({ buttons });
          encoder.encode(shownBy(game.console, game.frame), [], 0);
        }
      }
      function confirm(times: number) {
        for (let i = 0; i < times; i++) {
          hold(a, 4);
          hold(0, 16);
        }
      }

      function waitingForChoice() {
        const view = game.console.view;
        const message = view.getUint32(0x0210781c, true);
        return message !== 0 && view.getUint32(message + 0x9a0, true) === 6;
      }

      // Take the south stairs, speak to Apus Major and leave by the balcony.
      hold(0, 100);
      hold(left, 78);
      hold(down, 300);
      hold(right, 81);
      hold(up, 240);
      hold(0, 100);
      expect(progress(game.console).place).toBe(4107);
      hold(up, 240);
      hold(0, 40);
      confirm(85);
      hold(down, 120);
      hold(right, 39);
      hold(down, 210);
      hold(0, 20);
      hold(left, 42);
      hold(down, 125);
      hold(0, 100);
      expect(progress(game.console).place).toBe(4101);

      // Climb the outer stairs and ask the guard to let the Hero through.
      hold(left, 110);
      hold(up, 80);
      hold(right, 124);
      hold(up, 200);
      hold(0, 120);
      hold(left, 168);
      hold(up, 95);
      hold(right, 185);
      hold(0, 30);
      hold(right, 34);
      hold(up, 94);
      hold(0, 60);
      hold(left, 130);
      hold(0, 25);
      hold(a, 5);
      hold(0, 150);
      confirm(22);
      hold(0, 10);
      hold(left, 300);
      hold(0, 30);
      expect(progress(game.console).place).toBe(4103);

      // Follow the spiral ramp to the tree. Leave the yes/no decision to the player.
      hold(up, 197);
      hold(right, 180);
      hold(0, 30);
      hold(right, 465);
      hold(0, 70);
      hold(down, 45);
      hold(right, 36);
      hold(up, 350);
      hold(0, 140);
      hold(up, 300);
      hold(0, 40);
      expect(progress(game.console).place).toBe(4104);
      hold(a, 4);
      hold(0, 90);
      expect(waitingForChoice()).toBe(true);
      expect(await game.skip("offering", () => true)).toBe(false);
      hold(a, 4);
      hold(0, 100);
      expect(game.skippable).toBe("offering");
      expect(await game.skip("after", () => true)).toBe(false);
      async function skipAndResume(stage: "offering" | "descent") {
        const watched = game.console.copy();
        for (let i = 0; i < 4000 && !watched.game.party_field_ready(); i++)
          watched.frame({ buttons: i % 20 < 4 ? a : 0 });
        expect(watched.game.party_field_ready()).toBe(1);
        expect(await game.skip(stage, () => true)).toBe(true);
        expect(game.skippable).toBeUndefined();
        expect(progress(game.console)).toEqual(progress(watched));
        const restored = await Game.open(db, program, game.hero, null);
        expect(Buffer.compare(game.console.state(), restored.console.state())).toBe(0);
        const save = restored.console.portable(null);
        if (!save) throw new Error(`Missing Quick Save after ${stage}`);
        const copy = accounts.provision(save);
        const id = accounts.list(copy.id)[0]?.id ?? "";
        const loaded = await Game.open(db, program, id, save);
        for (let i = 0; i < 2000 && !loaded.console.game.party_ready(0); i++)
          loaded.advance({ buttons: i % 60 < 4 ? a : 0 });
        expect(loaded.console.game.party_ready(0)).toBe(1);
        expect(progress(loaded.console)).toEqual(progress(watched));
      }
      await skipAndResume("offering");

      // Return to the throne room. Reporting to Apus Major unlocks the descent.
      hold(down, 420);
      hold(0, 120);
      hold(left, 320);
      hold(up, 60);
      hold(left, 55);
      hold(down, 280);
      hold(right, 245);
      hold(0, 110);
      hold(down, 130);
      hold(left, 240);
      hold(down, 156);
      hold(right, 197);
      hold(down, 66);
      hold(left, 140);
      hold(down, 42);
      hold(right, 130);
      hold(up, 173);
      hold(0, 130);
      expect(progress(game.console).place).toBe(4107);
      hold(left, 40);
      hold(up, 165);
      hold(right, 33);
      hold(up, 119);
      hold(0, 14);
      hold(up, 16);
      hold(0, 20);
      for (let i = 0; i < 1200; i++) {
        if (i > 30 && game.console.game.party_field_ready()) break;
        hold(i % 20 < 4 ? a : 0, 1);
      }

      // Talk to the angel by the pool, then say yes to leaving.
      hold(0, 40);
      hold(down, 320);
      hold(0, 100);
      hold(down, 101);
      hold(left, 83);
      hold(up, 268);
      hold(0, 40);
      hold(right, 79);
      hold(down, 85);
      hold(0, 40);
      hold(down, 80);
      hold(right, 60);
      hold(up, 22);
      hold(a, 4);
      hold(0, 136);
      expect(waitingForChoice()).toBe(true);
      expect(await game.skip("descent", () => true)).toBe(false);
      for (let i = 0; i < 30 && !game.console.game.party_field_ready(); i++) {
        hold(BUTTONS.b, 4);
        hold(0, 16);
      }
      expect(game.console.game.party_field_ready()).toBe(1);
      expect(progress(game.console).place).toBe(4105);
      expect(game.skippable).toBeUndefined();
      hold(0, 60);
      for (let i = 0; i < 20 && !waitingForChoice(); i++) confirm(1);
      hold(0, 60);
      expect(waitingForChoice()).toBe(true);
      hold(a, 4);
      hold(0, 80);
      expect(game.skippable).toBe("descent");
      const fromPool = await finishOpening(game.console, "descent", () => true);
      if (!fromPool) throw new Error("Cannot finish the descent from the pool");
      // The landing scene starts after a map change. A player joining here
      // must still be able to skip without playing the departure twice.
      for (let i = 0; i < 80 && progress(game.console).place === 4105; i++) confirm(1);
      hold(0, 120);
      expect(progress(game.console).place).toBe(1100);
      expect(game.skippable).toBe("descent");
      await skipAndResume("descent");
      expect(progress(game.console)).toEqual(progress(fromPool));
      expect(progress(game.console).place).toBe(1100);
    } finally {
      setSystemTime();
      db.close();
    }
  },
  30000,
);

test("storage uses WAL NORMAL and refuses unversioned or different schemas", () => {
  const root = mkdtempSync(join(tmpdir(), "schema-"));
  try {
    for (const version of [0, 2]) {
      const file = join(root, String(version));
      const db = openDatabase(file);
      expect(db.query("PRAGMA journal_mode").get()).toEqual({ journal_mode: "wal" });
      expect(db.query("PRAGMA synchronous").get()).toEqual({ synchronous: 1 });
      db.exec(`PRAGMA user_version=${version}`);
      db.close();
      expect(() => openDatabase(file)).toThrow("fresh database");
    }
  } finally {
    rmSync(root, { recursive: true });
  }
});

test.skipIf(!DQIX_BASE_SAVE)(
  "a build change falls back to a valid backup and leaves matching games alone",
  () => {
    const db = openDatabase(":memory:");
    try {
      const accounts = new Accounts(db);
      const save = readFileSync(DQIX_BASE_SAVE);
      const { id } = accounts.provision(save);
      const hero = accounts.list(id)[0]?.id;
      const other = accounts.create(id)?.id;
      if (!hero || !other) throw Error("Missing Heroes");
      db.query("UPDATE heroes SET backup=save,save=X'00' WHERE id=?").run(hero);
      db.query("INSERT INTO games VALUES (?,'old',2,0,''),(?,'next',4,0,'')").run(hero, other);
      resetIncompatibleGames(db, "next");
      expect(accounts.hero(id, hero)?.save).toEqual(new Uint8Array(save));
      expect(db.query("SELECT hero,frame FROM games").all()).toEqual([{ hero: other, frame: 4 }]);
    } finally {
      db.close();
    }
  },
);
