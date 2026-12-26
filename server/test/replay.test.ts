import { expect, setSystemTime, test } from "bun:test";
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { Readable } from "node:stream";
import { Accounts, openDatabase } from "../src/accounts.ts";
import { BUTTONS, Console, type Input, loadProgram, type Program } from "../src/console.ts";
import { Game } from "../src/game.ts";
import { hasQuickSave } from "../src/save.ts";
import { opening } from "../src/scene.ts";
import { readVitals } from "../src/vitals.ts";
import { bootTime, readMovie, referenceMovie } from "./replay.ts";

const header = [
  "version 1",
  "romSerial NTR-YDQE-USA",
  "firmLanguage 1",
  "rtcStartNew 2009-JAN-01 00:00:00:000",
  "",
].join("\r\n");

test("DSM preserves simultaneous keys, touch, release and frame boundaries", async () => {
  const source = Readable.from([header, "|0|R..UT..A.X...255 19", "1 1|\r\n|0|.LD..SB.Y.WE.002 007 0|"]);
  const frames: Input[] = [];
  for await (const input of readMovie(source)) frames.push(input);
  const { right, left, down, up, select, start, b, a, y, x, l, r } = BUTTONS;
  expect(frames).toEqual([
    { buttons: right | up | select | a | x, touch: { x: 255, y: 191 } },
    { buttons: left | down | start | b | y | l | r, touch: undefined },
  ]);
});

test("DSM rejects incompatible startup, commands, lid, invalid pen coordinates and broken rows", async () => {
  const row = "|0|R..UT..A.X...255 191 1|";
  for (const text of [
    header,
    header.replace("USA", "JPN") + row,
    header.replace("2009", "2010") + row,
    `${header}savestate 1\n${row}`,
    header + row.replace("|0|", "|2|"),
    header + row.replace(".255", "G255"),
    header + row.replace("R", "X"),
    header + row.replace("255", "256"),
    header + row.replace("191", "192"),
    header + row.slice(0, -1),
  ])
    await expect(readMovie(Readable.from([text])).next()).rejects.toThrow("DSM");
});

const { DQIX_ROM = "", DQIX_MOVIE_INPUT = "", DQIX_BUILD } = process.env;
const normal = resolve(import.meta.dir, "../../game/build");
const checked = join(normal, "checked");
const crossBuild = resolve(DQIX_BUILD ?? normal) === normal && existsSync(join(checked, "game.wasm"));

const place = (c: Console) => c.view.getUint16(0x020fb3f0, true);

// Start at power-on, without Game.open's automatic title controls.
async function firstField(program: Program, path: string) {
  const options = { bootTime, language: 1 } as const;
  const c = new Console(program, options);
  const repeat = new Console(program, options);
  const movie = referenceMovie(path);
  let frame = 0;
  const maps: number[] = [];
  async function next() {
    const row = await movie.next();
    if (row.done) throw new Error(`Movie ended after frame ${frame}`);
    frame++;
    return tick(row.value);
  }
  function tick(input: Input) {
    c.frame(input);
    const map = place(c);
    if (map && map !== maps.at(-1)) maps.push(map);
    return input;
  }
  try {
    let created = false;
    let before = false;
    while (frame < 12000 && !readVitals(c, true)?.battle) {
      repeat.frame(await next());
      created ||= c.memory[0x01ffd366] === 21;
      before ||= opening(c) === "before";
    }
    expect(created).toBe(true);
    expect(before).toBe(true);
    expect(readVitals(c, true)?.battle).toBe(true);
    expect(Buffer.compare(c.state(), repeat.state())).toBe(0);
    expect(c.portable(null) === undefined).toBe(true);

    // Match the timer seed recorded in DeSmuME at the start of this battle.
    const word = (at: number) => c.view.getUint32(at, true);
    const manager = word(word(0x020f33d8) + 0x3718);
    const scene = word(manager + 0x6ac);
    c.view.setUint32(word(manager + 0x6b0), 87779082, true);
    c.view.setUint32(scene + 0x6e40, 87779082, true);
    const replay = c.copy();
    const idle = c.copy();
    let after = false;
    let rewardTicks = 0;
    for (let i = 1; i <= 2400; i++) {
      // The DS camera reads leftover stack words for displacement. Zeroing
      // them in DeSmuME reproduces our later results prompt and extra drop.
      // Pause the movie for that prompt and the two extra confirmations.
      const status = word(word(0x0210781c) + 0x9a0);
      if (frame === 11840 && status !== 3) replay.frame(tick({ buttons: 0 }));
      else if (frame === 12055 && word(scene + 0xeac) === 13) {
        replay.frame(tick({ buttons: rewardTicks++ % 8 < 3 ? BUTTONS.a : 0 }));
      } else replay.frame(await next());
      idle.frame({ buttons: 0 });
      after ||= opening(c) === "after";
      if (i % 120 === 0)
        expect(Buffer.compare(c.state(), replay.state()), `Replay at frame ${frame}`).toBe(0);
    }
    expect(rewardTicks).toBeGreaterThan(0);
    expect(after).toBe(true);
    expect(readVitals(idle, true)?.battle).toBe(true);
    expect(Buffer.compare(c.state(), idle.state())).not.toBe(0);
    while (frame < 20000 && !c.game.party_field_ready()) await next();
    expect(c.game.party_field_ready()).toBe(1);
    // Independent DeSmuME 0.9.11 playback of this recording takes the
    // same route, with different wait times at the dialogue prompts.
    expect(maps).toEqual([6405, 1112, 20101, 4100, 4101, 4105]);
    const hero = readVitals(c, true)?.members.find((member) => member.hero);
    expect([hero?.hp, hero?.mp]).toEqual([19, 6]);
    for (let i = 0; i < 20; i++) c.frame({ buttons: 0 });
    return c;
  } finally {
    await movie.return(undefined);
  }
}

