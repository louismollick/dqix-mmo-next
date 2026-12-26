import { expect, test } from "bun:test";
import { unfold } from "@dqix/rom/unfold";
import { decodeDrawing } from "@dqix/wire/stream";
import { Geometry } from "../../client/src/render/geometry.ts";
import { meshOf } from "../../client/src/render/mesh.ts";
import { loadProgram } from "../src/console.ts";
import { meshes } from "./meshes.ts";
import { geometryDigest } from "./story.ts";

const { DQIX_ROM = "" } = process.env;

test.skipIf(!DQIX_ROM)("unflagged meshes draw without changing the model matrix", () => {
  const { rom } = loadProgram(DQIX_ROM);
  let checked = 0;
  for (const file of rom.paths.values())
    for (const member of unfold(rom.file(file)))
      for (const data of member())
        for (const { start, size, flags } of meshes(data)) {
          if (flags & 8) continue;
          const mesh = meshOf(data.subarray(start, start + size));
          if (mesh.slot !== -1 || mesh.scale) throw Error("Unexpected matrix change");
          checked++;
        }
  expect(checked).toBe(56164);
});

test("the story digest detects a wrong vertex and a missing sprite", () => {
  const sprite = [0x7f5, 0x100, 0x80, 0x42810021, 0x10002, 7, 31, 0x4321];
  const run = (...words: number[]) =>
    new Geometry().run({ drawing: decodeDrawing(Uint32Array.from(words)).drawing, models: new Map() });
  const both = run(...sprite, ...sprite);
  const expected = geometryDigest(both);
  both.positions[0] = (both.positions[0] ?? 0) + 1;
  expect(geometryDigest(both)).not.toBe(expected);
  expect(geometryDigest(run(...sprite))).not.toBe(expected);
});
