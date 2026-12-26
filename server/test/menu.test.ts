import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ArtReader } from "@dqix/wire/art";
import { COMMANDS, DRAW_GLYPH } from "@dqix/wire/commands";
import { REGIONS } from "@dqix/wire/picture";
import { Decoder, decodeDrawing, Encoder } from "@dqix/wire/stream";
import { Accounts, openDatabase } from "../src/accounts.ts";
import { BUTTONS, loadProgram } from "../src/console.ts";
import { Game } from "../src/game.ts";
import { shownBy } from "../src/picture.ts";

const { DQIX_ROM = "", DQIX_BASE_SAVE = "", DQIX_PARTY_SAVES = "" } = process.env;
test.skipIf(!DQIX_ROM || !DQIX_PARTY_SAVES)(
  "overworld menus keep the field across reconnect and clear it on return",
  async () => {
    const db = openDatabase(":memory:");
    try {
      const program = loadProgram(DQIX_ROM);
      const save = readFileSync(join(DQIX_PARTY_SAVES, "f0.sav"));
      const accounts = new Accounts(db);
      const { id } = accounts.provision(save);
      const hero = accounts.list(id)[0]?.id;
      if (!hero) throw new Error("Missing Hero");
      const open = () => Game.open(db, program, hero, save);
      let game = await open();
      for (let i = 0; i < 2000 && !game.console.game.party_ready(0); i++)
        game.advance({ buttons: i % 60 < 4 ? BUTTONS.a : 0 });
      const press = (buttons: number) => {
        for (let i = 0; i < 90; i++) game.advance({ buttons: i < 4 ? buttons : 0 });
      };
      press(0);
      press(BUTTONS.x);
      press(BUTTONS.down);
      press(BUTTONS.a);
      game = await open();
      expect(shownBy(game.console, game.frame).scene.overlays[0]).toBe(5);
      expect(game.background()?.scene.place).toBe(20002);
      press(BUTTONS.b);
      expect(game.console.game.party_ready(0)).toBe(1);
      expect(game.background()).toBeNull();
    } finally {
      db.close();
    }
  },
  20000,
);

test.skipIf(!DQIX_ROM || !DQIX_BASE_SAVE)(
  "reconnect in Equip restores the field behind both pages",
  async () => {
    const db = openDatabase(":memory:");
    try {
      const program = loadProgram(DQIX_ROM);
      const save = readFileSync(DQIX_BASE_SAVE);
      const accounts = new Accounts(db);
      const { id } = accounts.provision(save);
      const hero = accounts.list(id)[0]?.id ?? "";
      let game = await Game.open(db, program, hero, save);
      // Include the transitional menu graphics that have already disappeared
      // by the time the player reconnects on the equipment screen.
      let live = new Encoder(program.art);
      let decoder: Decoder | undefined;
      let displayed: Uint32Array | undefined;
      const through = (end: number, buttons = 0, touch?: { x: number; y: number }) => {
        while (game.frame < end) {
          game.advance({ buttons, touch });
          if (game.frame >= 795) {
            const packet = live.encode(shownBy(game.console, game.frame), [], 0);
            displayed = decoder?.decode(packet).drawing;
          }
        }
      };
      const tap = (frame: number, buttons: number) => {
        through(frame);
        through(frame + 4, buttons);
      };
      for (let i = 0; i < 330; i += 60) tap(i, BUTTONS.a);
      through(450);
      through(565, BUTTONS.down);
      tap(800, BUTTONS.x);
      tap(850, BUTTONS.down);
      tap(900, BUTTONS.a);
      tap(955, BUTTONS.a);
      through(1100);
      const state = game.console.state();
      game = await Game.open(db, program, hero, save);
      const background = game.background();
      if (!background) throw new Error("Missing field");
      expect(background.scene.place).toBe(100);
      live = new Encoder(program.art);
      decoder = new Decoder(new ArtReader(program.rom));
      const field = decoder.decode(live.background(background));
      expect(field.frame).toBe(0);
      expect(field.input).toBe(0);
      expect(field.sound).toEqual([]);
      expect(field.drawing.length).toBeGreaterThan(0);
      expect(Buffer.compare(game.console.state(), state)).toBe(0);
      game.advance({ buttons: 0 });
      const shown = shownBy(game.console, game.frame);
      const menu = decoder.decode(live.encode(shown, [], 0));
      expect(menu.scene.overlays[0]).toBe(5);
      expect(menu.frame).toBe(1101);
      displayed = menu.drawing;
      for (const [start, size] of REGIONS) {
        const region = new Uint8Array(size);
        for (const picture of [field, menu])
          for (const { address, data } of picture.memory)
            if (address >= start && address < start + size) region.set(data, address - start);
        expect(Buffer.compare(region, shown.memory.subarray(start, start + size))).toBe(0);
      }
      // The server selects and colours the row. The browser builds the
      // letters for that choice, including the single-row item view.
      function highlight() {
        const raw = shownBy(game.console, game.frame).drawing;
        const { drawing, commands } = decodeDrawing(raw);
        expect(displayed).toEqual(drawing);
        const first = commands.find(
          ({ at, kind }) => kind === COMMANDS[DRAW_GLYPH] && raw[at + 6] === 0xf0a,
        )?.at;
        return first === undefined ? undefined : raw[first + 2];
      }
      expect(highlight()).toBe(6);
      tap(1120, BUTTONS.down);
      through(1170);
      expect(highlight()).toBe(30);
      through(1176, 0, { x: 196, y: 85 });
      through(1240);
      expect(highlight()).toBe(28);
      tap(1240, BUTTONS.b);
      through(1310);
      expect(highlight()).toBe(78);
      tap(1310, BUTTONS.b);
      through(1380);
      expect(game.background()).toBeNull();
    } finally {
      db.close();
    }
  },
  20000,
);

