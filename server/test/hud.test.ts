import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { FlatChip } from "../../client/src/render/flat.ts";
import { readGlyphs } from "../../client/src/render/fonts.ts";
import { Fonts } from "../../client/src/render/letters.ts";
import { Memory } from "../../client/src/render/memory.ts";
import { BUTTONS, Console, loadProgram } from "../src/console.ts";
import { takePicture } from "../src/picture.ts";
import { summarize } from "../src/save.ts";

const { DQIX_ROM = "", DQIX_BASE_SAVE = "" } = process.env;

test.skipIf(!DQIX_ROM || !DQIX_BASE_SAVE)("X menu and Everyday Items show the saved gold and level", () => {
  const program = loadProgram(DQIX_ROM);
  const save = readFileSync(DQIX_BASE_SAVE);
  const gold = save.readUInt32LE(11448); // Gold carried in the church save, excluding the bank.
  const level = summarize(save)?.level;
  const game = new Console(program, { bootTime: 1760000000, save });
  const frames = (count: number, buttons = 0) => {
    for (let i = 0; i < count; i++) game.frame({ buttons });
  };
  const press = (button: number, count: number) => {
    frames(5, button);
    frames(count - 5);
  };

  // Continue the adventure, finish the priest's greeting and walk out of the church.
  frames(600);
  for (const count of [200, 200, 700, 200, 200]) press(BUTTONS.a, count);
  frames(200, BUTTONS.down);
  frames(150);

  const { rom } = program;
  const glyphs = readGlyphs(rom.file("data/pack_lv5/fi_s7.bin"), rom.file("data/pack_lv5/fd_s7.bin"));
  const finder = new Fonts([{ glyphs, family: "Nunito", weight: 600 }]);
  const memory = new Memory();
  const main = new FlatChip(memory, memory.main, finder);
  const second = new FlatChip(memory, memory.second, finder);
  const row = (chip: FlatChip, y: number) => {
    chip.draw();
    chip.prepareLetters();
    return chip.picture.letters
      .filter((l) => l.y === y)
      .sort((a, b) => a.x - b.x)
      .map((l) => finder.glyphOf(l).code)
      .join("");
  };

  // The game measures numbers before writing them into the tiles. A wrong width
  // can push the last digits and the gold symbol past the edge of the window.
  const checkHud = () => {
    const picture = takePicture(game);
    memory.load(picture.memory, picture.origins, program.rom);
    expect(row(main, 170)).toBe(`${gold}<G>`);
    expect(row(second, 179).split("Lv.")[1]).toBe(String(level));
  };
  press(BUTTONS.x, 100);
  checkHud();
  press(BUTTONS.a, 105);
  press(BUTTONS.a, 105);
  checkHud();
  expect(row(main, 39)).toBe("EverydayItems");
});
