import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { BUTTONS, Console, loadProgram } from "../src/console.ts";

const { DQIX_ROM = "", DQIX_PARTY_SAVES = "" } = process.env;

test.skipIf(!DQIX_ROM || !DQIX_PARTY_SAVES)(
  "scrolling and side-view maps reuse the background while markers keep moving",
  () => {
    const program = loadProgram(DQIX_ROM);
    const save = readFileSync(join(DQIX_PARTY_SAVES, "t0.sav"));
    const game = new Console(program, { bootTime: 1760000000, save });
    for (let i = 0; i < 2000 && !game.game.party_ready(0); i++)
      game.frame({ buttons: i % 60 < 4 ? BUTTONS.a : 0 });
    expect(game.game.party_ready(0)).toBe(1);

    const start = game.state();
    const reference = new Console(program, { bootTime: 1760000000, save });
    const display = game.view.getUint32(0x020fdc5c, true);
    const rows = game.origins.mapRow.bind(game.origins);
    let redraws = 0;
    game.origins.mapRow = (src, dst, bytes, base) => {
      if (!src && dst === 0x021065d8) redraws++;
      rows(src, dst, bytes, base);
    };
    for (const mode of [0, 4]) {
      redraws = 0;
      for (const c of [game, reference]) {
        c.restore(start);
        c.view.setInt32(display + 0x14, mode, true);
        c.memory[display + 0x55c] = 1;
      }
      // Move the camera across positive and negative tile boundaries. Force
      // the reference to recompose the map on every frame, as before.
      const views = new Set<number>();
      for (let tick = 0; tick < 240; tick++) {
        reference.memory[display + 0x55c] = 1;
        for (const c of [game, reference]) {
          if (tick % 18 === 0) {
            c.view.setInt32(display + 0x5ac, ((tick % 11) - 5) * 40960, true);
            c.view.setInt32(display + 0x5b0, ((tick % 7) - 3) * 24000, true);
          }
          c.frame({ buttons: tick < 120 ? BUTTONS.right : BUTTONS.left });
        }
        for (const [at, end] of [
          [0x06200000, 0x06220000],
          [0x07000400, 0x07000800],
        ] as const) {
          const actual = game.memory.subarray(at, end);
          expect(
            Bun.deepEquals(actual, reference.memory.subarray(at, end)),
            `mode ${mode}, tick ${tick}`,
          ).toBe(true);
        }
        views.add(Bun.hash.crc32(game.memory.subarray(0x021065d8, 0x021075d8)));
      }
      expect(views.size).toBeGreaterThan(2);
      expect(redraws).toBeGreaterThan(1);
      expect(redraws).toBeLessThan(40);
    }
  },
);