test.skipIf(!DQIX_ROM || !DQIX_BASE_SAVE)(
  "field menu transitions and all six Battle Records branches use local artwork",
  async () => {
    const db = openDatabase(":memory:");
    try {
      const program = loadProgram(DQIX_ROM);
      const save = readFileSync(DQIX_BASE_SAVE);
      const accounts = new Accounts(db);
      const { id } = accounts.provision(save);
      const hero = accounts.list(id)[0]?.id ?? "";
      const game = (await Game.open(db, program, hero, save)).console;
      const { a, b, x, down, right } = BUTTONS;
      let frame = 0;
      let encoder = new Encoder(program.art);
      let decoder = new Decoder(new ArtReader(program.rom));
      function advance(count: number, buttons = 0) {
        for (let i = 0; i < count; ++i) {
          game.frame({ buttons });
          const shown = shownBy(game, ++frame);
          const picture = decoder.decode(encoder.encode(shown, [], 0));
          for (const { address, data } of picture.memory) {
            if (Buffer.compare(data, shown.memory.subarray(address, address + data.length)) !== 0)
              throw new Error(`Wrong menu graphics at ${address.toString(16)} in frame ${frame}`);
          }
        }
      }
      function press(button: number, length: number) {
        advance(5, button);
        advance(length - 5);
      }
      for (let i = 0; i < 330; i += 60) press(a, 60);
      advance(90);
      advance(115, down);
      advance(235);
      press(x, 50);
      const menu = game.state();
      function check(buttons: number[], overlay: number) {
        game.restore(menu);
        encoder = new Encoder(program.art);
        decoder = new Decoder(new ArtReader(program.rom));
        advance(2);
        for (const button of buttons) press(button, button === a ? 138 : 27);
        expect(shownBy(game, frame).scene.overlays[0]).toBe(overlay);
      }
      check([a, a, a, down, down, b, b, down, down, down, down, a, down, down, down], 2);
      check([a, down, a, down, down], 2);
      check([a, down, down, a, down, down, a], 4);
      check([down, a, a, a, down, b, down, a, down], 5);
      check([down, down, a, a, right, right, a, down, down], 4);
      check([right, a, a, down, down, a], 2);
      check([right, down, down, a, down, down], 2);
      const records = [right, down, a];
      check(records, 3);
      for (const [index, overlay] of [3, 4, 4, 6, 4, 4].entries()) {
        check([...records, ...Array<number>(index).fill(down), a, a, down, down, a, right, right], overlay);
      }
    } finally {
      db.close();
    }
  },
  60000,
);
