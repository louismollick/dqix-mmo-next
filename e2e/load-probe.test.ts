import { expect, test } from "bun:test";
import { meshModel } from "../client/test/mesh-model.ts";
import { PALETTES } from "../packages/wire/src/ghost.ts";
import { textureBytes } from "../packages/wire/src/textures.ts";
import { Commits, probe } from "./load-probe.ts";
import { appearance, checkActors } from "./load-validation.ts";

test("the slowest player and whole seconds without commits count even if polling stalls", () => {
  const commits = new Commits([
    { hero: "a", frame: 10 },
    { hero: "b", frame: 20 },
  ]);
  const tick = (ms: number, a: number, b: number) =>
    commits.record(ms, [
      { hero: "a", frame: a },
      { hero: "b", frame: b },
    ]);
  commits.record(47, [{ hero: "a", frame: 11 }]);
  tick(500, 12, 21);
  tick(999, 13, 22);
  tick(1000, 14, 23);
  tick(1999, 15, 24);
  commits.closeWindows(4020);
  expect(commits.rates).toEqual([2, 2, 0, 0]);
  expect(commits.players.get("a")?.gaps).toEqual([453, 499, 1, 999]);
  expect(commits.players.get("b")?.gaps).toEqual([499, 1, 999]);
  expect(() => tick(4020, 17, 25)).toThrow("commit sequence");
});

test("decoded identities must each carry the corresponding fixture's mesh and gear", () => {
  const actor = (mesh: number, colour: number) => {
    const model = meshModel(Uint32Array.of(0x24242440, 0, 0, mesh, 1024));
    return {
      ...model.picture(0x12a, 2 << 26, 0x12b, 0, ...model.part()),
      textures: [
        { start: 0, end: 16, offset: 0, size: 16, name: "image", bytes: new Uint8Array(16), glyphs: [] },
        {
          start: PALETTES,
          end: PALETTES + 8,
          offset: 0,
          size: 8,
          name: "palette",
          bytes: new Uint8Array(8).fill(colour),
          glyphs: [],
        },
      ],
    };
  };
  const a = actor(1, 2),
    b = actor(3, 4);
  const look = (model: typeof a) => appearance(model, (key, size) => textureBytes(model.textures, key, size));
  const expected = new Map([
    ["a", look(a)],
    ["b", look(b)],
  ]);
  checkActors(expected, ["b", "a"], [b, a]);
  expect(() => checkActors(expected, ["a"], [a])).toThrow("Missing");
  expect(() => checkActors(expected, ["a", "b"], [a])).toThrow("Missing");
  expect(() => checkActors(expected, ["a", "c"], [a, b])).toThrow("unauthorized");
  expect(() => checkActors(expected, ["a", "a"], [a, a])).toThrow("Duplicate");
  expect(() => checkActors(expected, ["a", "b"], [b, a])).toThrow("Wrong appearance");
  expect(() => checkActors(expected, ["a", "b"], [a, actor(1, 4)])).toThrow("Wrong appearance");
  expect(() => checkActors(expected, ["a", "b"], [a, actor(3, 2)])).toThrow("Wrong appearance");
});

test("one player's extra checkpoint cannot cover a missed checkpoint or Quick Save", () => {
  probe.reset();
  for (let i = 0; i < 3; i++) {
    probe.checkpoint("a");
    probe.quickSave("a");
  }
  probe.checkpoint("b");
  probe.quickSave("b");
  const check = () => probe.checkSaves(["a", "b"], 7200, true);
  expect(check).toThrow("checkpoint");
  probe.checkpoint("b");
  expect(check).toThrow("Quick Save");
  probe.quickSave("b");
  check();
  probe.reset();
});
