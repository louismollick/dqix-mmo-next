import { expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { ArtReader } from "@dqix/wire/art";
import { Reader } from "@dqix/wire/bytes";
import { TextureReader, textureBytes } from "@dqix/wire/textures";
import { BUTTONS, Console, type Language, loadProgram } from "./console.ts";
import { shownBy } from "./picture.ts";

const { DQIX_ROM = "", DQIX_BASE_SAVE = "" } = process.env;

function expectLanguage(game: Console, language: Language) {
  expect(game.view.getUint16(0x027ffce4, true)).toBe(0x0400 | language);
  expect(game.memory[0x020f33d8 + 5]).toBe(language);
}

test.skipIf(!DQIX_ROM || !DQIX_BASE_SAVE)(
  "the priest's dialogue renders in each console's language after a restore",
  () => {
    const program = loadProgram(DQIX_ROM);
    const save = readFileSync(DQIX_BASE_SAVE);
    const bootTime = 1760000000;

    const art = new ArtReader(program.rom);
    const reader = new TextureReader(art);
    // Compare the ordered glyph and window entries with the frozen build.
    const hash = createHash("sha256");
    const windows = createHash("sha256");
    function sample(c: Console) {
      const { drawing } = shownBy(c, 0);
      for (let i = 0; i < drawing.length; i += 1 + ((drawing[i] ?? 0) >>> 8)) {
        if (drawing[i] === 0x8f3) hash.update(drawing.subarray(i, i + 9));
        if (drawing[i] === 0x16f9) windows.update(drawing.subarray(i, i + 23));
      }
    }
    const pages = new Set<bigint>();
    for (const language of [1, 2, 3, 4, 5] as const) {
      const game = new Console(program, { save, bootTime, language });
      for (let frame = 0; frame < 1800; frame++)
        game.frame({ buttons: frame >= 600 && frame % 200 < 6 ? BUTTONS.a : 0 });
      expectLanguage(game, language);
      sample(game);

      const resumed = new Console(program, { bootTime });
      resumed.frame({ buttons: 0 });
      expect(resumed.view.getUint16(0x027ffce4, true)).toBe(0x0401);
      resumed.restore(game.state());
      // The text box itself draws even when the queued glyph uploads never run.
      const glyphs = () =>
        textureBytes(
          resumed.textures.physical.map((set) => reader.resolve(set)),
          0x10000,
          0x1000,
        );
      for (let frame = 1800; frame < 1945; frame++) resumed.frame({ buttons: frame < 1806 ? BUTTONS.a : 0 });
      sample(resumed);
      const first = glyphs();
      let checked = 0;
      for (let i = 0; i < first.length; i += 128) {
        const glyph = first.subarray(i, i + 128);
        if (!glyph.some(Boolean)) continue;
        const set = resumed.textures.physical.find((s) => s.start === 0x10000 + i);
        if (!set) throw Error("Missing message glyph");
        const packet = Buffer.from(set.name, "base64");
        const ref = new Reader(packet);
        expect(ref.number()).toBe(128 * 2 + 1);
        expect(program.rom.paths.get("data/pack_lv5/fi_me.bin")).toBe(ref.number());
        const texture = reader.resolve(set);
        expect(texture.glyphs).toHaveLength(1);
        expect(texture.glyphs[0]?.offset).toBe(0);
        expect(art.read(new Reader(packet), 128)).toEqual(glyph.slice());
        checked++;
      }
      expect(checked).toBeGreaterThan(0);
      for (let frame = 1945; frame < 2213; frame++) {
        resumed.frame({ buttons: frame < 1951 ? BUTTONS.a : 0 });
        if (frame === 2140 || frame === 2212) sample(resumed);
      }
      expectLanguage(resumed, language);
      expect(first.some(Boolean)).toBe(true);
      expect(glyphs()).not.toEqual(first);
      pages.add(Bun.hash(first));
    }
    expect(pages.size).toBe(5);
    expect(windows.digest("hex")).toBe("54f3bc74412480a29dcdd245f97bbef90e06e1d2421365987b20f7d62632243c");
    expect(hash.digest("hex")).toBe("b518c00b6ca9cdd6f2842191d0764d434646010231b0757938a2fd983013921c");
  },
  20000,
);
