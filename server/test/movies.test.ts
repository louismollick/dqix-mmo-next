import { expect, test } from "bun:test";
import { ArtReader } from "@dqix/wire/art";
import { Movies } from "@dqix/wire/movies";
import { Decoder, Encoder } from "@dqix/wire/stream";
import { BUTTONS, Console, type Language, loadProgram } from "../src/console.ts";
import { shownBy } from "../src/picture.ts";

const { DQIX_ROM = "" } = process.env;
const request = 0x020f33d8 + 0x63d6;

test.skipIf(!DQIX_ROM)(
  "both subtitled movies resolve from local numeric cues in every language",
  () => {
    const p = loadProgram(DQIX_ROM);
    const server = new Movies(p.rom);
    const client = new Movies(p.rom);
    const languages: Language[] = [1, 2, 3, 4, 5];
    for (const language of languages) {
      for (const id of [4, 8]) {
        const c = new Console(p, { bootTime: 1760000000, language });
        let previous = "";
        let visible = 0;
        let count = 0;
        for (let frame = 0; frame < 15000; frame++) {
          c.frame({ buttons: 0 });
          // Substitute the request before the title opens its movie player.
          if (!count && c.memory[request] === 1) c.memory[request] = id;
          const movie = shownBy(c, frame).movie;
          if (!movie) {
            if (count) break;
            continue;
          }
          const { text } = movie.subtitle;
          visible = previous === text ? Math.min(visible + 4, text.length) : 0;
          expect(movie.subtitle.visible).toBe(visible);
          if (previous === text) continue;
          previous = text;
          if (!text) continue;
          count++;
          const cue = server.cue(movie);
          expect(cue.subtitle.line).toBeGreaterThan(0);
          expect(cue.subtitle).not.toHaveProperty("text");
          expect(client.resolve(cue)).toEqual(movie);
          expect(() =>
            server.cue({ ...movie, subtitle: { ...movie.subtitle, text: "unknown cue" } }),
          ).toThrow();
        }
        expect(count).toBe(id === 4 ? 5 : 23);
      }
    }
  },
  15000,
);

test.skipIf(!DQIX_ROM)("a reconnect resumes a partially shown subtitle and Start clears it", () => {
  const p = loadProgram(DQIX_ROM);
  const c = new Console(p, { bootTime: 1760000000, language: 1 });
  for (let frame = 1; frame <= 2000; frame++) {
    c.frame({ buttons: 0 });
    if (c.memory[request] === 1) c.memory[request] = 8;
    if (shownBy(c, frame).movie?.subtitle.visible !== 4) continue;

    const restored = c.copy();
    const encoder = new Encoder(p.art);
    const decoder = new Decoder(new ArtReader(p.rom));
    for (let i = 0; i <= 30; i++) {
      if (i) {
        const buttons = i === 30 ? BUTTONS.start : 0;
        restored.frame({ buttons });
        c.frame({ buttons });
      }
      const packet = encoder.encode(shownBy(restored, frame + i), [], 0);
      expect(decoder.decode(packet).movie).toEqual(shownBy(c, frame + i).movie);
    }
    expect(shownBy(restored, frame + 30).movie).toBeNull();
    return;
  }
  throw new Error("Missing first subtitle");
});