// Compare durable fields, never suspended memory across builds.
function progress(c: Console) {
  const state = 0x020f33d8;
  const party = state + 0x2a04;
  const word = (at: number) => c.view.getUint32(at, true);
  const hero = word(state + 0x3ac);
  const object = word(state + 8 + 4 * hero);
  const bytes = (at: number, length: number) => c.memory.slice(at, at + length);
  return {
    map: place(c),
    position: bytes(object + 0x44, 12),
    story: bytes(state + 0x5cb0, 16),
    flags: bytes(0x02108844, 0x333),
    stats: Array.from({ length: 4 }, (_, i) => state + 0x474 + i * 0x964)
      .filter((at) => c.view.getUint16(at + 0x568, true) === hero)
      .map((at) => bytes(at, 0x94)),
    items: bytes(party + 0xc, 0x1c8),
    gear: bytes(party + 0x1d4, 0xbd0),
    gold: bytes(party + 0xf68, 8),
    vitals: readVitals(c),
  };
}

async function reload(program: Program, save: Uint8Array, expected: ReturnType<typeof progress>) {
  const db = openDatabase(":memory:");
  try {
    const accounts = new Accounts(db);
    const hero = accounts.list(accounts.provision(save).id)[0];
    if (!hero) throw new Error("Missing imported Hero");
    const game = await Game.open(db, program, hero.id, save, 1);
    for (let i = 0; i < 2000 && !game.console.game.party_ready(0); i++)
      game.advance({ buttons: i % 60 < 4 ? BUTTONS.a : 0 });
    expect(game.console.game.party_ready(0)).toBe(1);
    const actual = progress(game.console);
    for (const key of Object.keys(expected) as (keyof typeof expected)[])
      expect(Bun.deepEquals(expected[key], actual[key]), `Reloaded ${key}`).toBe(true);

    // From here use the first stairs from session.test, independent of the movie.
    function hold(buttons: number, count: number) {
      for (let i = 0; i < count; i++) game.advance({ buttons });
    }
    hold(0, 100);
    hold(BUTTONS.left, 78);
    hold(BUTTONS.down, 300);
    hold(BUTTONS.right, 81);
    hold(BUTTONS.up, 240);
    hold(0, 100);
    expect(place(game.console)).toBe(4107);
    expect(game.console.game.party_field_ready()).toBe(1);
  } finally {
    db.close();
  }
}

test.skipIf(!DQIX_MOVIE_INPUT)(
  `US opening movie repeats, diverges without controls and resumes from Quick Save${crossBuild ? " on normal and checked builds" : ""}`,
  async () => {
    if (!DQIX_ROM) throw new Error("DQIX_MOVIE_INPUT requires DQIX_ROM");
    const program = loadProgram(DQIX_ROM, "");
    const field = await firstField(program, DQIX_MOVIE_INPUT);
    const save = field.portable(null);
    if (!save || !hasQuickSave(save)) throw new Error("Missing field Quick Save");
    const expected = progress(field);
    expect(expected.stats.length).toBe(1);
    expect(expected.vitals?.battle).toBe(false);
    setSystemTime(new Date(bootTime * 1000));
    try {
      await reload(program, save, expected);
      if (crossBuild) {
        const target = loadProgram(DQIX_ROM, "", checked);
        expect(target.version).not.toBe(program.version);
        await reload(target, save, expected);
      }
    } finally {
      setSystemTime();
    }
  },
  120000,
);
