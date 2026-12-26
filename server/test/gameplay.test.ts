import { expect, setSystemTime, test } from "bun:test";
import { readFileSync } from "node:fs";
import { ArtReader } from "@dqix/wire/art";
import { Decoder, Encoder } from "@dqix/wire/stream";
import { Accounts, openDatabase } from "../src/accounts.ts";
import { readCollection } from "../src/collection.ts";
import { BUTTONS, loadProgram, type Program } from "../src/console.ts";
import { Game } from "../src/game.ts";
import { shownBy } from "../src/picture.ts";
import { crc32, SLOT, summarize } from "../src/save.ts";
import { readVitals } from "../src/vitals.ts";
import { atGrotto, atRegularGrotto, skillListOpen } from "./grotto.ts";

const { DQIX_ROM = "", DQIX_BASE_SAVE = "" } = process.env;
const { a, b, x, down, up, right, left } = BUTTONS;

function heroData(game: Game) {
  const view = game.console.view;
  const hero = view.getUint32(0x020f33d8 + 8, true);
  return view.getUint32(hero + 0x150, true);
}

function play(program: Program, game: Game, save: Uint8Array) {
  const encoder = new Encoder(program.art);
  const full = new Encoder(program.art);
  const decoder = new Decoder(new ArtReader(program.rom));
  const hold = (count: number, buttons = 0) => {
    for (let i = 0; i < count; i++) {
      game.advance({ buttons });
      const shown = shownBy(game.console, game.frame);
      // Checking only the spans sent would miss a lost write. Compare
      // against a second stream that always scans the whole display.
      const { video, ...untracked } = shown;
      const packet = encoder.encode(shown, [], 0);
      if (!video || Buffer.compare(packet, full.encode(untracked, [], 0)))
        throw new Error(`Incomplete display at frame ${game.frame}`);
      const picture = decoder.decode(packet);
      for (const { address, data } of picture.memory) {
        if (Buffer.compare(data, shown.memory.subarray(address, address + data.length)))
          throw new Error(`Wrong display at ${address.toString(16)} in frame ${game.frame}`);
      }
    }
  };
  function press(...keys: number[]) {
    for (const key of keys) {
      hold(4, key);
      hold(key === a ? 134 : 25);
    }
  }
  function confirm(times: number) {
    for (let i = 0; i < times; i++) {
      hold(4, a);
      hold(16);
    }
  }
  function portable() {
    const bytes = game.console.portable(save);
    if (!bytes) throw new Error("Missing portable save");
    return Buffer.from(bytes);
  }
  for (let i = 0; i < 6; i++) {
    hold(4, a);
    hold(56);
  }
  hold(90);
  const place = shownBy(game.console, game.frame).scene.place;
  if (place === 109 || place === 20041) {
    hold(115, down);
    hold(235);
  }
  expect(game.console.game.party_ready(0)).toBe(1);
  return { hold, press, confirm, portable, game };
}

function postgame(
  name: string,
  run: (session: ReturnType<typeof play>) => void,
  prepare: (base: Buffer) => Uint8Array = (base) => base,
) {
  test.skipIf(!DQIX_ROM || !DQIX_BASE_SAVE)(
    name,
    async () => {
      const db = openDatabase(":memory:");
      try {
        // The reference encounter and the order of its attacks depend on the clock.
        setSystemTime(new Date(1760000000000));
        const program = loadProgram(DQIX_ROM);
        const base = readFileSync(DQIX_BASE_SAVE);
        const save = prepare(base);
        const accounts = new Accounts(db);
        const hero = accounts.list(accounts.provision(save).id)[0]?.id;
        if (!hero) throw new Error("Missing Hero");
        const game = await Game.open(db, program, hero, save);
        run(play(program, game, save));
        const resumed = await Game.open(db, program, hero, save);
        expect(resumed.frame).toBe(game.frame);
        expect(Buffer.compare(resumed.console.state(), game.console.state())).toBe(0);
      } finally {
        setSystemTime();
        db.close();
      }
    },
    60000,
  );
}

postgame(
  "a legacy map leads to a boss, a fallen companion, a level gain and resurrection",
  ({ game, press, hold, confirm }) => {
    const party = () => readVitals(game.console, true)?.members;
    const before = party();
    expect(before).toHaveLength(4);
    press(x, a, down, down, a, a, a, a);
    hold(120);
    hold(36, up);
    hold(100);
    press(a, a, a);
    hold(200);
    expect(shownBy(game.console, game.frame).scene.place).toBe(41101);
    hold(500, up);
    hold(80);
    confirm(60);
    expect(readVitals(game.console)?.battle).toBe(true);
    for (let i = 0; i < 320 && !skillListOpen(game.console); i++) confirm(1);
    expect(skillListOpen(game.console)).toBe(true);
    expect(party()?.[1]?.hp).toBe(0);
    expect(party()?.[2]?.level).toBe((before?.[2]?.level ?? 0) + 1);
    // Close the skill allocation screen, collect the rewards and re-enter.
    press(up, a);
    confirm(1);
    // Closing a 24-row sprite must also leave the eight offscreen rows blank.
    expect(game.console.memory.subarray(0x0600e800, 0x0600f000).some(Boolean)).toBe(false);
    confirm(74);
    expect(readVitals(game.console)?.battle).toBe(false);
    expect(game.console.game.party_ready(0)).toBe(1);
    press(x, right, a, a, right, a, down, a, a, a, a, b, b, b, b);
    hold(100);
    expect(party()?.[1]?.hp).toBeGreaterThan(0);
    expect(party()?.[0]?.mp).toBe((before?.[0]?.mp ?? 0) - 12);
  },
  atGrotto,
);

