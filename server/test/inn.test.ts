import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ArtReader } from "@dqix/wire/art";
import { packPicture, unpackPicture } from "@dqix/wire/picture";
import { Decoder, Encoder } from "@dqix/wire/stream";
import { Geometry } from "../../client/src/render/geometry.ts";
import { Accounts, openDatabase } from "../src/accounts.ts";
import { BUTTONS, Console, loadProgram, type Program } from "../src/console.ts";
import { Game } from "../src/game.ts";
import { shownBy, takePicture } from "../src/picture.ts";

const { DQIX_ROM = "", DQIX_PARTY_SAVES = "" } = process.env;
const withInn = test.skipIf(!DQIX_ROM || !DQIX_PARTY_SAVES);
const save = (index: number) => readFileSync(join(DQIX_PARTY_SAVES, `${index}.sav`));
const idle = { buttons: 0 };
function boot(program: Program, save: Uint8Array) {
  const c = new Console(program, { save, bootTime: 1760000000 });
  for (let i = 0; i < 2000 && !c.guestbook; i++) c.frame({ buttons: i >= 600 && i % 200 < 5 ? 1 : 0 });
  expect(c.guestbook).toBeGreaterThan(0);
  return c;
}
function stats(c: Console, book = c.guestbook) {
  const read = (at: number) => c.view.getUint32(at, true);
  return [read(book + 0x1b34), read(book + 0x1b38), (read(0x020f33d8 + 0x7550) >>> 9) & 16383];
}

withInn(
  "a real guest, with or without a cleared map, survives a portable save",
  () => {
    const program = loadProgram(DQIX_ROM);
    const a = boot(program, save(1)),
      b = boot(program, save(2));
    const card = { player: b, greeting: true };
    const book = a.guestbook;
    const before = a.state();
    expect(a.canvass({ player: a, greeting: true })).toBe(false);
    expect(a.state()).toEqual(before);
    const profile = 0x020f33d8 + 0x569c;
    b.view.setUint32(profile, 0x91000000 | 1999 | (4 << 12) | (19 << 16), true);
    b.memory.set([18, 19, 255, 8, 0, 20, 21, 22], profile + 8);
    expect(b.greeting).toBe("AB 0");
    const source = b.state();
    const map = 0x020f98ce;
    let first = map;
    while (first < map + 99 * 28 && (b.view.getUint8(first) & 7) !== 4) first += 28;
    expect(first).toBeLessThan(map + 99 * 28);
    expect(a.canvass(card)).toBe(true);
    expect(b.state()).toEqual(source);
    expect(stats(a)).toEqual([1, 1, 1]);
    expect(a.memory.slice(book + 20, book + 26)).toEqual(b.playerId.slice());
    expect(a.view.getUint8(book + 11) >>> 7).toBe(1);
    expect(a.view.getUint8(book + 80) & 0x27).toBe(1);
    expect(a.memory.slice(book + 81, book + 108)).toEqual(b.memory.slice(first + 1, first + 28));
    expect(a.view.getUint32(book + 108, true) & 0x901fffff).toBe(2000 | (1 << 12) | (1 << 16));
    expect(a.view.getUint32(book + 112, true) & 0x7ffff).toBe(511 | (300 << 9));
    expect(a.memory.slice(book + 116, book + 124)).toEqual(new Uint8Array([18, 19, 255, 8, 0, 0, 0, 0]));
    const registered = a.state();
    expect(a.canvass(card)).toBe(false);
    expect(a.state()).toEqual(registered);
    const portable = a.portable(save(1));
    if (!portable) throw new Error("Missing export");
    const restored = boot(program, portable);
    expect(stats(restored)).toEqual([1, 1, 1]);
    expect(restored.memory.slice(book, book + 232)).toEqual(a.memory.slice(book, book + 232));
    expect(restored.canvass(card)).toBe(false);
    a.restore(before);
    b.memory.copyWithin(map, first, first + 28);
    b.memory[map - 2] = 1;
    b.memory[map + 21] = 0;
    expect(a.canvass(card)).toBe(true);
    expect(a.view.getUint8(book + 11) >>> 7).toBe(0);
    a.restore(before);
    b.memory.copyWithin(map + 28, first, first + 28);
    b.memory[map + 28 + 21] = 42;
    b.memory[map - 2] = 2;
    expect(a.canvass(card)).toBe(true);
    expect(a.view.getUint8(book + 80 + 21)).toBe(42);
    a.restore(before);
    b.memory[map - 2] = 0;
    a.view.setUint32(book + 0x1b38, 30, true);
    expect(a.canvass(card)).toBe(false);
    a.restore(before);
    expect(a.canvass({ ...card, greeting: false })).toBe(true);
    expect(a.view.getUint8(book + 11) >>> 7).toBe(0);
    expect(a.memory.slice(book + 116, book + 232).some(Boolean)).toBe(false);
  },
  15000,
);

