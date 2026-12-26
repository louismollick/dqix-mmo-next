import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { BUTTONS, Console, loadProgram } from "../src/console.ts";

const { DQIX_ROM = "", DQIX_STORY_SAVES = "" } = process.env;

test.skipIf(!DQIX_ROM || !DQIX_STORY_SAVES)("zone overrides preserve the enemy's fire weakness", () => {
  const save = readFileSync(join(DQIX_STORY_SAVES, "0074888.sav"));
  const c = new Console(loadProgram(DQIX_ROM, ""), { save, bootTime: 1230768000 });
  for (let i = 0; i < 2400 && !c.game.party_ready(0); i++) c.frame({ buttons: i % 24 < 4 ? BUTTONS.a : 0 });
  expect(c.game.party_ready(0)).toBeTruthy();

  // Walk east into the same encounter as the reference console.
  c.view.setBigUint64(0x02108ddc, 2n, true);
  for (let i = 0; i < 1200; i++) c.frame({ buttons: i >= 50 && i < 600 ? BUTTONS.right : 0 });
  const word = (at: number) => c.view.getUint32(at, true);
  const enemy = word(0x020f33d8 + 8 + 192 * 4);
  expect(word(word(enemy + 0x148)) & 0x7fff).toBe(56);
  expect(c.memory[word(enemy + 0x138) + 0x3e]).toBe(125);
});