postgame(
  "skill award, equipment, item exchange and vocation change survive a save",
  ({ press, hold, portable, game }) => {
    const initial = portable();
    const slot = initial.subarray(SLOT);
    press(x, right, down, down, a, down, down, a, a, right, right, right, up, a, a, a, a, a, b, b, b, b);
    hold(100);
    press(b, b);
    const skills = portable();
    expect(skills[SLOT + 380]).toBe(slot.readUInt8(380) - 3);
    expect(skills[SLOT + 386]).toBe(slot.readUInt8(386) + 3);
    expect(readCollection(skills)?.tallies.accolades.have).toBe(
      (readCollection(initial)?.tallies.accolades.have ?? 0) + 1,
    );

    const weapon = () => game.console.view.getUint16(heroData(game) + 0x496, true);
    const equipped = weapon();
    press(x, down, a, a, a, down, a, a, b, b, b, b);
    hold(60);
    expect(weapon()).not.toBe(equipped);
    expect(portable().readUInt16LE(SLOT + 8238)).toBe(equipped);

    // Swap the first carried items of the Hero and the next companion.
    press(x, a, a, a, a, down, a, down, a, a, a, b, b, b, b, b, b);
    hold(100);
    const carried = portable().subarray(SLOT);
    expect(carried.readUInt16LE(7578)).toBe(slot.readUInt16LE(7596));
    expect(carried.readUInt16LE(7596)).toBe(slot.readUInt16LE(7578));

    // Change to Warrior through the field ability, then dismiss the results.
    press(x, right, a, a, right, right, a);
    hold(150);
    for (let i = 0; i < 8; i++) press(a);
    hold(600);
    press(a, a, a, b, b, b);
    hold(200);
    expect(readVitals(game.console)?.members[0]?.vocation).toBe(1);
    expect(summarize(portable())?.vocation).toBe(1);
  },
);

postgame(
  "alchemy consumes two herbs and adds one medicine before a companion leaves and rejoins",
  ({ game, press, hold, portable }) => {
    const initial = portable().subarray(SLOT);
    const members = () => readVitals(game.console, true)?.members.map((m) => m.name) ?? [];
    const before = members();
    expect(before).toHaveLength(4);

    hold(23, right);
    hold(130, up);
    press(a, a, a, up, a, a, a, a, a, a);
    hold(240);
    press(a, a, a, b, b, b, b, b, b);
    hold(300);
    press(a);
    hold(180);
    const brewed = portable().subarray(SLOT);
    expect(brewed.readUInt8(8019)).toBe(initial.readUInt8(8019) - 2);
    expect(brewed.readUInt8(8056)).toBe(initial.readUInt8(8056) + 1);
    expect(brewed.readUInt32LE(15016)).toBe(initial.readUInt32LE(15016) + 1);

    hold(47, left);
    hold(25, up);
    press(a, a, a, down, a, a, a, a, a);
    expect(members()).toEqual(before.filter((_, i) => i !== 1));
    press(a, a, a, a, a, b, b, b, b);
    hold(250);
    press(a);
    hold(180);
    const [friend] = before.splice(1, 1);
    if (!friend) throw new Error("Missing companion");
    expect(members()).toEqual([...before, friend]);
    expect(portable()[SLOT + 7577]).toBe(4);
  },
  (base) => {
    for (const slot of [0, SLOT]) {
      base.writeUInt16LE(50101, slot + 11476);
      base.writeUInt32LE(crc32(base.subarray(slot + 136, slot + 28644)), slot + 132);
    }
    return base;
  },
);

postgame(
  "paging the quest log preserves progress across Zoom and Vanish",
  ({ game, press, hold, portable }) => {
    const initial = portable();
    const mp = readVitals(game.console)?.members[0]?.mp;
    press(x, right, down, a, down, down, down, down, down, a);
    expect(shownBy(game.console, game.frame).scene.overlays[0]).toBe(4);
    press(right, right, right, right, right, right);
    for (let i = 0; i < 3; i++) {
      press(b);
      hold(150);
    }
    press(x, right, a, a, a, a, a, a);
    hold(400);
    expect(shownBy(game.console, game.frame).scene.place).toBe(20001);
    const vanished = () => game.console.view.getUint8(heroData(game) + 0x56c);
    expect(vanished()).toBe(0);
    press(x, right, a, a, right, right, down, a, a, a, b, b, b, b);
    hold(150);
    expect(vanished()).toBe(1);
    expect(readVitals(game.console)?.members[0]?.mp).toBe((mp ?? 0) - 3);
    const end = portable();
    expect(summarize(end)?.map).toBe(20001);
    expect(readCollection(end)?.tallies.quests).toEqual(readCollection(initial)?.tallies.quests);
  },
);

postgame(
  "a regular map reveals new parts of the generated floor as the party walks",
  ({ game, press, hold }) => {
    press(x, a, down, down, a, down, a, a, a);
    hold(150);
    press(a);
    hold(23, up);
    hold(100);
    press(a, a, a);
    hold(200);
    expect(shownBy(game.console, game.frame).scene.place).toBe(40001);
    // One bit for each explored cell of the first floor.
    const explored = () => game.console.memory.slice(0x020f33d8 + 0x6fcc, 0x020f33d8 + 0x6fcc + 32);
    const start = explored();
    hold(90, down);
    hold(180, right);
    hold(80);
    hold(190, up);
    hold(120);
    expect(explored()).not.toEqual(start);
    expect(game.console.game.party_ready(0)).toBe(1);
  },
  atRegularGrotto,
);