withInn(
  "an inn exchange commits with the frame, rolls back on failure, and stays dismissed",
  async () => {
    const program = loadProgram(DQIX_ROM);
    const db = openDatabase(":memory:");
    try {
      const accounts = new Accounts(db);
      const s = save(1);
      const { id } = accounts.provision(s);
      const hero = accounts.list(id)[0]?.id ?? "";
      const open = () => Game.open(db, program, hero, s);
      let game = await open();
      for (let i = 0; i < 2000 && !game.console.guestbook; i++) game.advance({ buttons: i % 60 < 4 ? 1 : 0 });
      const book = game.console.guestbook;
      expect(book).toBeGreaterThan(0);
      const guests = [{ player: boot(program, save(2)), greeting: true }];
      const count = () => db.query("SELECT * FROM canvassed").all().length;
      db.exec(
        "CREATE TRIGGER fail BEFORE UPDATE OF checkpoint ON games BEGIN SELECT RAISE(ABORT,'disk error'); END",
      );
      expect(() => game.advance(idle, guests)).toThrow("disk error");
      db.exec("DROP TRIGGER fail");
      expect(count()).toBe(0);
      game = await open();
      expect(stats(game.console)).toEqual([0, 0, 0]);
      game.advance(idle, guests);
      expect(count()).toBe(1);
      for (let i = 0; i < 120; i++) game.advance(idle);
      const state = game.console.state();
      game = await open();
      expect(game.console.state()).toEqual(state);
      expect(stats(game.console)).toEqual([1, 1, 1]);
      // Same effect on occupancy and ID as Erinn sending the guest home.
      game.console.memory.fill(0, book, book + 232);
      game.console.view.setUint32(book + 0x1b38, 0, true);
      game.checkpoint();
      game = await open();
      game.advance(idle, guests);
      expect(stats(game.console)).toEqual([1, 0, 1]);
    } finally {
      db.close();
    }
  },
  15000,
);

withInn(
  "Erinn's guestbook can reconnect over the inn and release its background on exit",
  async () => {
    const program = loadProgram(DQIX_ROM);
    const db = openDatabase(":memory:");
    try {
      const accounts = new Accounts(db);
      const s = save(1);
      const { id } = accounts.provision(s);
      const hero = accounts.list(id)[0]?.id ?? "";
      const open = () => Game.open(db, program, hero, s);
      let game = await open();
      for (let i = 0; i < 2000 && !game.console.guestbook; i++) game.advance({ buttons: i % 60 < 4 ? 1 : 0 });
      game.advance(idle, [{ player: boot(program, save(2)), greeting: true }]);
      for (let f = 0; f < 360; f++) {
        const buttons =
          f < 40
            ? 64
            : [60, 120, 240].some((x) => f >= x && f < x + 4)
              ? 1
              : [180, 210].some((x) => f >= x && f < x + 4)
                ? 128
                : 0;
        game.advance({ buttons });
      }
      expect(game.background()?.scene.place).toBe(50101);
      const before = game.console.state();
      game = await open();
      expect(game.console.state()).toEqual(before);
      expect(game.background()?.scene.place).toBe(50101);
      for (let i = 0; i < 600 && !game.console.guestbook; i++) game.advance({ buttons: i % 24 < 4 ? 2 : 0 });
      expect(game.console.guestbook).toBeGreaterThan(0);
      expect(game.background()).toBeNull();
    } finally {
      db.close();
    }
  },
  15000,
);

