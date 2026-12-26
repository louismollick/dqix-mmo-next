import { expect, test } from "bun:test";
import { withoutTrackingReads } from "./story.ts";

test("the story comparison drops only an exact matrix read at a command boundary", () => {
  const read = [0x110, 0, 0x11, 0x15, 0x112, 1, 0x110, 2];
  const run = (...words: number[]) =>
    withoutTrackingReads({
      drawing: Uint32Array.from(words),
      scene: { map: "", place: 0, overlays: [], hero: [0, words.length] },
      lists: new Map(),
      models: new Map(),
      frame: 0,
      input: 0,
      ghosts: [],
      guests: [],
      textures: [],
      memory: [],
      movie: null,
      sound: [],
    });
  const result = run(0x15, ...read, 0x113, 2);
  expect(result.drawing).toEqual(Uint32Array.of(0x15, 0x113, 2));
  expect(result.scene.hero).toEqual([0, 3]);
  expect(run(0x15, ...read, 0x113, 3).drawing).not.toEqual(result.drawing);
  expect(run(...read.slice(0, -1), 1).drawing).toHaveLength(8);
  expect(run(0x91a, ...read, 0).drawing).toHaveLength(10);
});
