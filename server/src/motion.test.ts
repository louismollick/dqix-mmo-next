import { expect, spyOn, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Rom } from "@dqix/rom/rom";
import { PlayerModel } from "@dqix/wire/animation";
import { expandConfigs } from "@dqix/wire/hero";
import { expand, pack } from "@dqix/wire/pose";
import { BUTTONS, Console, loadProgram } from "./console.ts";
import { fieldHero, modelOf } from "./ghost.ts";
import { motion } from "./motion.ts";

const { DQIX_ROM = "", DQIX_PARTY_SAVES = "" } = process.env;

test.skipIf(!DQIX_ROM || !DQIX_PARTY_SAVES)("shared pose samples still verify the current drawing", () => {
  const program = loadProgram(DQIX_ROM);
  const { rom, art } = program;
  const save = readFileSync(join(DQIX_PARTY_SAVES, "t0.sav"));
  const c = new Console(program, { save, bootTime: 1760000000 });
  for (let i = 0; i < 2000 && !c.game.party_ready(0); i++) c.frame({ buttons: i % 60 < 4 ? BUTTONS.a : 0 });
  for (let i = 0; i < 121; i++) c.frame({ buttons: 0 });
  const source = fieldHero(c);
  const model = source && modelOf(source.words, c);
  if (!model) throw Error("Missing field Hero");
  const original = motion(c, art, model.drawing);
  if (!original || original[13]) throw Error("Expected one idle clip");
  const full = model.drawing.slice();
  const pose = original.slice();
  // Neither caller-owned buffer may affect a different Hero's cache hit.
  model.drawing.fill(0);
  original.fill(0);
  const name = (i: number) => pose.subarray(i, i + 4).join(".");
  const at = c.game.DrawnHeroState?.();
  if (!at) throw Error("Missing Hero state");
  const transforms = new Uint32Array(c.memory.buffer, at + 48, c.view.getUint32(at + 44, true));
  const state = {
    transforms,
    body: name(1),
    cloth: name(5),
    clip: name(9),
    second: "",
    t: pose[17] ?? 0,
    u: 0,
    weight: 0,
  };
  const actor = new PlayerModel(rom);
  const parts = actor.pose([state.body, state.clip, state.t, 0, 0, 0], state.cloth);
  const skin = actor.skin(full, parts, state.body, state.cloth);
  expect(transforms.length).toBe(2 * parts.length + skin.length);
  expect(skin.length).toBeGreaterThan(0);

  const changed = (at: number, mask = 1) => {
    const words = full.slice();
    words[at] = (words[at] ?? 0) ^ mask;
    return words;
  };
  const sample = spyOn(PlayerModel.prototype, "pose");
  const matrices = spyOn(PlayerModel.prototype, "skin");
  try {
    const hit = pack(rom, full.slice(), state);
    expect(hit).toEqual(pose);
    hit.fill(0);
    expect(pack(rom, full, state)).toEqual(pose);
    expect(sample).not.toHaveBeenCalled();
    expect(matrices).not.toHaveBeenCalled();

    // A projection change is explicit. The joints can be reused, but the
    // normal and position matrices still have to pass verification.
    const projection = changed(3);
    const packed = pack(rom, projection, state);
    expect(sample).not.toHaveBeenCalled();
    expect(matrices).toHaveBeenCalledTimes(1);
    expect(expand(rom, packed)).toEqual(expandConfigs(projection));
    expect(() => pack(rom, changed(27, 4096), state)).toThrow("Pose mismatch");

    for (const at of transforms) {
      expect(() => pack(rom, changed(at), state)).toThrow("Pose mismatch");
    }
    expect(() => pack(rom, full.subarray(0, 76), state)).toThrow();
    const other = new Rom(rom.read);
    other.paths.clear();
    expect(() => pack(other, full, state)).toThrow("archive");
    for (const change of [
      { body: "?" },
      { cloth: "?" },
      { clip: "?" },
      { second: "?" },
      { t: -1 },
      { u: 1 },
      { weight: 1 },
    ]) {
      expect(() => pack(rom, full, { ...state, ...change })).toThrow();
    }
    expect(expand(rom, pack(rom, full, state))).toEqual(expandConfigs(full));
  } finally {
    sample.mockRestore();
    matrices.mockRestore();
  }
});

test.skipIf(!DQIX_ROM || !DQIX_PARTY_SAVES)(
  "a reused local buffer must still match each verified pose",
  () => {
    const program = loadProgram(DQIX_ROM);
    const c = new Console(program, {
      save: readFileSync(join(DQIX_PARTY_SAVES, "t0.sav")),
      bootTime: 1760000000,
    });
    for (let i = 0; i < 2000 && !c.game.party_ready(0); i++) c.frame({ buttons: i % 60 < 4 ? BUTTONS.a : 0 });
    for (let i = 0; i < 121; i++) c.frame({ buttons: 0 });
    const source = fieldHero(c);
    if (!source) throw Error("Missing field Hero");
    const words = source.words.slice();
    const pose = motion(c, program.art, words);
    if (!pose) throw Error("Missing pose");
    pose.fill(0);
    const verified = motion(c, program.art, words);
    if (!verified) throw Error("Missing cached pose");
    expect(expand(program.rom, verified)).toEqual(expandConfigs(words));
    // Perturb the camera without updating its dependent skin transforms.
    words[27] = (words[27] ?? 0) ^ 4096;
    expect(motion(c, program.art, words)).toBeUndefined();
    expect(() => expand(program.rom, verified.subarray(0, 21))).toThrow("Truncated pose command");
    const invalid = verified.slice();
    for (let i = 20; i < invalid.length; i += 1 + ((invalid[i] ?? 0) >>> 8)) {
      if (invalid[i] === 0x82) {
        invalid[i] = 0x83;
        break;
      }
    }
    expect(() => expand(program.rom, invalid)).toThrow("Invalid pose joint");
  },
);