withInn(
  "a carried-over guest cannot return after dismissal, even with no previous server history",
  async () => {
    const p = loadProgram(DQIX_ROM);
    const a = boot(p, save(1)),
      b = boot(p, save(2));
    const card = { player: b, greeting: true };
    expect(a.canvass(card)).toBe(true);
    const portable = a.portable(save(1));
    if (!portable) throw new Error("Missing export");
    const db = openDatabase(":memory:");
    try {
      const accounts = new Accounts(db);
      const { id } = accounts.provision(portable);
      const hero = accounts.list(id)[0]?.id ?? "";
      const open = () => Game.open(db, p, hero, portable);
      let game = await open();
      for (let i = 0; i < 2000 && !game.console.guestbook; i++) game.advance({ buttons: i % 60 < 4 ? 1 : 0 });
      expect(stats(game.console)).toEqual([1, 1, 1]);
      const book = game.console.guestbook;
      game.console.memory.fill(0, book, book + 232);
      game.console.view.setUint32(book + 0x1b38, 0, true);
      game.checkpoint();
      game = await open();
      game.advance(idle, [card]);
      expect(stats(game.console)).toEqual([1, 0, 1]);
    } finally {
      db.close();
    }
  },
  15000,
);

withInn(
  "occupied slots and guest numbers must agree before the game can choose a bed",
  () => {
    const p = loadProgram(DQIX_ROM);
    const a = boot(p, save(1)),
      b = boot(p, save(2));
    for (let i = 1; i <= 30; i++) {
      b.playerId[0] = i;
      expect(a.canvass({ player: b, greeting: true })).toBe(true);
    }
    expect(stats(a)).toEqual([30, 30, 30]);
    b.playerId[0] = 31;
    const book = a.guestbook;
    a.view.setUint32(book + 0x1b38, 29, true);
    const inconsistent = a.state();
    expect(a.canvass({ player: b, greeting: true })).toBe(false);
    expect(a.state()).toEqual(inconsistent);
    a.view.setUint32(book + 16, 2, true);
    expect(a.canvass({ player: b, greeting: true })).toBe(false);
  },
  15000,
);

withInn(
  "the lounge keeps six guest models across reconnects and frees their slots at every expansion",
  () => {
    const program = loadProgram(DQIX_ROM);
    const c = boot(program, save(1)),
      other = boot(program, save(2));
    const book = c.guestbook;
    for (let i = 0; i < 30; i++) {
      other.playerId[0] = 50 + i;
      expect(c.canvass({ player: other, greeting: true })).toBe(true);
    }
    expect(stats(c, book)).toEqual([30, 30, 30]);
    const level = () => c.view.getUint32(book + 0x1b3c, true);
    expect(level()).toBe(1);
    const encoder = new Encoder(program.art),
      decoder = new Decoder(new ArtReader(program.rom));
    let frame = 0;
    function walk(buttons: number) {
      for (let i = 0; i < 590; i++) {
        c.frame({ buttons: i < 90 ? buttons : 0 });
        frame++;
      }
      return decoder.decode(encoder.encode(shownBy(c, frame), [], 0));
    }
    for (let stage = 1; stage <= 6; stage++) {
      const lounge = walk(BUTTONS.left);
      expect(lounge.guests.length).toBe(6);
      expect(
        lounge.guests.every(
          (m) => m.drawing.length > 0 && new Geometry().run(m).meshes.some(Boolean) && m.textures.length > 0,
        ),
      ).toBe(true);
      if (stage === 1) {
        const same = decoder.decode(encoder.encode(shownBy(c, frame), [], 0));
        expect(same.guests[0]).toBe(lounge.guests[0]);
        const resumed = new Console(program, { bootTime: 1760000000 });
        resumed.restore(c.state());
        const background = unpackPicture(packPicture(takePicture(resumed)));
        const rejoined = new Decoder(new ArtReader(program.rom)).decode(
          new Encoder(program.art).background(background),
        );
        expect(rejoined.guests).toEqual(lounge.guests);
        expect(decoder.readGuests(background.guestModels ?? [])).toEqual(lounge.guests);
        expect(rejoined.drawing).toEqual(lounge.drawing);
      }
      const lobby = walk(BUTTONS.right);
      expect(lobby.guests.length).toBe(0);
      expect(level()).toBe(Math.min(6, stage + 1));
      expect(stats(c, book)).toEqual([30, 30, 30]);
    }
  },
  30000,
);
