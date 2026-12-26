import { expect, spyOn, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Rom } from "@dqix/rom/rom";
import { PlayerModel } from "@dqix/wire/animation";
import { expand, pack } from "@dqix/wire/pose";
import { BUTTONS, Console, loadProgram } from "./console.ts";
import { FieldModels, fieldHero, modelOf } from "./ghost.ts";
import { motion } from "./motion.ts";
import { crc32, SLOT } from "./save.ts";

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
  const transforms = new Uint32Array(c.memory.buffer, at + 40, c.view.getUint32(at + 36, true));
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

    // Projection changes leave the skin root alone. Every matrix and
    // submitted offset still has to match, even on an identical drawing.
    const projection = changed(3);
    const packed = pack(rom, projection, state);
    expect(sample).not.toHaveBeenCalled();
    expect(matrices).not.toHaveBeenCalled();
    const misplaced = transforms.slice();
    misplaced[0] = 0;
    expect(() => pack(rom, full, { ...state, transforms: misplaced })).toThrow("Invalid pose location");
    expect(() => pack(rom, changed(27, 4096), state)).toThrow("Pose mismatch");
    expect(expand(rom, packed)).toEqual(projection);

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
    expect(expand(rom, pack(rom, full, state))).toEqual(full);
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
    const words = source.words;
    const sample = () => new FieldModels().get(c).pose(program.art);
    const pose = sample();
    if (!pose) throw Error("Missing pose");
    pose.fill(0);
    const verified = sample();
    if (!verified) throw Error("Missing cached pose");
    expect(expand(program.rom, verified)).toEqual(words.slice());
    // Perturb the camera without updating its dependent skin transforms.
    words[27] = (words[27] ?? 0) ^ 4096;
    expect(sample()).toBeUndefined();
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

test.skipIf(!DQIX_ROM)("exact pivot keys normalize only their third axis", () => {
  const { rom } = loadProgram(DQIX_ROM);
  const model = new PlayerModel(rom);
  // A run cycle with an exactly sampled pivot during the town crowd test.
  // Compare to the game's integer vector normalization, including rounding.
  const parts = model.pose(["6449.293.72.4808", "6448.98.3152.1888", 3 * 4096, 0, 0, 0], "6449.1307.72.4400");
  const matrix = parts[11];
  if (!matrix) throw Error("Missing joint");
  const [a, b] = [matrix[4] ?? 0, matrix[5] ?? 0];
  const sum = a * a + b * b;
  const scale = (2n ** 56n / BigInt(sum)) * BigInt(Math.floor(2 * Math.sqrt(sum)));
  const normalized = [0, -b, a].map((x) => Number((BigInt(x) * scale + (1n << 44n)) >> 45n));
  expect(normalized).not.toEqual([0, -b, a]);
  expect(matrix.slice(6, 9)).toEqual(normalized);
});

test.skipIf(!DQIX_ROM || !DQIX_PARTY_SAVES)(
  "opposite runs share joints but verify each outfit and skin",
  () => {
    const program = loadProgram(DQIX_ROM);
    function run(buttons: number, changeGear: boolean) {
      const save = readFileSync(join(DQIX_PARTY_SAVES, "t0.sav"));
      if (changeGear) {
        for (const at of [0, SLOT]) {
          save.writeUInt16LE(16256, at + 490);
          save.writeUInt32LE(crc32(save.subarray(at + 136, at + 28644)), at + 132);
        }
      }
      const c = new Console(program, { save, bootTime: 1760000000 });
      for (let i = 0; i < 2000 && !c.game.party_ready(0); i++)
        c.frame({ buttons: i % 60 < 4 ? BUTTONS.a : 0 });
      for (let i = 0; i < 160; i++) c.frame({ buttons: i < 120 ? 0 : buttons });
      const hero = fieldHero(c);
      if (!hero) throw Error("Missing field Hero");
      return { c, words: hero.words };
    }
    const left = run(BUTTONS.left, false);
    const right = run(BUTTONS.right, true);
    const first = motion(left.c, program.art, left.words);
    const state = right.c.game.DrawnHeroState?.();
    if (!first || !state) throw Error("Missing running pose");
    expect(left.words.slice(44, 56)).not.toEqual(right.words.slice(44, 56));

    const sample = spyOn(PlayerModel.prototype, "pose");
    try {
      // Only the other outfit is cached. A single wrong joint or skin word must force fallback.
      const offsets = new Uint32Array(
        right.c.memory.buffer,
        state + 40,
        right.c.view.getUint32(state + 36, true),
      );
      for (const at of offsets) {
        const bad = right.words.slice();
        bad[at] = (bad[at] ?? 0) ^ 1;
        expect(motion(right.c, program.art, bad)).toBeUndefined();
      }
      const second = motion(right.c, program.art, right.words);
      if (!second) throw Error("Missing second pose");
      expect(sample).not.toHaveBeenCalled();
      expect(second.slice(5, 9)).not.toEqual(first.slice(5, 9));
      expect(second.slice(9, 20)).toEqual(first.slice(9, 20));
      expect(expand(program.rom, second)).toEqual(right.words.slice());
    } finally {
      sample.mockRestore();
    }
  },
);
